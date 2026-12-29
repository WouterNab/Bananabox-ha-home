"""Controle van alles wat de pagina instuurt."""

from __future__ import annotations

from typing import Any

import probatio as vol

WALLS = ("n", "e", "s", "w")
MAX_CM = 5000



def _hundredths(value: float) -> float:
    """Op 0,1 mm afronden; hele centimeters blijven hele getallen."""
    value = round(value, 2)
    return int(value) if value == int(value) else value


# Altijd centimeters. Met decimalen, want een inch is 2,54 cm.
_CM = vol.All(vol.Coerce(float), vol.Range(min=0, max=MAX_CM), _hundredths)
_SIZE = vol.All(vol.Coerce(float), vol.Range(min=0.1, max=MAX_CM), _hundredths)
_ROOM_SIZE = vol.All(vol.Coerce(float), vol.Range(min=50, max=MAX_CM), _hundredths)
_SUB_ID = vol.All(int, vol.Range(min=1, max=1_000_000))
_ID = vol.All(str, vol.Match(r"^[0-9a-f]{32}$"))
_NAME = vol.All(str, vol.Strip, vol.Length(min=1, max=60))
_TEXT = vol.All(str, vol.Strip, vol.Length(max=120))
_NOTE = vol.All(str, vol.Strip, vol.Length(max=1000))
_AMOUNT = vol.All(vol.Coerce(float), vol.Range(min=0.1, max=1000))
_REV = vol.All(int, vol.Range(min=0))


def _unique_ids(items: list[dict[str, Any]]) -> list[dict[str, Any]]:
    if len({item["id"] for item in items}) != len(items):
        raise vol.Invalid("dubbele id")
    return items


WALL = vol.Schema(
    {
        vol.Required("name"): _NAME,
        vol.Optional("finish", default=None): vol.Any(None, _ID),
    }
)

OPENING = vol.Schema(
    {
        vol.Required("id"): _SUB_ID,
        vol.Required("t"): vol.In(("raam", "deur", "knop", "stop", "tv")),
        vol.Required("name"): _NAME,
        vol.Required("wall"): vol.In(WALLS),
        vol.Required("u"): _CM,
        vol.Required("w"): _SIZE,
        vol.Required("lo"): _CM,
        vol.Required("hi"): _SIZE,
        vol.Optional("out", default=False): bool,
    }
)

ITEM = vol.Schema(
    {
        vol.Required("id"): _SUB_ID,
        vol.Required("name"): _NAME,
        vol.Required("x"): _CM,
        vol.Required("y"): _CM,
        vol.Required("w"): _SIZE,
        vol.Required("d"): _SIZE,
        vol.Required("h"): _SIZE,
        vol.Optional("fix", default=False): bool,
        vol.Optional("note", default=""): _NOTE,
        vol.Optional("photo", default=None): vol.Any(None, _ID),
    }
)

# Een balk loopt over de hele kamer: "x" van links naar rechts, "y" van boven naar beneden.
# p = afstand vanaf de muur boven of links, h = hoever hij onder het plafond uitsteekt.
BEAM = vol.Schema(
    {
        vol.Required("id"): _SUB_ID,
        vol.Required("name"): _NAME,
        vol.Required("dir"): vol.In(("x", "y")),
        vol.Required("p"): _CM,
        vol.Required("w"): _SIZE,
        vol.Required("h"): _SIZE,
    }
)

# x en y zijn het midden van de lamp, d de doorsnede, h hoever hij naar beneden hangt.
LAMP = vol.Schema(
    {
        vol.Required("id"): _SUB_ID,
        vol.Required("name"): _NAME,
        vol.Required("x"): _CM,
        vol.Required("y"): _CM,
        vol.Required("d"): _SIZE,
        vol.Required("h"): _CM,
    }
)

ROOM = vol.Schema(
    {
        vol.Optional("id"): _ID,
        vol.Optional("rev", default=0): _REV,
        vol.Required("name"): _NAME,
        vol.Optional("area_id", default=None): vol.Any(
            None, vol.All(str, vol.Length(min=1, max=255))
        ),
        vol.Required("W"): _ROOM_SIZE,
        vol.Required("L"): _ROOM_SIZE,
        vol.Required("H"): _ROOM_SIZE,
        vol.Required("walls"): {vol.Required(wall): WALL for wall in WALLS},
        vol.Optional("open", default=list): vol.All(
            [OPENING], vol.Length(max=200), _unique_ids
        ),
        vol.Optional("items", default=list): vol.All(
            [ITEM], vol.Length(max=200), _unique_ids
        ),
        vol.Optional("beams", default=list): vol.All(
            [BEAM], vol.Length(max=100), _unique_ids
        ),
        vol.Optional("lamps", default=list): vol.All(
            [LAMP], vol.Length(max=100), _unique_ids
        ),
        vol.Optional("group", default=""): vol.All(str, vol.Strip, vol.Length(max=60)),
        vol.Optional("note", default=""): _NOTE,
    }
)

FINISH = vol.Schema(
    {
        vol.Optional("id"): _ID,
        vol.Optional("rev", default=0): _REV,
        vol.Required("kind"): vol.In(("verf", "behang")),
        vol.Required("name"): _NAME,
        vol.Optional("brand", default=""): _TEXT,
        vol.Optional("code", default=""): _TEXT,
        vol.Optional("hex", default="#e8e8e4"): vol.All(
            str, vol.Match(r"^#[0-9a-fA-F]{6}$")
        ),
        vol.Optional("gloss", default=""): _TEXT,
        vol.Optional("date", default=""): _TEXT,
        vol.Optional("lot", default=""): _TEXT,
        vol.Optional("note", default=""): _NOTE,
        vol.Optional("photo", default=None): vol.Any(None, _ID),
        vol.Optional("coverage", default=10): _AMOUNT,
        vol.Optional("coats", default=2): vol.All(int, vol.Range(min=1, max=10)),
        vol.Optional("roll_w", default=53): _AMOUNT,
        vol.Optional("roll_l", default=1005): vol.All(
            vol.Coerce(float), vol.Range(min=1, max=20000)
        ),
        vol.Optional("repeat", default=0): _CM,
    }
)
