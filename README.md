# Bananabox Huis

[Nederlands](README.nl.md)

<img src="custom_components/bananabox_home/brand/icon.png" width="96" alt="">

*Huis* is Dutch for *house*. This Home Assistant integration adds a page with the measurements of
your home: rooms, walls, doors, windows, light switches, sockets, radiators, furniture, paint and
wallpaper. Available in English and Dutch.

- **Does it fit?** Enter the size of a piece of furniture while you are in the shop and see whether
  it fits. Radiators, door swings and light switches are taken into account.
- **Room** Furniture and radiators to scale, with a photo and a note.
- **Walls** What is where on each wall, which paint or wallpaper is on it and how much you need.
- **Search** Through the whole house, for example by colour code.

## Installation

Requires Home Assistant 2026.12 or newer. Make a backup first.

1. Go to **Settings → Marketplace → Add from link** and paste
   `https://github.com/WouterNab/bananabox-ha-home`, type **Integration**.
2. Install **Bananabox Huis** and restart Home Assistant.
3. Go to **Settings → Devices & services → Add integration** and choose **Bananabox Huis**.
   The page then appears in the sidebar.

Without the Marketplace: copy `custom_components/bananabox_home` to `custom_components` in your
Home Assistant folder, restart, and continue with step 3.

## Where is my data?

Only in your own Home Assistant, and therefore in its backups:

- measurements in `.storage/bananabox_home`
- photos in `bananabox_home/fotos`

Everyone who can log in to your Home Assistant can view and change the data. Photos are resized on
your phone before uploading, which also removes any location stored in them. Removing the
integration leaves the data in place.

## Languages

The page follows the language of your Home Assistant profile and falls back to English. To add a
language, copy `custom_components/bananabox_home/frontend/lang/en.json` to, for example, `de.json`,
translate the texts and open a pull request. Leave anything in `{braces}` unchanged.

## Not supported yet

- Sloped walls and L-shaped rooms. Split such a room into rectangles for now.
- Inches. All sizes are in centimetres.
