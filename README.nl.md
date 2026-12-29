# Bananabox Huis

[English](README.md)

<img src="custom_components/bananabox_home/brand/icon.png" width="96" alt="">

Een pagina in Home Assistant met de maten van je huis: kamers, muren, deuren, ramen,
lichtknoppen, stopcontacten, verwarmingen, meubels, verf en behang.

- **Past het?** Vul in de winkel de maten van een meubel in en zie of het past.
  Verwarmingen, draaiende deuren en lichtknoppen tellen mee.
- **Kamer** Meubels en verwarmingen op maat, met foto en notitie.
- **Muren** Per muur wat waar zit, welke verf of welk behang erop zit en hoeveel je nodig hebt.
- **Plafond** Waar de balken zitten, hoe ver uit elkaar en hoe laag, en waar de lampen hangen. Bij
  een hoge kast telt dat allebei mee.
- **Zoeken** Door het hele huis, bijvoorbeeld op kleurcode.

## Installeren

Nodig: Home Assistant 2026.12 of nieuwer. Maak eerst een back-up.

1. Open het project in je Home Assistant, installeer **Bananabox Huis** en start Home Assistant
   opnieuw op.

   [![Open Bananabox Huis in de Marketplace van je Home Assistant](https://my.home-assistant.io/badges/marketplace_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=WouterNab&repository=Bananabox-ha-home&category=integration)

2. Voeg de integratie toe. De pagina staat daarna in de zijbalk.

   [![Voeg de integratie Bananabox Huis toe aan je Home Assistant](https://my.home-assistant.io/badges/config_flow_start.svg)](https://my.home-assistant.io/redirect/config_flow_start/?domain=bananabox_home)

Werken de knoppen niet, ga dan naar **Instellingen → Marketplace → Toevoegen via link** en plak
`https://github.com/WouterNab/Bananabox-ha-home`, soort **Integratie**. Ga na de herstart naar
**Instellingen → Apparaten & diensten → Integratie toevoegen** en kies **Bananabox Huis**.

Zonder Marketplace: kopieer de map `custom_components/bananabox_home` naar
`custom_components` in je Home Assistant-map en ga verder bij stap 2 na een herstart.

## Waar staan je gegevens?

Alleen in je eigen Home Assistant, en dus ook in de back-up daarvan:

- de maten in `.storage/bananabox_home`
- de foto's in `bananabox_home/fotos`

Iedereen die mag inloggen in Home Assistant kan ze bekijken en wijzigen. Foto's worden op je
telefoon verkleind; de locatie die in een foto kan zitten, gaat daarbij verloren.
De integratie verwijderen laat de gegevens staan.

## Centimeters of inches

De pagina volgt de maten van je Home Assistant. Met het tandwiel bovenaan kies je zelf centimeters
of inches; anderen houden hun eigen keuze.

## Talen

Nederlands en Engels; de pagina volgt de taal van je Home Assistant-profiel. Een taal toevoegen:
kopieer `custom_components/bananabox_home/frontend/lang/en.json` naar bijvoorbeeld `de.json`,
vertaal de teksten en stuur een pull request. Laat wat tussen `{accolades}` staat ongewijzigd.

## Nog niet mogelijk

Schuine wanden en L-vormige kamers. Verdeel zo'n kamer voorlopig in rechthoeken.
