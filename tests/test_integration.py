"""Test tegen een echte Home Assistant."""

import os
import time

from custom_components.bananabox_home.const import DOMAIN, PANEL_URL
from custom_components.bananabox_home.store import HouseStore
from homeassistant.components.frontend import DATA_PANELS
from homeassistant.config_entries import SOURCE_USER
from homeassistant.data_entry_flow import FlowResultType

JPEG = b"\xff\xd8\xff\xe0" + b"0" * 100


def room(**extra):
    """Een kleine kamer."""
    walls = {wall: {"name": f"Muur {wall}", "finish": None} for wall in "nesw"}
    return {"name": "Woonkamer", "W": 420, "L": 560, "H": 260, "walls": walls, **extra}


async def send(client, message):
    """Stuur een opdracht en wacht op het antwoord."""
    await client.send_json_auto_id(message)
    while (answer := await client.receive_json())["type"] != "result":
        pass
    return answer


async def save(client, **entry):
    """Bewaar en geef het resultaat."""
    return await send(client, {"type": f"{DOMAIN}/save", **entry})


async def test_config_flow(hass) -> None:
    """Toevoegen kan een keer."""
    flow = await hass.config_entries.flow.async_init(DOMAIN, context={"source": SOURCE_USER})
    assert flow["type"] is FlowResultType.FORM
    result = await hass.config_entries.flow.async_configure(flow["flow_id"], {})
    assert result["type"] is FlowResultType.CREATE_ENTRY
    again = await hass.config_entries.flow.async_init(DOMAIN, context={"source": SOURCE_USER})
    assert again["type"] is FlowResultType.ABORT


async def test_panel_and_page(hass, entry, hass_client_no_auth) -> None:
    """De pagina staat in de zijbalk, werkt en verdwijnt weer."""
    panel = hass.data[DATA_PANELS][PANEL_URL]
    url = panel.config["_panel_custom"]["module_url"]
    client = await hass_client_no_auth()
    for name in ("panel.js", "fit.js", "icon.svg"):
        answer = await client.get(url.replace("panel.js", name))
        assert answer.status == 200, name
    assert await hass.config_entries.async_unload(entry.entry_id)
    assert PANEL_URL not in hass.data[DATA_PANELS]
    assert await hass.config_entries.async_setup(entry.entry_id)
    assert PANEL_URL in hass.data[DATA_PANELS]


async def test_save_conflict_reload(hass, entry, hass_ws_client) -> None:
    """Bewaren, een botsing weigeren en na een herstart alles terugvinden."""
    client = await hass_ws_client(hass)
    saved = (await save(client, room=room()))["result"]
    assert saved["rev"] == 1
    newer = await save(client, room={**saved, "name": "Zitkamer"})
    assert newer["result"]["rev"] == 2
    assert (await save(client, room=saved))["error"]["code"] == "conflict"
    store = HouseStore(hass)
    await store.async_load()
    assert [r["name"] for r in store.async_view()["rooms"]] == ["Zitkamer"]


async def test_ceiling_and_old_rooms(hass, entry, hass_ws_client) -> None:
    """Balken, lampen en maten in inches; kamers van een oude versie blijven werken."""
    client = await hass_ws_client(hass)
    beam = {"id": 1, "name": "Balk 1", "dir": "y", "p": 100.33, "w": 7, "h": 18}
    lamp = {"id": 1, "name": "Lamp 1", "x": 210, "y": 280, "d": 40, "h": 0}
    new = room(beams=[beam], lamps=[lamp], group=" Schuur ")
    saved = (await save(client, room=new))["result"]
    assert (saved["beams"], saved["lamps"], saved["group"]) == ([beam], [lamp], "Schuur")
    for wrong in ({"beams": [{**beam, "dir": "z"}]}, {"beams": [beam, beam]}, {"lamps": [{**lamp, "d": 0}]}):
        assert (await save(client, room=room(**wrong)))["error"]["code"] == "invalid_format"
    old = {key: value for key, value in saved.items() if key not in ("beams", "lamps", "group")}
    store = HouseStore(hass)
    await store._store.async_save({"rooms": {saved["id"]: old}, "finishes": {}})
    await store.async_load()
    loaded = store.async_view()["rooms"][0]
    assert (loaded["beams"], loaded["lamps"], loaded["group"]) == ([], [], "")
    assert loaded["W"] == 420


async def test_live_updates(hass, entry, hass_ws_client) -> None:
    """Een ander toestel ziet de wijziging meteen."""
    first, second = await hass_ws_client(hass), await hass_ws_client(hass)
    await second.send_json_auto_id({"type": f"{DOMAIN}/subscribe"})
    assert (await second.receive_json())["success"]
    assert (await second.receive_json())["event"] == {"rooms": [], "finishes": []}
    await save(first, room=room())
    assert (await second.receive_json())["event"]["rooms"][0]["name"] == "Woonkamer"


async def test_finishes(hass, entry, hass_ws_client) -> None:
    """Verf op een muur kan niet zomaar weg."""
    client = await hass_ws_client(hass)
    paint = (await save(client, finish={"kind": "verf", "name": "Zuiver wit", "code": "RAL 9010"}))["result"]
    walls = {**room()["walls"], "n": {"name": "Raamkant", "finish": paint["id"]}}
    used = (await save(client, room=room(walls=walls)))["result"]
    delete = {"type": f"{DOMAIN}/delete"}
    in_use = await send(client, {**delete, "kind": "finishes", "entry_id": paint["id"]})
    assert in_use["error"]["code"] == "in_use"
    assert (await send(client, {**delete, "kind": "rooms", "entry_id": used["id"]}))["success"]
    assert (await send(client, {**delete, "kind": "finishes", "entry_id": paint["id"]}))["success"]
    walls["n"]["finish"] = "a" * 32
    assert (await save(client, room=room(walls=walls)))["error"]["code"] == "unknown_finish"


async def test_bad_input(hass, entry, hass_ws_client) -> None:
    """Onzin wordt geweigerd."""
    client = await hass_ws_client(hass)
    item = {"id": 1, "name": "Kast", "x": 0, "y": 0, "w": 100, "d": 40, "h": 200}
    for wrong in (
        {"W": 0}, {"name": "  "}, {"vreemd": 1}, {"items": [item, item]},
        {"items": [{**item, "photo": "../../secrets.yaml"}]},
    ):
        assert (await save(client, room=room(**wrong)))["error"]["code"] == "invalid_format"
    assert not (await save(client))["success"]


async def test_photos(hass, entry, hass_client, hass_client_no_auth, hass_ws_client) -> None:
    """Foto's zijn alleen voor ingelogde gebruikers, met controle op de inhoud."""
    client, stranger = await hass_client(), await hass_client_no_auth()
    url = f"/api/{DOMAIN}/photo"
    assert (await stranger.post(url, data=JPEG)).status == 401
    assert (await client.post(url, data=b"<html>")).status == 415
    assert (await client.post(url, data=JPEG + b"0" * 10 * 1024 * 1024)).status == 413
    answer = await client.post(url, data=JPEG)
    assert answer.status == 200
    photo = (await answer.json())["id"]
    assert (await stranger.get(f"{url}/{photo}")).status == 401
    shown = await client.get(f"{url}/{photo}")
    assert await shown.read() == JPEG
    assert shown.headers["Content-Type"] == "image/jpeg"
    assert (await client.get(f"{url}/..%2F..%2Fsecrets.yaml")).status in (400, 404)
    assert (await client.get(f"{url}/secrets.yaml")).status == 404
    assert (await client.get(f"{url}/{'0' * 32}")).status == 404
    websocket = await hass_ws_client(hass)
    signed = await send(websocket, {"type": "auth/sign_path", "path": f"{url}/{photo}"})
    assert (await stranger.get(signed["result"]["path"])).status == 200


async def test_photo_cleanup(hass, entry, hass_ws_client) -> None:
    """Alleen oude foto's die nergens bij horen gaan weg."""
    store = entry.runtime_data
    used, orphan, fresh = [
        await hass.async_add_executor_job(store.write_photo, JPEG) for _ in range(3)
    ]
    old = time.time() - 2 * 24 * 3600
    for photo in (used, orphan):
        os.utime(store.photo_dir / photo, (old, old))
    client = await hass_ws_client(hass)
    item = {"id": 1, "name": "Kast", "x": 0, "y": 0, "w": 100, "d": 40, "h": 200, "photo": used}
    assert (await save(client, room=room(items=[item])))["success"]
    await HouseStore(hass).async_load()
    assert {path.name for path in store.photo_dir.iterdir()} == {used, fresh}
