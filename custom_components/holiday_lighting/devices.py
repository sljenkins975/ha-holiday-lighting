"""Resolve device controls from the HA registries, without guessing global IDs."""

import re
from colorsys import rgb_to_hsv

from homeassistant.components.light import LightEntityFeature
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers import label_registry as lr

from .const import LABEL

DIMMABLE = {"brightness", "color_temp", "hs", "xy", "rgb", "rgbw", "rgbww", "white"}
COLOR = {"hs", "xy", "rgb", "rgbw", "rgbww"}


def strings(seq):
    return [item for item in (seq or []) if isinstance(item, str) and item]


def current(hass, entity_id):
    obj = hass.states.get(entity_id) if entity_id else None
    return obj.state if obj else "unavailable"


def controllers(hass, excluded):
    entities, devices = er.async_get(hass), dr.async_get(hass)
    labels = lr.async_get(hass)
    label = labels.async_get_label_by_name(LABEL) or labels.async_get_label(
        "holiday_lights"
    )
    rows = []
    outdoor_entry = entities.async_get(excluded)
    for item in entities.entities.values():
        if item.platform != "wled" or item.disabled_by or not item.device_id:
            continue
        if not item.entity_id.startswith("select.") or not (
            item.translation_key == "preset" or str(item.unique_id).endswith("_preset")
        ):
            continue
        if outdoor_entry and item.device_id == outdoor_entry.device_id:
            continue
        device = devices.async_get(item.device_id)
        if not device or device.disabled_by:
            continue
        lights = [
            e
            for e in er.async_entries_for_device(entities, item.device_id)
            if e.platform == "wled"
            and e.entity_id.startswith("light.")
            and e.entity_id != excluded
        ]
        main = next(
            (
                e
                for e in lights
                if e.translation_key == "main"
                or e.unique_id == str(item.unique_id).removesuffix("_preset")
            ),
            None,
        )
        if not main and len(lights) == 1:
            main = lights[0]
        light = main.entity_id if main else ""
        preset = hass.states.get(item.entity_id)
        rows.append(
            {
                "id": item.device_id,
                "name": device.name_by_user or device.name or item.entity_id,
                "light": light,
                "preset": item.entity_id,
                "state": current(hass, light),
                "marked": bool(
                    label
                    and (
                        label.label_id in item.labels or label.label_id in device.labels
                    )
                ),
                "options": strings(preset.attributes.get("options"))
                if preset and preset.state != "unavailable"
                else [],
                "selected": preset.state if preset else "unavailable",
            }
        )
    return sorted(rows, key=lambda row: row["name"].casefold())


def outdoor_info(hass, entity_id):
    state = hass.states.get(entity_id)
    attrs = state.attributes if state else {}
    modes = set(strings(attrs.get("supported_color_modes")))
    dim = bool(modes & DIMMABLE)
    color = bool(modes & COLOR)
    advertised = strings(attrs.get("effect_list"))
    native = bool(
        int(attrs.get("supported_features") or 0) & int(LightEntityFeature.EFFECT)
    )
    effects = advertised if native else []
    choices = [
        {"value": "keep", "label": "Power and brightness only" if dim else "Power only"}
    ]
    if effects:
        choices.append({"value": "auto", "label": "Match theme name"})
    if "white" in modes:
        choices.append({"value": "white", "label": "White"})
    if color:
        choices.extend(
            [
                {"value": "solid", "label": "Solid color"},
                {"value": "rotate", "label": "Alternate two colors"},
            ]
        )
    choices += [
        {"value": "fx|" + name, "label": name, "group": "Light effects"}
        for name in effects
    ]
    sources = []
    registry = er.async_get(hass)
    outdoor = registry.async_get(entity_id)
    if outdoor and outdoor.device_id:
        for entry in er.async_entries_for_device(registry, outdoor.device_id):
            if (
                not entry.entity_id.startswith("select.")
                or entry.entity_category is not None
            ):
                continue
            sel = hass.states.get(entry.entity_id)
            if not sel or sel.state == "unavailable":
                continue
            options = strings(sel.attributes.get("options"))
            if not options:
                continue
            group = sel.attributes.get("friendly_name") or entry.entity_id
            sources.append(
                {"id": entry.entity_id, "name": group, "count": len(options)}
            )
            choices += [
                {
                    "value": "sel|" + entry.entity_id + "|" + option,
                    "label": option,
                    "group": group,
                }
                for option in options
            ]
    return {
        "id": entity_id,
        "name": attrs.get("friendly_name") or "Outdoor string lights",
        "state": current(hass, entity_id),
        "modes": sorted(modes),
        "dim": dim,
        "color": color,
        "effects": effects,
        "effect": attrs.get("effect"),
        "sources": sources,
        "choices": choices,
    }


def valid_pattern(value, choices):
    if value.startswith("solid|"):
        return "solid" in choices and bool(
            re.fullmatch(r"solid\|#[0-9a-fA-F]{6}", value)
        )
    if value.startswith("rotate|"):
        return "rotate" in choices and bool(
            re.fullmatch(
                r"rotate\|#[0-9a-fA-F]{6}\|#[0-9a-fA-F]{6}\|(5|10|15|30|60)", value
            )
        )
    return value in choices and value not in ("solid", "rotate")


def outdoor_action(info, theme, level, choice, elapsed=0, testing=False):
    """Use exact advertised options. Do not guess select values or emit unsupported attributes."""
    light_data = {"brightness_pct": level} if info["dim"] else {}
    selector = None
    note = ""
    if choice == "auto":
        match = next(
            (
                x
                for x in info["effects"]
                if x.strip().casefold() == theme.strip().casefold()
            ),
            None,
        )
        if match:
            light_data["effect"] = match
    elif choice == "white" and "white" in info["modes"]:
        light_data = {"white": max(1, round(level * 255 / 100))}
    elif info["color"] and choice.startswith(("solid|", "rotate|")):
        parts = choice.split("|")
        color = parts[1]
        if parts[0] == "rotate":
            interval = 30 if testing else int(parts[3]) * 60
            color = parts[1 + (max(0, int(elapsed)) // interval) % 2]
        rgb = bytes.fromhex(color[1:])
        hue, sat, _ = rgb_to_hsv(*rgb)
        light_data["hs_color"] = [round(hue * 360, 3), round(sat * 100, 3)]
    elif choice == "keep":
        pass
    elif choice in {x["value"] for x in info["choices"]} and choice.startswith("fx|"):
        light_data["effect"] = choice[3:]
    elif choice in {x["value"] for x in info["choices"]} and choice.startswith("sel|"):
        _, eid, value = choice.split("|", 2)
        selector = (eid, value)
    else:
        note = "Saved effect is unavailable. Current pattern kept."
    return light_data, selector, note
