"""Bananabox Huis: maten, muren, verf en meubels van je huis."""

from __future__ import annotations

from pathlib import Path

from homeassistant.components import frontend, panel_custom
from homeassistant.components.http import StaticPathConfig
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.typing import ConfigType
from homeassistant.loader import async_get_integration

from .api import async_register_api
from .const import DOMAIN, PANEL_ELEMENT, PANEL_URL, STATIC_URL, TITLE
from .store import HouseStore

CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)

type HouseConfigEntry = ConfigEntry[HouseStore]


async def _static_url(hass: HomeAssistant) -> str:
    """Het versienummer in het adres voorkomt een oude pagina na een update."""
    integration = await async_get_integration(hass, DOMAIN)
    return f"{STATIC_URL}/{integration.version}"


async def async_setup(hass: HomeAssistant, config: ConfigType) -> bool:
    """Meld de vaste onderdelen eenmalig aan."""
    await hass.http.async_register_static_paths(
        [
            StaticPathConfig(
                await _static_url(hass), str(Path(__file__).parent / "frontend"), False
            )
        ]
    )
    async_register_api(hass)
    return True


async def async_setup_entry(hass: HomeAssistant, entry: HouseConfigEntry) -> bool:
    """Start de opslag en zet de pagina in de zijbalk."""
    store = HouseStore(hass)
    await store.async_load()
    entry.runtime_data = store
    base = await _static_url(hass)
    await panel_custom.async_register_panel(
        hass,
        frontend_url_path=PANEL_URL,
        webcomponent_name=PANEL_ELEMENT,
        sidebar_title=TITLE,
        sidebar_icon="mdi:home-floor-0",
        module_url=f"{base}/panel.js",
        require_admin=False,
    )
    return True


async def async_unload_entry(hass: HomeAssistant, entry: HouseConfigEntry) -> bool:
    """Haal de pagina weg; de gegevens blijven bewaard."""
    frontend.async_remove_panel(hass, PANEL_URL)
    return True
