"""Toevoegen via Instellingen > Apparaten & diensten."""

from __future__ import annotations

from typing import Any

from homeassistant.config_entries import ConfigFlow, ConfigFlowResult

from .const import DOMAIN, TITLE


class HouseConfigFlow(ConfigFlow, domain=DOMAIN):
    """Er valt niets in te stellen; alles gebeurt op de pagina zelf."""

    VERSION = 1

    async def async_step_user(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """Vraag alleen om bevestiging."""
        if user_input is None:
            return self.async_show_form(step_id="user")
        return self.async_create_entry(title=TITLE, data={})
