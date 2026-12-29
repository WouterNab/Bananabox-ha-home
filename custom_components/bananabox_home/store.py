"""Opslag van kamers, verf en behang, met de foto's ernaast."""

from __future__ import annotations

from collections.abc import Callable
from pathlib import Path
import time
from typing import Any
from uuid import uuid4

from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.storage import Store

from .const import PHOTO_DIR, STORAGE_KEY, STORAGE_VERSION

KINDS = ("rooms", "finishes")
ORPHAN_SECONDS = 24 * 60 * 60


class Conflict(Exception):
    """Iemand anders heeft dit onderdeel intussen gewijzigd of verwijderd."""


class InUse(Exception):
    """De verf of het behang zit nog op een muur."""


def photo_type(data: bytes) -> str | None:
    """Herken het type aan de inhoud, niet aan de bestandsnaam."""
    if data.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "image/webp"
    return None


class HouseStore:
    """Alle gegevens van het huis."""

    def __init__(self, hass: HomeAssistant) -> None:
        """Maak de opslag aan."""
        self.hass = hass
        self.photo_dir = Path(hass.config.path(PHOTO_DIR))
        self._store: Store[dict[str, Any]] = Store(
            hass, STORAGE_VERSION, STORAGE_KEY, atomic_writes=True
        )
        self._data: dict[str, dict[str, Any]] = {kind: {} for kind in KINDS}
        self._listeners: set[Callable[[], None]] = set()

    async def async_load(self) -> None:
        """Lees de gegevens van schijf."""
        if stored := await self._store.async_load():
            for kind in KINDS:
                self._data[kind] = dict(stored.get(kind, {}))
        for room_id, room in self._data["rooms"].items():
            # Kamers van voor versie 0.3.0 hebben deze velden nog niet.
            self._data["rooms"][room_id] = {"beams": [], "lamps": [], "group": "", **room}
        await self.hass.async_add_executor_job(self._clean_photos, self._photos_used())

    @callback
    def async_view(self) -> dict[str, Any]:
        """Alles wat de pagina nodig heeft."""
        return {
            kind: sorted(
                self._data[kind].values(), key=lambda entry: entry["name"].casefold()
            )
            for kind in KINDS
        }

    @callback
    def async_listen(self, listener: Callable[[], None]) -> Callable[[], None]:
        """Geef een seintje bij elke wijziging."""
        self._listeners.add(listener)

        @callback
        def remove() -> None:
            self._listeners.discard(listener)

        return remove

    async def async_save(self, kind: str, entry: dict[str, Any]) -> dict[str, Any]:
        """Bewaar een kamer of afwerking; weiger als er een nieuwere versie is."""
        entries = self._data[kind]
        entry_id = entry.get("id")
        if entry_id is None:
            entry_id = uuid4().hex
            revision = 0
        else:
            current = entries.get(entry_id)
            if current is None or current["rev"] != entry["rev"]:
                raise Conflict
            revision = current["rev"]
        saved = {**entry, "id": entry_id, "rev": revision + 1}
        previous = entries.get(entry_id)
        entries[entry_id] = saved
        try:
            await self._async_write()
        except BaseException:
            if previous is None:
                entries.pop(entry_id, None)
            else:
                entries[entry_id] = previous
            raise
        return saved

    async def async_delete(self, kind: str, entry_id: str) -> None:
        """Verwijder een kamer of afwerking."""
        if kind == "finishes" and any(
            wall["finish"] == entry_id
            for room in self._data["rooms"].values()
            for wall in room["walls"].values()
        ):
            raise InUse
        if self._data[kind].pop(entry_id, None) is None:
            raise Conflict
        await self._async_write()

    @callback
    def async_finish_ids(self) -> set[str]:
        """De bekende verf- en behangsoorten."""
        return set(self._data["finishes"])

    async def _async_write(self) -> None:
        await self._store.async_save(self._data)
        for listener in list(self._listeners):
            listener()

    def _photos_used(self) -> set[str]:
        used = {finish["photo"] for finish in self._data["finishes"].values()}
        for room in self._data["rooms"].values():
            used.update(item["photo"] for item in room["items"])
        return {photo for photo in used if photo}

    def _clean_photos(self, used: set[str]) -> None:
        """Ruim foto's op die al een dag nergens meer bij horen."""
        if not self.photo_dir.is_dir():
            return
        limit = time.time() - ORPHAN_SECONDS
        for path in self.photo_dir.iterdir():
            if path.name not in used and path.stat().st_mtime < limit:
                path.unlink(missing_ok=True)

    def write_photo(self, data: bytes) -> str:
        """Bewaar een foto en geef het nummer terug (buiten de event loop)."""
        self.photo_dir.mkdir(parents=True, exist_ok=True)
        photo_id = uuid4().hex
        temporary = self.photo_dir / f"{photo_id}.tmp"
        temporary.write_bytes(data)
        temporary.replace(self.photo_dir / photo_id)
        return photo_id

    def read_photo(self, photo_id: str) -> bytes | None:
        """Lees een foto (buiten de event loop)."""
        try:
            return (self.photo_dir / photo_id).read_bytes()
        except FileNotFoundError:
            return None
