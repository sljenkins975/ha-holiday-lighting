"""One dashboard for the home."""

try:
    import probatio as vol
except ImportError:
    import voluptuous as vol
from homeassistant.config_entries import ConfigFlow
from homeassistant.helpers.selector import EntitySelector, EntitySelectorConfig

from .const import DOMAIN, TITLE


class HolidayLightingFlow(ConfigFlow, domain=DOMAIN):
    VERSION = 1

    async def async_step_user(self, user_input=None):
        await self.async_set_unique_id(DOMAIN)
        self._abort_if_unique_id_configured()
        if user_input is not None:
            return self.async_create_entry(title=TITLE, data=user_input)
        return self.async_show_form(
            step_id="user",
            data_schema=vol.Schema(
                {
                    vol.Required("calendar"): EntitySelector(
                        EntitySelectorConfig(domain="calendar")
                    ),
                    vol.Required("outdoor"): EntitySelector(
                        EntitySelectorConfig(domain="light")
                    ),
                }
            ),
        )
