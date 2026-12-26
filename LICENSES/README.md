# Lisenser og kildehenvisninger for data og kode fra andre

## Innhold

- [Oversikt over data og kode](#oversikt-over-data-og-kode)
- [Algoritmene](#algoritmene)
- [Veiledningen](#veiledningen)

## Oversikt over data og kode

| Hva | Hvor i prosjektet | Lisens / vilkår | Kreditering |
|---|---|---|---|
| p5.js 1.11.13 (uendret fil) | vendor/p5.min.js | LGPL-2.1, se p5.js-LGPL-2.1.txt. Kildekode: https://github.com/processing/p5.js/tree/v1.11.13 | p5.js-prosjektet og Processing Foundation, https://p5js.org/ |
| d3-celestial (stjerner, stjernebilder, Melkeveien) | core/starData.js | BSD-3-Clause, se d3-celestial-BSD-3-Clause.txt | Olaf Frohn |
| Terrain Tiles (høydedata) | assets/maps/*.dem.png, core/mapFetcher.js | Kildene krever kreditering, se https://github.com/tilezen/joerd/blob/master/docs/attribution.md | «Norway terrain data © Kartverket» (CC BY 4.0); «Europe terrain data produced using Copernicus data and information funded by the European Union – EU-DEM layers»; SRTM og GMTED2010 «courtesy of the U.S. Geological Survey»; ETOPO1 (NOAA) |
| OpenStreetMap (gater, vann, bygninger) | core/mapFetcher.js, opplastede filer | ODbL 1.0 | «© OpenStreetMap-bidragsytere», https://www.openstreetmap.org/copyright. Tegnede kart får kildehenvisningen automatisk (kan slås av, men bør stå på når kartet deles). |
| Nominatim og Overpass | core/mapFetcher.js | Bruksregler: https://operations.osmfoundation.org/policies/nominatim/ | Bare enkeltsøk på brukerens initiativ |
| qrcode-generator (QR-koder for delingslenker) | vendor/qrcode.mjs | MIT | Kazuhiko Arase, https://github.com/kazuhikoarase/qrcode-generator |
| opentype.js 1.3.4 (leser skriftfiler: TTF, OTF, WOFF) | vendor/opentype.mjs, core/fontOutline.js | MIT, se opentype.js-MIT.txt (bruker også tiny-inflate, MIT, Devon Govett) | Frederik De Bleser og bidragsytere, https://github.com/opentypejs/opentype.js |
| Skrifter som brukeren laster opp | lagres bare i nettleseren (localStorage) | Skriftens egen lisens. Brukeren må selv ha lov til å bruke skriften. SIL Open Font License (OFL) tillater bruk i egne tegninger | https://openfontlicense.org/ |
| Natural Earth (kyst, grenser, innsjøer, elver) | core/worldData.js (laget med tools/prep_world.py) | Public domain, se https://www.naturalearthdata.com/about/terms-of-use/ | «Made with Natural Earth», https://www.naturalearthdata.com |
| Urtica design-logoen og Urtica OpenPlot-ikonet | assets/urtica-design-logo.png, assets/icon/ | Tilhører Urtica design, omfattes ikke av GPL-lisensen | Urtica design |
| Mulberry32 | core/prng.js | CC0 (Tommy Ettinger) | https://gist.github.com/tommyettinger/46a874533244883189143505d203312c |

## Algoritmene

Alle algoritmer er skrevet på nytt i dette prosjektet. Personene og verkene de bygger på er kreditert,
med lenker, i `generators/credits.js` og under «Takk og kilder» i programmet.

## Veiledningen

Teksten, skjermbildene og eksempelbildene i `docs/guide` og `assets/guide` er laget til dette prosjektet.
