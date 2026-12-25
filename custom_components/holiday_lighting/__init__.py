"""Holiday Lighting. Local Home Assistant panel and schedule."""

from pathlib import Path

from homeassistant.components import frontend, panel_custom, websocket_api
from homeassistant.components.http import StaticPathConfig
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.storage import Store

from .const import DOMAIN, PANEL, STATIC, TITLE
from .controller import Lighting

CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)


@websocket_api.websocket_command(
    {"type": "holiday_lighting/panel", "operation": str, "payload": dict}
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_panel(hass, connection, msg):
    """Use this HA session, with no token stored in the panel or the browser bundle."""
    manager = hass.data.get(DOMAIN)
    if not isinstance(manager, Lighting):
        connection.send_error(msg["id"], "not_ready", "Holiday Lighting is starting.")
        return
    try:
        value = await manager.command(
            msg.get("operation", "state"), msg.get("payload", {})
        )
    except ValueError as exc:
        connection.send_error(msg["id"], "invalid_settings", str(exc))
        return
    connection.send_result(msg["id"], value)


async def async_setup(hass, config):
    await hass.http.async_register_static_paths(
        [StaticPathConfig(STATIC, str(Path(__file__).with_name("panel.js")), False)]
    )
    websocket_api.async_register_command(hass, ws_panel)
    return True


async def async_setup_entry(hass, entry):
    engine = Lighting(hass, entry)
    await engine.load()
    await panel_custom.async_register_panel(
        hass,
        frontend_url_path=PANEL,
        webcomponent_name="holiday-lighting-panel",
        sidebar_title=TITLE,
        sidebar_icon="mdi:string-lights",
        module_url=STATIC + "?v=1.1.0",
        require_admin=True,
    )
    hass.data[DOMAIN] = engine
    entry.runtime_data = engine
    engine.start()
    return True


async def async_unload_entry(hass, entry):
    await entry.runtime_data.stop()
    hass.data.pop(DOMAIN, None)
    frontend.async_remove_panel(hass, PANEL)
    return True


async def async_remove_entry(hass, entry):
    await Store(hass, 1, f"{DOMAIN}.{entry.entry_id}").async_remove()
