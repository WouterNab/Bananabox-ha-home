# Bananabox Huis

[Nederlands](README.nl.md)

<img src="custom_components/bananabox_home/brand/icon.png" width="96" alt="">

*Huis* is Dutch for *house*. This Home Assistant integration adds a page with the measurements of
your home: rooms, walls, doors, windows, light switches, sockets, radiators, furniture, paint and
wallpaper. Available in English and Dutch.

- **Fits?** Enter the size of a piece of furniture while you are in the shop and see whether
  it fits. Radiators, door swings and light switches are taken into account.
- **Room** Furniture and radiators to scale, with a photo and a note.
- **Walls** What is where on each wall, which paint or wallpaper is on it and how much you need.
- **Ceiling** Where the beams are, how far apart and how low, and where the lamps hang. A tall cabinet
  is checked against both.
- **Search** Through the whole house, for example by colour code.

## Installation

Requires Home Assistant 2026.12 or newer. Make a backup first.

1. Open the project in your Home Assistant, install **Bananabox Huis** and restart Home Assistant.

   [![Open Bananabox Huis in the Marketplace of your Home Assistant](https://my.home-assistant.io/badges/marketplace_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=WouterNab&repository=Bananabox-ha-home&category=integration)

2. Add the integration. The page then appears in the sidebar.

   [![Add the Bananabox Huis integration to your Home Assistant](https://my.home-assistant.io/badges/config_flow_start.svg)](https://my.home-assistant.io/redirect/config_flow_start/?domain=bananabox_home)

If the buttons do not work, go to **Settings → Marketplace → Add from link** and paste
`https://github.com/WouterNab/Bananabox-ha-home`, type **Integration**. After the restart, go to
**Settings → Devices & services → Add integration** and choose **Bananabox Huis**.

Without the Marketplace: copy `custom_components/bananabox_home` to `custom_components` in your
Home Assistant folder, restart, and continue with step 2.

## Where is my data?

Only in your own Home Assistant, and therefore in its backups:

- measurements in `.storage/bananabox_home`
- photos in `bananabox_home/fotos`

Everyone who can log in to your Home Assistant can view and change the data. Photos are resized on
your phone before uploading, which also removes any location stored in them. Removing the
integration leaves the data in place.

## Centimetres or inches

The page uses the unit system of your Home Assistant. Tap the cog at the top to choose centimetres
or inches for yourself; others keep their own choice.

## Languages

The page follows the language of your Home Assistant profile and falls back to English. To add a
language, copy `custom_components/bananabox_home/frontend/lang/en.json` to, for example, `de.json`,
translate the texts and open a pull request. Leave anything in `{braces}` unchanged.

## Not supported yet

- Sloped walls and L-shaped rooms. Split such a room into rectangles for now.
