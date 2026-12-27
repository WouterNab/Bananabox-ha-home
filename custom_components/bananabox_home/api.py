"""Verbinding tussen de pagina en de opslag."""

from __future__ import annotations

import re
from typing import Any

from aiohttp import web
import probatio as vol

from homeassistant.components import websocket_api
from homeassistant.components.http import KEY_HASS, HomeAssistantView
from homeassistant.core import HomeAssistant, callback

from .const import DOMAIN, MAX_PHOTO_BYTES
from .schema import FINISH, ROOM
from .store import Conflict, HouseStore, InUse, photo_type

PHOTO_ID = re.compile(r"[0-9a-f]{32}")


def _store(hass: HomeAssistant) -> HouseStore | None:
    entries = hass.config_entries.async_loaded_entries(DOMAIN)
    return entries[0].runtime_data if entries else None


def _not_ready(connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    connection.send_error(msg["id"], "not_ready", "Bananabox Huis is niet gestart")


@callback
def async_register_api(hass: HomeAssistant) -> None:
    """Meld de opdrachten en de foto's aan bij Home Assistant."""
    websocket_api.async_register_command(hass, ws_subscribe)
    websocket_api.async_register_command(hass, ws_save)
    websocket_api.async_register_command(hass, ws_delete)
    hass.http.register_view(PhotoUploadView())
    hass.http.register_view(PhotoView())


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/subscribe"})
@callback
def ws_subscribe(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Stuur alles, en daarna opnieuw bij elke wijziging."""
    if (store := _store(hass)) is None:
        return _not_ready(connection, msg)

    @callback
    def send() -> None:
        connection.send_message(
            websocket_api.event_message(msg["id"], store.async_view())
        )

    connection.subscriptions[msg["id"]] = store.async_listen(send)
    connection.send_result(msg["id"])
    send()
    return None


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/save",
        vol.Exclusive("room", "entry"): ROOM,
        vol.Exclusive("finish", "entry"): FINISH,
    }
)
@websocket_api.async_response
async def ws_save(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Bewaar een kamer, of een verf of behang."""
    if (store := _store(hass)) is None:
        return _not_ready(connection, msg)
    if (room := msg.get("room")) is not None:
        kind, entry = "rooms", room
        known = store.async_finish_ids()
        if any(wall["finish"] not in (None, *known) for wall in room["walls"].values()):
            connection.send_error(msg["id"], "unknown_finish", "Afwerking bestaat niet")
            return None
    elif (finish := msg.get("finish")) is not None:
        kind, entry = "finishes", finish
    else:
        connection.send_error(msg["id"], "invalid_format", "Niets om te bewaren")
        return None
    try:
        saved = await store.async_save(kind, entry)
    except Conflict:
        connection.send_error(msg["id"], "conflict", "Intussen door iemand gewijzigd")
        return None
    connection.send_result(msg["id"], saved)
    return None


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/delete",
        vol.Required("kind"): vol.In(("rooms", "finishes")),
        vol.Required("entry_id"): str,
    }
)
@websocket_api.async_response
async def ws_delete(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Verwijder een kamer, of een verf of behang."""
    if (store := _store(hass)) is None:
        return _not_ready(connection, msg)
    try:
        await store.async_delete(msg["kind"], msg["entry_id"])
    except InUse:
        connection.send_error(msg["id"], "in_use", "Zit nog op een muur")
        return None
    except Conflict:
        connection.send_error(msg["id"], "conflict", "Bestaat niet meer")
        return None
    connection.send_result(msg["id"])
    return None


class PhotoUploadView(HomeAssistantView):
    """Ontvang een foto. Alleen voor ingelogde gebruikers."""

    url = f"/api/{DOMAIN}/photo"
    name = f"api:{DOMAIN}:upload"

    async def post(self, request: web.Request) -> web.Response:
        """Bewaar de foto en geef het nummer terug."""
        hass = request.app[KEY_HASS]
        if (store := _store(hass)) is None:
            return self.json_message("Bananabox Huis is niet gestart", 503)
        data = bytearray()
        async for chunk in request.content.iter_chunked(64 * 1024):
            data += chunk
            if len(data) > MAX_PHOTO_BYTES:
                return self.json_message("De foto is te groot (maximaal 10 MB)", 413)
        if photo_type(bytes(data[:16])) is None:
            return self.json_message("Dit is geen JPG, PNG of WebP", 415)
        photo_id = await hass.async_add_executor_job(store.write_photo, bytes(data))
        return self.json({"id": photo_id})


class PhotoView(HomeAssistantView):
    """Toon een foto. Alleen met login of een ondertekende link."""

    url = f"/api/{DOMAIN}/photo/{{photo_id}}"
    name = f"api:{DOMAIN}:photo"

    async def get(self, request: web.Request, photo_id: str) -> web.Response:
        """Stuur de foto."""
        hass = request.app[KEY_HASS]
        store = _store(hass)
        if store is None or not PHOTO_ID.fullmatch(photo_id):
            raise web.HTTPNotFound
        data = await hass.async_add_executor_job(store.read_photo, photo_id)
        if data is None or (content_type := photo_type(data[:16])) is None:
            raise web.HTTPNotFound
        return web.Response(
            body=data,
            content_type=content_type,
            headers={
                "Cache-Control": "private, max-age=86400",
                "X-Content-Type-Options": "nosniff",
            },
        )
