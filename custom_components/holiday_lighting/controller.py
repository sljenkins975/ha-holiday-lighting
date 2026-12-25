"""Local scheduler, with persistent per-light ownership and calendar-aware overnight windows."""

from __future__ import annotations

import asyncio
import logging
from copy import deepcopy
from datetime import datetime, time, timedelta
from time import monotonic

from homeassistant.helpers import sun
from homeassistant.helpers.event import async_call_later, async_track_time_change
from homeassistant.helpers.start import async_at_started
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util

from .const import COLORS, DOMAIN, ZONES
from .devices import controllers, current, outdoor_action, outdoor_info
from .schedule import defaults, event_on, parse_events, plan, validate

_LOGGER = logging.getLogger(__name__)


class Lighting:
    def __init__(self, hass, entry):
        self.hass = hass
        self.calendar = entry.data["calendar"]
        self.outdoor = entry.data["outdoor"]
        self.store = Store(hass, 1, f"{DOMAIN}.{entry.entry_id}")
        self.settings = defaults()
        self.revision = 0
        self.owned = {}
        self.holds = {}
        self.test_until = {}
        self.test_theme = {}
        self.test_members = {}
        self.calendar_ok = False
        self.next_read = 0
        self.events = []
        self.messages = {}
        self.lock = asyncio.Lock()
        self.cancels = []
        self.test_cancels = {}
        self.closed = False
        self.last_save = None

    async def load(self):
        data = await self.store.async_load() or {}
        self.settings = data.get("settings", defaults())
        self.revision = data.get("revision", 0)
        self.owned = data.get("owned", {})
        self.holds = data.get("holds", {})
        self.last_save = deepcopy(self.data())

    def data(self):
        return {
            "settings": self.settings,
            "owned": self.owned,
            "holds": self.holds,
            "revision": self.revision,
        }

    async def persist(self):
        data = self.data()
        if self.last_save != data:
            snapshot = deepcopy(data)
            await self.store.async_save(snapshot)
            self.last_save = snapshot

    def start(self):
        async def started(_hass):
            if self.closed:
                return
            self.cancels.append(async_track_time_change(self.hass, self.tick, second=0))
            await self.tick(None)

        self.cancels.append(async_at_started(self.hass, started))

    async def stop(self):
        self.closed = True
        self.cancel_timers()
        for cancel in self.cancels:
            cancel()
        async with self.lock:
            # Do not leave a timed test running without its timer during a reload.
            for eid, rec in list(self.owned.items()):
                if rec.get("test"):
                    await self.release(eid, rec, int(dt_util.now().timestamp()))
            await self.persist()

    def cancel_timers(self, zone=None):
        for key, callbacks in list(self.test_cancels.items()):
            if not zone or zone == key:
                for cancel in callbacks:
                    cancel()
                self.test_cancels.pop(key)

    async def tick(self, _time):
        if self.closed:
            return
        try:
            async with self.lock:
                if self.closed:
                    return
                now = dt_util.now()
                await self.read_calendar(now)
                await self.sync(now)
        except Exception:
            _LOGGER.exception("Holiday Lighting could not finish this scheduled check")

    async def read_calendar(self, now, force=False):
        if not force and monotonic() < self.next_read:
            return
        self.next_read = monotonic() + 45
        self.calendar_ok = False
        if current(self.hass, self.calendar) in ("unknown", "unavailable"):
            return
        start = datetime.combine(now.date() - timedelta(days=1), time(), now.tzinfo)
        try:
            async with asyncio.timeout(15):
                response = await self.hass.services.async_call(
                    "calendar",
                    "get_events",
                    {
                        "entity_id": self.calendar,
                        "start_date_time": start.isoformat(),
                        "end_date_time": (start + timedelta(days=372)).isoformat(),
                    },
                    blocking=True,
                    return_response=True,
                )
            self.events = parse_events(response[self.calendar]["events"])
        except Exception as exc:  # noqa: BLE001 - Keep other devices running if a provider fails.
            _LOGGER.debug("Holiday calendar temporarily unavailable: %s", exc)
            return
        self.next_read = monotonic() + 295
        self.calendar_ok = True

    def plans(self, now):
        def sunset(d):
            return sun.get_astral_event_date(self.hass, "sunset", d)

        return {
            z: plan(now, self.settings, z, self.events, sunset, self.calendar_ok)
            for z in ZONES
        }

    def names(self):
        return list(
            dict.fromkeys(
                x
                for x in [
                    *COLORS,
                    *(e[2] for e in self.events),
                    *self.settings["patterns"],
                    self.settings.get("override"),
                ]
                if x
            )
        )

    def view(self, now):
        plans = self.plans(now)

        def info(event):
            return (
                {
                    "start": str(event[0]),
                    "end": str(event[1] - timedelta(days=1)),
                    "name": event[2],
                }
                if event
                else None
            )

        return {
            "settings": deepcopy(self.settings),
            "revision": self.revision,
            "calendar": self.calendar,
            "calendar_ok": self.calendar_ok,
            "today": str(now.date()),
            "time": int(now.timestamp()),
            "event": info(event_on(self.events, now.date())),
            "next": info(next((e for e in self.events if e[0] > now.date()), None)),
            "themes": self.names(),
            "plans": plans,
            "rooms": controllers(self.hass, self.outdoor),
            "outside": outdoor_info(self.hass, self.outdoor),
            "tests": dict(self.test_until),
            "messages": dict(self.messages),
            "owned": [eid for eid, rec in self.owned.items() if not rec.get("pending")],
        }

    @staticmethod
    def enabled(row, cfg):
        mode = cfg.get("enabled")
        return row["marked"] if mode is None else mode

    def targets(self, zone, theme, rows, outside, elapsed=0, testing=False):
        if zone == "outdoor":
            choice = self.settings["patterns"].get(theme, "keep")
            attrs, selector, note = outdoor_action(
                outside,
                theme,
                self.settings[zone]["brightness"],
                choice,
                elapsed,
                testing,
            )
            return [
                {
                    "id": self.outdoor,
                    "name": outside["name"],
                    "attrs": attrs,
                    "selector": selector,
                    "note": note,
                    "issue": "",
                }
            ]
        targets = []
        for r in rows:
            cfg = self.settings["rooms"].get(r["id"], {})
            if not self.enabled(r, cfg):
                continue
            level = cfg.get("level") or self.settings["indoor"]["brightness"]
            issue = ""
            if not r["light"]:
                issue = "No unambiguous master light"
            elif r["selected"] == "unavailable":
                issue = "Preset control offline"
            elif theme not in r["options"]:
                issue = f"Missing preset “{theme}”"
            targets.append(
                {
                    "id": r["light"],
                    "name": r["name"],
                    "attrs": {"brightness_pct": level},
                    "selector": (r["preset"], theme),
                    "note": "",
                    "issue": issue,
                }
            )
        return targets

    async def send(self, domain, service, eid, **kwargs):
        async with asyncio.timeout(12):
            await self.hass.services.async_call(
                domain, service, {"entity_id": eid, **kwargs}, blocking=True
            )

    def manual_change(self, eid, record):
        if current(self.hass, eid) == "off":
            return True
        if record.get("selector"):
            key, value = record["selector"]
            active = current(self.hass, key)
            if active not in ("unknown", "unavailable", "", value):
                return True
        if record.get("effect"):
            state = self.hass.states.get(eid)
            fx = state.attributes.get("effect") if state else None
            if fx and fx != record["effect"]:
                return True
        return False

    async def release(self, eid, rec, stamp):
        # Do not turn off a manually changed light, or replay a stale off hours later.
        if stamp > rec["until"] + 900 or self.manual_change(eid, rec):
            self.owned.pop(eid, None)
            return
        rec["until"] = min(stamp, rec["until"])
        if current(self.hass, eid) in ("unavailable", "unknown"):
            self.messages[eid] = "Offline at shutoff. Retrying for up to 15 minutes."
            return
        try:
            await self.send("light", "turn_off", eid)
        except Exception as exc:  # noqa: BLE001 - Keep other devices running if a provider fails.
            self.messages[eid] = "Could not switch off. Check the device."
            _LOGGER.warning("Could not turn off %s: %s", eid, exc)
            return
        self.owned.pop(eid, None)

    async def apply(self, zone, spec, rec):
        eid = spec["id"]
        selector = spec["selector"]
        # Presets contain brightness. Set the main light level last, even when
        # WLED consequently clears the selected-preset name.
        if zone == "indoor":
            await self.send("select", "select_option", selector[0], option=selector[1])
            self.owned[eid] = {**rec, "pending": True}
            await asyncio.sleep(0.32)
            await self.send("light", "turn_on", eid, **spec["attrs"])
        else:
            await self.send("light", "turn_on", eid, **spec["attrs"])
            self.owned[eid] = {**rec, "pending": True}
            if selector:
                await self.send(
                    "select", "select_option", selector[0], option=selector[1]
                )
                if "brightness_pct" in spec["attrs"]:
                    await self.send(
                        "light",
                        "turn_on",
                        eid,
                        brightness_pct=spec["attrs"]["brightness_pct"],
                    )
        self.owned[eid] = rec

    async def sync(self, now):
        stamp = int(now.timestamp())
        self.messages = {}
        rows, outside = (
            controllers(self.hass, self.outdoor),
            outdoor_info(self.hass, self.outdoor),
        )
        plans = self.plans(now)
        if self.settings.get("override") and self.settings.get("override_day") not in {
            p["date"] for p in plans.values()
        }:
            self.settings["override"] = ""
            self.settings.pop("override_day", None)
            self.revision += 1
        self.holds = {eid: h for eid, h in self.holds.items() if h["until"] > stamp}
        desired = {}
        for z, p in plans.items():
            if stamp >= self.test_until.get(z, 0):
                self.cancel_timers(z)
                self.test_until.pop(z, None)
                self.test_theme.pop(z, None)
                self.test_members.pop(z, None)
            testing = z in self.test_until
            if not p["active"] and not testing:
                continue
            until = self.test_until.get(z, p["until"])
            theme = self.test_theme.get(z, p["theme"])
            slot = f"test-{until}" if testing else p["date"]
            elapsed = stamp - (until - 60 if testing else p["begins"])
            targets = self.targets(z, theme, rows, outside, elapsed, testing)
            if not targets:
                self.messages[z] = "No indoor controllers selected."
            for spec in targets:
                eid = spec["id"]
                if not eid:
                    self.messages[spec["name"]] = spec["issue"]
                    continue
                if testing and eid not in self.test_members.get(z, set()):
                    self.messages[eid] = (
                        spec["issue"]
                        or "Test skipped. This light was already on or unavailable."
                    )
                    continue
                rec = {
                    "zone": z,
                    "theme": theme,
                    "slot": slot,
                    "until": until,
                    "test": testing,
                    "selector": list(spec["selector"]) if spec["selector"] else None,
                    "effect": spec["attrs"].get("effect"),
                    "attrs": spec["attrs"],
                }
                desired[eid] = (spec, rec)
        for eid, rec in list(self.owned.items()):
            if eid in desired:
                continue
            zone = rec["zone"]
            if (
                not self.calendar_ok
                and not rec["test"]
                and self.settings["enabled"]
                and self.settings[zone]["enabled"]
                and stamp < rec["until"]
            ):
                continue
            await self.release(eid, rec, stamp)
        for eid, (spec, rec) in desired.items():
            prev = self.owned.get(eid)
            if (
                prev
                and prev["slot"] == rec["slot"]
                and not prev.get("pending")
                and self.manual_change(eid, prev)
            ):
                self.holds[eid] = {"slot": rec["slot"], "until": rec["until"]}
                self.owned.pop(eid, None)
            if self.holds.get(eid, {}).get("slot") == rec["slot"]:
                self.messages[eid] = "Manual change respected for this window."
                continue
            if current(self.hass, eid) in ("unknown", "unavailable") or spec["issue"]:
                self.messages[eid] = spec["issue"] or "Light offline"
                continue
            if spec["note"]:
                self.messages[eid] = spec["note"]
            if (
                prev
                and not prev.get("pending")
                and {**prev, "until": rec["until"]} == rec
            ):
                self.owned[eid] = rec
                continue
            if rec["test"] and not prev and current(self.hass, eid) != "off":
                self.messages[eid] = "Test skipped because this light was already on."
                continue
            try:
                await self.apply(rec["zone"], spec, rec)
            except Exception as exc:  # noqa: BLE001 - Keep other devices running if a provider fails.
                _LOGGER.warning("Holiday Lighting could not update %s: %s", eid, exc)
                self.messages[eid] = (
                    "Command failed. Check the device and Home Assistant logs."
                )
        await self.persist()

    async def command(self, op, payload):
        async with self.lock:
            if self.closed:
                raise ValueError("The lighting dashboard is reloading.")
            now = dt_util.now()
            await self.read_calendar(now, force=op in ("refresh", "save", "test"))
            if op == "save":
                if payload.get("revision") != self.revision:
                    raise ValueError(
                        "Settings changed on another screen. Reload the dashboard."
                    )
                settings = validate(
                    payload.get("settings"),
                    self.settings,
                    controllers(self.hass, self.outdoor),
                    outdoor_info(self.hass, self.outdoor)["choices"],
                    self.names(),
                )

                def sun_event(day):
                    return sun.get_astral_event_date(self.hass, "sunset", day)

                for zone in ZONES:
                    if not settings["enabled"] or not settings[zone]["enabled"]:
                        continue
                    if not plan(now, settings, zone, self.events, sun_event)[
                        "valid_window"
                    ]:
                        raise ValueError(
                            f"Check the {zone} times. The lighting window must be 1 minute to 18 hours."
                        )
                if settings["override"]:
                    active = [
                        p["date"]
                        for z, p in self.plans(now).items()
                        if p["inside"] and settings[z]["enabled"]
                    ]
                    settings["override_day"] = (
                        max(active) if active else str(now.date())
                    )
                self.settings = settings
                self.revision += 1
                self.cancel_timers()
                self.test_until.clear()
                self.test_theme.clear()
                self.test_members.clear()
                await self.persist()
                await self.sync(now)
            elif op in ("test", "cancel"):
                zone = payload.get("zone")
                if zone not in ZONES:
                    raise ValueError("Choose a lighting zone.")
                if op == "test":
                    theme = payload.get("theme")
                    if theme not in self.names():
                        raise ValueError("Choose a listed holiday for your test.")
                    if (
                        zone in self.test_until
                        or self.plans(now)[zone]["active"]
                        or any(r["zone"] == zone for r in self.owned.values())
                    ):
                        raise ValueError(
                            "This zone is already scheduled or running. Test while idle."
                        )
                    targets = self.targets(
                        zone,
                        theme,
                        controllers(self.hass, self.outdoor),
                        outdoor_info(self.hass, self.outdoor),
                        testing=True,
                    )
                    eligible = {
                        spec["id"]
                        for spec in targets
                        if spec["id"]
                        and not spec["issue"]
                        and current(self.hass, spec["id"]) == "off"
                    }
                    if not eligible:
                        reason = next(
                            (spec["issue"] for spec in targets if spec["issue"]), None
                        )
                        raise ValueError(
                            reason
                            or "Nothing to test. Select a light that is online and switched off."
                        )
                    self.test_members[zone] = eligible
                    self.test_until[zone] = int(now.timestamp()) + 60
                    self.test_theme[zone] = theme
                    self.cancel_timers(zone)
                    self.test_cancels[zone] = [
                        async_call_later(self.hass, 60.1, self.tick)
                    ]
                    if zone == "outdoor" and self.settings["patterns"].get(
                        theme, ""
                    ).startswith("rotate|"):
                        self.test_cancels[zone].append(
                            async_call_later(self.hass, 30.1, self.tick)
                        )
                else:
                    self.cancel_timers(zone)
                    self.test_until.pop(zone, None)
                    self.test_theme.pop(zone, None)
                    self.test_members.pop(zone, None)
                await self.sync(now)
            elif op not in ("state", "refresh"):
                raise ValueError("Unknown lighting request.")
            return self.view(now)
