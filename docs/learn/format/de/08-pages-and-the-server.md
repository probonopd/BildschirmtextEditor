# 8. Seiten und der Server

[Zurück: Frei definierbare Zeichen](07-drcs.md) | [Weiter: Echte Decoder](09-real-decoders.md)

Ein CEPT-Datenstrom ist nur die Sprache. Jemand muss Seiten speichern, sie auf Anfrage senden und
wissen, welche Seite als nächste kommt. Dieses Kapitel zeigt, wie das Projekt
[bildschirmtext](https://github.com/bildschirmtext/bildschirmtext) (ein moderner quelloffener
Btx-Server unter MIT-Lizenz) das macht, denn der Editor liest und schreibt dessen Dateiaufbau.

![Seite 0a des Servers bildschirmtext: ein Übersichtsmenü](../../../images/format/real-page.png)

Die obige Seite ist die Seite `0a` dieses Projekts. Alles darauf, auch der Umlaut im Titel,
stammt aus den unten beschriebenen Dateien.

## Die Dateien einer Seite

Ein Seitenbestand ist ein Ordner mit kleinen Dateien. Seiten mit demselben Präfix teilen sich einen
Ordner; der Dateiname ist der Rest der Seitennummer.

| Datei | Inhalt |
|---|---|
| `<page>.cept` | Der Seitenkörper als roher CEPT-Datenstrom. Keine Farbpalette, keine frei definierbaren Zeichen |
| `<page>.meta` | JSON: Verweise, Anbietername und -farbe, Bildschirm-löschen-Merker, welche Include-Datei und Farbpalette zu nutzen sind |
| `<name>.pal` | JSON-Farbpalette: `{"palette": ["#ff8800", ...], "start_color": 16}` |
| `<name>.inc` | Ein CEPT-"Include": frei definierbare Zeichen (DRCS) und Bildschirmfarben, die mehrere Seiten teilen |
| `a.glob` | JSON für den ganzen Ordner. Es überschreibt die Schlüssel jeder danebenliegenden `.meta` |

Eine `.meta` der Beispielseite (`data/0/a.meta`):

```json
{
  "include": "a",
  "clear_screen": true,
  "links": { "6": "10401131", "7": "78", "8": "8", "9": "9" },
  "publisher_color": 7
}
```

und ihre `a.glob`:

```json
{ "publisher_name": "!BTX" }
```

| `.meta`-Schlüssel | Bedeutung |
|---|---|
| `links` | Wohin die Eingabe des Benutzers führt: eine Taste (`0`-`9` oder `#`) und die Seite, die sie öffnet |
| `include` | Name einer `.inc` (oder `.cept`) mit den frei definierbaren Zeichen, die diese Seite braucht |
| `palette` | Name einer `.pal`, die als Farben ab 16 definiert wird |
| `clear_screen` | Zuerst den Bildschirm löschen |
| `cls2` | Den Bildschirm nach dem Include noch einmal löschen (für Seiten, die es nicht zeigen dürfen) |
| `parallel_mode` | Vor dem Seitenkörper auf parallele Attribute umschalten (Voreinstellung: seriell) |
| `publisher_name`, `publisher_color` | Text und Farbe der Kopfzeile in Zeile 1 |

(Für Eingabeformulare gibt es weitere Schlüssel; der Editor ignoriert sie.)

## Seitennummern und Folgeseiten

Eine Seitennummer ist eine Ziffernfolge, die auf Buchstaben endet, zum Beispiel `104900a`. Der
Server geht vom längsten Präfix aus: Der längste Anfang der Nummer, der ein Ordner unter `data/`
ist, ist der Ordner, der Rest ist die Datei. So ist `104900a` die Datei `data/1049/00a.cept` und
`0a` die Datei `data/0/a.cept`.

Der **letzte Buchstabe** ist die **Folgeseite**. Die Seiten heißen `a`, `b`, `c` ...; langer Inhalt
(ein Artikel) verteilt sich auf `a`, `b`, `c`. Ein einzelnes `#` springt zur nächsten Folgeseite:
von `a` nach `b` und so weiter. `*#` geht zurück, und beim Zurückgehen über Seitennummern hinweg
springt man zur `a`-Seite der vorherigen.

## Verweise und Navigation

Der Benutzer tippt eine Seitennummer zwischen `*` und `#`: `*104900#`. Einer Nummer, die auf eine
Ziffer endet, wird die Folgeseite `a` angehängt. Die Eingabe wird in Zeile 24 behandelt, deshalb
ist diese Zeile besonders.

| Eingabe | Was geschieht |
|---|---|
| eine Taste aus `links` wie `6` (die Eingabe endet, sobald der getippte Text ein vollständiger Schlüssel ist) | Die Seite öffnen, die `links` nennt |
| `#` allein | Der Verweis namens `#` oder die nächste Folgeseite |
| `*#` | Zurück im Seitenverlauf |
| `*<Ziffern>#` | Zu dieser Seitennummer gehen |
| `*09#` | Hartes Neuladen: Farbpalette und Include erneut senden |
| `*00#` | Dieselbe Seite noch einmal senden |

`*` ist das Steuerzeichen `13` (INI) und `#` ist `1C` (TER) auf der Leitung; der Decoder sendet sie,
wenn der Benutzer die Tasten drückt, sie gehören zu keiner Seite.

## Zeile 1 und Zeile 24: Kopf und Fuß

Ein Seitenkörper darf die Zeilen 2 bis 23 nutzen. Die Zeilen 1 und 24 schreibt der Server selbst
aus den Metadaten: Zeile 1 enthält den Anbieternamen in der Anbieterfarbe (und ein Preisfeld),
Zeile 24 rechts die Seitennummer und links den Cursor für die Eingabe. Der Server sendet diesen
Block aus Kopf und Fuß **vor dem Seitenkörper und noch einmal danach**, und er schützt die Zeilen
(`CSI 1 P`), damit die Eingabe des Benutzers sie nicht überschreiben kann.

Im Bild oben sind die Zeilen 1 und 24 leer: Die Seite selbst nutzt die Zeilen 3 bis 23 (ein Titel
doppelter Höhe in den Zeilen 3-4, den Eingabehinweis in Zeile 23), und Kopf und Fuß fügt der Server
hinzu. Der zusammengesetzte Datenstrom, den der Editor in `core/io/serverpage.js` baut, lässt sie
weg, ebenso der Orakelvergleich.

## Wie der Server eine Seite zusammensetzt

Für jede Anfrage baut der Server diesen Datenstrom (`create_page` in `server/neu-ulm.py`):

| Schritt | Bytes | Wann |
|---|---|---|
| 1 | `14` (Cursor aus) | immer |
| 2 | `1F 2F 43` und `0C` | `clear_screen` (serieller begrenzter Modus, Bildschirm löschen) |
| 3 | `1F 26 20 1F 26 31 36 ...` | wenn `palette` gesetzt ist: die `.pal` als Farbeinheit |
| 4 | die `.inc`-Datei | wenn `include` gesetzt ist |
| 5 | `1F 2F 43` und `0C` | wenn `cls2` |
| 6 | Kopf und Fuß | wenn es einen Anbieternamen gibt |
| 7 | `1B 22 41` | wenn `parallel_mode` |
| 8 | die `.cept` der Seite | immer |
| 9 | `1F 2F 43`, noch einmal Kopf und Fuß, `1F 58 41 11 1A` | Seitenende |

Die letzten Bytes setzen den Cursor in Zeile 24, Spalte 1, schalten ihn ein und beenden die Seite.
In Schritt 4 wird dem Include `1F 41 41` vorangestellt, wenn es nicht selbst mit `US` beginnt, denn
eine Farbpalette-Einheit muss durch ein weiteres `US` abgeschlossen werden (die Regel "ignoriert bis
zum nächsten US" aus Kapitel 2).

Der Server sendet Farbpalette und Include nur, wenn sie sich seit der letzten Seite geändert haben:
Das Endgerät behält geladene Zeichen und Farben über Seiten hinweg. Das `decode()` des Editors
akzeptiert deshalb einen Anfangszustand des Endgeräts, sodass eine Seite über dem angezeigt werden
kann, was eine frühere Seite geladen hat.

Ein winziger Seitenbestand, zusammengesetzt von `assembleServerPage` (ohne Kopf und Fuß):

| Datei | Inhalt |
|---|---|
| `1a.meta` | `{"clear_screen": true, "include": "a", "palette": "a", "links": {"#": "1b"}}` |
| `a.pal` | `{"palette": ["#ff8800"], "start_color": 16}` |
| `a.inc` | `1F 23 20 28 20 40 47 41  1F 23 21 30 2C 47 78 20` (ein frei definiertes Zeichen, eine Zeile) |
| `1a.cept` | `1F 41 41 "Hi"` |

```
14                       Cursor aus
1F 2F 43  0C             serieller begrenzter Modus, Bildschirm löschen
1F 26 20                 Kopf der Farbeinheit
1F 26 31 36 74 64        Eintrag 16 := #ff8800 (obere 4 Bit je Komponente: F, 8, 0)
1F 23 20 28 20 40 47 41  Include: DRCS-Kopf
1F 23 21 30 2C 47 78 20  Include: Musterdaten
1F 41 41 48 69           Seite: APA und "Hi"
```

Der zusammengesetzte Datenstrom für die echte Seite `0a` besteht aus 142 Bytes Vorspann samt
Include (1 + 3 + 1 + die 137 Bytes von `a.inc`), gefolgt vom 331 Bytes langen Seitenkörper.
Probieren Sie es aus:

```
sh tools/fetch-corpus.sh
node tools/ceptdump.mjs --page .cache/corpus/bildschirmtext/data/0/a
```

## Wie der Editor das nutzt

- **Import**: `<page>.cept` und `.meta` lesen; Farbpalette und Include nach Bedarf nehmen; den
  zusammengesetzten Datenstrom decodieren, sodass der Viewer zeigt, was ein Endgerät zeigen würde.
- **Export**: aus einer bearbeiteten Seite dieselben Dateien zurückschreiben, mit den Verweisen als
  JSON.
- Der Datenstrom ist immer CEPT. Alles in diesem Kapitel ist Buchführung rund um ihn.
