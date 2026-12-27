"""Gedeelde onderdelen voor de tests."""

import pytest
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.bananabox_home.const import DOMAIN
from homeassistant.core import HomeAssistant
from homeassistant.setup import async_setup_component


@pytest.fixture(autouse=True)
def _custom_integrations(enable_custom_integrations: None) -> None:
    """Sta deze integratie toe in de tests."""


@pytest.fixture(autouse=True)
def _config_dir(hass: HomeAssistant, tmp_path) -> None:
    """Schrijf foto's naar een tijdelijke map."""
    hass.config.config_dir = str(tmp_path)


@pytest.fixture
async def entry(hass: HomeAssistant) -> MockConfigEntry:
    """Een gestarte Bananabox Huis."""
    assert await async_setup_component(hass, "http", {})
    config_entry = MockConfigEntry(domain=DOMAIN, title="Bananabox Huis")
    config_entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(config_entry.entry_id)
    await hass.async_block_till_done()
    return config_entry


@pytest.fixture
def mock_bluetooth_adapters() -> None:
    """Bluetooth speelt hier geen rol; de testhulp kan er wel op stuklopen."""
