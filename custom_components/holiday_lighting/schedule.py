"""Date-based lighting windows. The event belongs to the day the window starts."""

from __future__ import annotations

import re
from datetime import date, datetime, time, timedelta

from .const import ZONES
from .devices import valid_pattern


def defaults():
    return {
        "enabled": False,
        "override": "",
        "rooms": {},
        "patterns": {},
        **{
            z: {
                "enabled": True,
                "mode": "sunset",
                "offset": 0,
                "start": "17:00",
                "end": "22:00" if z == "indoor" else "23:00",
                "brightness": 35 if z == "indoor" else 60,
                "ordinary": False,
                "christmas_eve": False,
                "new_years_eve": False,
            }
            for z in ZONES
        },
    }


def parse_events(rows):
    items = []
    for row in rows:
        try:
            if (
                not isinstance(row, dict)
                or len(row["start"]) != 10
                or len(row["end"]) != 10
            ):
                continue
            start, end = (
                date.fromisoformat(row["start"]),
                date.fromisoformat(row["end"]),
            )
            name = (row.get("summary") or "").strip()
            if name and end > start:
                items.append((start, end, name))
        except (TypeError, KeyError, ValueError, AttributeError):
            continue
    return sorted(items, key=lambda item: (item[0], item[2].casefold()))


def event_on(items, day):
    return min(
        (r for r in items if r[0] <= day < r[1]),
        key=lambda r: (-r[0].toordinal(), r[2].casefold()),
        default=None,
    )


def window(day, settings, tz, sunset):
    if settings["mode"] == "sunset":
        setting = sunset(day)
        if setting is None:
            return None
        start = setting.astimezone(tz).replace(second=0, microsecond=0)
        start += timedelta(minutes=settings["offset"])
    else:
        start = datetime.combine(day, time.fromisoformat(settings["start"]), tz)
    end = datetime.combine(day, time.fromisoformat(settings["end"]), tz)
    if end <= start:
        end += timedelta(days=1)
    if end - start > timedelta(hours=18):
        return None
    late = day.month == 12 and (
        (day.day == 24 and settings["christmas_eve"])
        or (day.day == 31 and settings["new_years_eve"])
    )
    if late:
        end = max(end, datetime.combine(day + timedelta(days=1), time(0, 30), tz))
    return start, end


def plan(now, settings, zone, items, sunset, valid=True):
    opts = settings[zone]
    today = now.date()
    for d in (today, today - timedelta(days=1)):
        w = window(d, opts, now.tzinfo, sunset)
        if w and w[0].timestamp() <= now.timestamp() < w[1].timestamp():
            break
    else:
        d = today
        w = window(d, opts, now.tzinfo, sunset)
    event = event_on(items, d)
    manual = settings.get("override") if settings.get("override_day") == str(d) else ""
    name = manual or (event[2] if event else ("Normal" if opts["ordinary"] else ""))
    inside = bool(w and w[0].timestamp() <= now.timestamp() < w[1].timestamp())
    ready = bool(settings["enabled"] and opts["enabled"] and name and (valid or manual))
    return {
        "date": str(d),
        "theme": name,
        "manual": bool(manual),
        "inside": inside,
        "active": inside and ready,
        "valid_window": bool(w),
        "start": w[0].strftime("%H:%M") if w else "",
        "end": w[1].strftime("%H:%M") if w else "",
        "overnight": bool(w and w[1].date() > d),
        "begins": int(w[0].timestamp()) if w else 0,
        "until": int(w[1].timestamp()) if w else 0,
    }


def validate(raw, old, rooms, sources, names):
    """Only accept settings values, never client-supplied action or target IDs."""

    def check(ok, msg="Check the lighting settings."):
        if not ok:
            raise ValueError(msg)

    def integer(x, low, high):
        return type(x) is int and low <= x <= high

    check(type(raw) is dict)
    out = defaults()
    check(type(raw.get("enabled")) is bool)
    out["enabled"] = raw["enabled"]
    name = raw.get("override", "")
    check(
        isinstance(name, str) and (not name or name in names), "Choose a listed theme."
    )
    out["override"] = name
    for z in ZONES:
        row = raw.get(z)
        check(isinstance(row, dict))
        for field in ("enabled", "ordinary", "christmas_eve", "new_years_eve"):
            check(type(row.get(field)) is bool)
        check(row.get("mode") in ("sunset", "clock"))
        for field in ("start", "end"):
            check(
                isinstance(row.get(field), str)
                and re.fullmatch(r"(?:[01]\d|2[0-3]):[0-5]\d", row[field]),
                "Use a valid start and end time.",
            )
        check(
            integer(row.get("offset"), -120, 120),
            "Set a sunset offset between −120 and +120 minutes.",
        )
        check(
            integer(row.get("brightness"), 1, 100),
            "Brightness must be between 1% and 100%.",
        )
        if row["mode"] == "clock":

            def minutes(val):
                return int(val[:2]) * 60 + int(val[3:])

            duration = (minutes(row["end"]) - minutes(row["start"])) % 1440
            check(
                0 < duration <= 1080,
                f"Set the {z} schedule between 1 minute and 18 hours.",
            )
        out[z] = {k: row[k] for k in out[z]}
    members = {row["id"] for row in rooms}
    check(isinstance(raw.get("rooms"), dict))
    for key, room in raw["rooms"].items():
        check(
            key in members or key in old["rooms"],
            "Reload to see the latest controllers.",
        )
        check(
            type(room) is dict
            and (room.get("enabled") is None or type(room["enabled"]) is bool)
        )
        check(integer(room.get("level"), 0, 100))
        out["rooms"][key] = {"enabled": room.get("enabled"), "level": room["level"]}
    check(isinstance(raw.get("patterns"), dict))
    choices = {s["value"] for s in sources}
    for key, value in raw["patterns"].items():
        check(type(value) is str)
        check(
            (key in names and valid_pattern(value, choices))
            or old["patterns"].get(key) == value,
            "The outdoor option changed. Refresh and choose an available effect.",
        )
        if value != "keep":
            out["patterns"][key] = value
    return out
