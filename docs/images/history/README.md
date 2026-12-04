# Pictures of the Btx history site

Source pictures of `samples/btx-history/` ("Die Geschichte von Bildschirmtext", page `*1977#`).
They are made by the scripts in `tools/history-graphics/` and converted into Btx pages by
`npm run docs:btx`. The Btx pages are adaptations of these pictures and carry the same
licenses.

## Map

| File | `map.png` |
|---|---|
| Data | Natural Earth, "Admin 0 - Countries", scale 1:50m, release v5.1.2 |
| URL | https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/ne_50m_admin_0_countries.geojson |
| License | Public domain (https://www.naturalearthdata.com/about/terms-of-use/); no attribution required, given anyway |
| Script | `tools/history-graphics/map.mjs` (downloads into `.cache/`, checks the SHA-256, draws with `projection.mjs`) |

The numbers of the places are not in the PNG; the page builder writes them as text cells over
the converted map. The places and their coordinates are in `tools/history-graphics/places.json`
(coordinates from `docs/history/orte.md`).

## Photos

Cut to 1.6 : 1 and contrast-stretched by `tools/history-graphics/photos.mjs` from the 800 pixel
wide thumbnails on Wikimedia Commons; the script refuses to run if the license Commons reports
differs from `images.json` or the download does not match its SHA-256. Changes: cropped, scaled
down, converted to Btx graphics (a modification, under the same license).

| File | Title | Author | License | Source |
|---|---|---|---|---|
| `photo-modem-dbt03.png` | Modem DBT-03 | Nightflyer | CC BY-SA 3.0 | https://commons.wikimedia.org/wiki/File:Modem_DBT-03.jpg |
| `photo-prestel-terminal.png` | Prestel-Terminal (Tandata TD1400) | Wiffy (English Wikipedia) | CC BY-SA 3.0 | https://commons.wikimedia.org/wiki/File:Prestel-Terminal.jpg |
| `photo-viewdata-seite.png` | Viewdata-Seite 1978 | Bernard Marti | CC BY-SA 2.5 | https://commons.wikimedia.org/wiki/File:Viewdata_Graphics_1.jpg |
| `photo-mupid.png` | MUPID-Decoder C2D | KlausNahr (Flickr) | CC BY-SA 2.0 | https://commons.wikimedia.org/wiki/File:Btx-Museum_1_mupid_Btx-Decoder_C2D_mit_Tastatur_C2D-Keyboard_15.jpg |
| `photo-adastral-park.png` | Adastral Park, Martlesham Heath | Helen Steed (Geograph) | CC BY-SA 2.0 | https://commons.wikimedia.org/wiki/File:Adastral_Park,_Martlesham_Heath_-_geograph.org.uk_-_6497502.jpg |

License texts: https://creativecommons.org/licenses/by-sa/2.0/, `/2.5/`, `/3.0/`. The two
files of `docs/history/bilder.md` with unclear licenses are not used.

## Not from pictures

The title graphic of the Leitseite and the timeline graphic are drawn directly as mosaic cells
in `tools/docs-to-btx/history-site.mjs` (helper: `tools/history-graphics/cells.mjs`).

## Regenerate

```
npm run history:graphics      # map and photos (network, ImageMagick); "-- --pin" pins new downloads
npm run docs:btx              # the Btx pages
```
