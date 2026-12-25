# Holiday Lighting

![Holiday Lighting icon](custom_components/holiday_lighting/brand/icon.png)

An administrator sidebar panel that schedules indoor WLED controllers and an outdoor light independently from one Home Assistant calendar. Scheduling runs in Home Assistant with the panel closed.

## Install with HACS

Requires Home Assistant Core 2026.12.3 or newer, a calendar with all-day events and an outdoor light entity. Add the WLED integration to use the indoor zone.

1. Open HACS, select the three-dot menu and choose **Custom repositories**.
2. Add `https://github.com/sljenkins975/ha-holiday-lighting` as **Integration**.
3. Find **Holiday Lighting**, download it and restart Home Assistant.
4. On a new installation, open **Settings → Devices & services → Add integration → Holiday Lighting**. Select your calendar and outdoor light. Open **Holiday Lighting** in the sidebar. Schedules start paused.

### Migrating a manual installation

Back up Home Assistant. Choose a time outside a scheduled lighting window. Move the old `custom_components/holiday_lighting` folder outside `custom_components`, then download the HACS version before restarting. Restore the old folder if the download fails. Keep the existing integration entry. Removing it deletes the schedule store.

The domain, entry data fields, storage key and sidebar path are unchanged. Review the calendar, outdoor light, selected controllers, schedules and brightness after restarting. Future updates can be installed in HACS.

## Set up your first holiday

- Create an all-day calendar event with the same title as a WLED preset, for example **Christmas**. Configure the preset on each participating WLED controller. The end date is exclusive. Timed events are ignored.
- Select controllers individually in the panel. The optional **Holiday Lights** label on a WLED device or its Preset entity provides an initial selection.
- Choose a start time or sunset offset, end time and brightness for each zone. Use an overnight window for events continuing past midnight. The theme follows the date on which the window starts.
- The outdoor light can be a regular Home Assistant light. The panel offers controls based on capabilities reported by the integration. Alternating colors uses scheduled color changes. It does not require a built-in pattern.
- Leave schedules paused and save changes. With participating lights off, test one zone at a time using the 60-second test. Tests use saved settings and can switch real lights on and off.
- Return **Tonight’s theme** to **Use calendar**. Disable any overlapping automation before enabling schedules and saving. If a lighting window is already open, the lights can turn on immediately.

| New installation defaults | Start | End | Brightness |
| --- | --- | --- | --- |
| Indoor | Sunset | 10 PM | 35% |
| Outdoor | Sunset | 11 PM | 60% |

The indoor zone supports per-controller brightness. The outdoor zone supports power, brightness and compatible color or effect controls. Christmas Eve and New Year's Eve can be extended past midnight independently in each zone. For other nights, use the optional Normal setting and a matching indoor preset.

## Privacy and support

The panel uses your Home Assistant session and installed integrations. Device choices and schedules stay in Home Assistant. This project does not ship calendars, device backups, network settings or WLED presets. Check screenshots and logs for sensitive details before posting issues. Include your Home Assistant version, dashboard version and steps to reproduce any problem.
