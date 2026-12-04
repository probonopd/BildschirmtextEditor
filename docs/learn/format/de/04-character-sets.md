# 4. Zeichensätze

[Zurück: Cursor und Positionierung](03-cursor-and-positioning.md) | [Weiter: Attribute](05-attributes.md)

Ein Grafikbyte sagt "zeichne das Zeichen Nummer N", aber welches Zeichen das ist, hängt vom
gerade gültigen **Zeichensatz** ab. Seiten nutzen das, um Buchstaben, Akzente, Mosaikzeichen und
Linien aus denselben wenigen Bytes zu gewinnen.

## Die vier Sätze: G0 bis G3

Das Endgerät hat vier Speicherplätze, **G0 bis G3**, und jeder enthält eine Tabelle mit 96
Zeichenpositionen. Der Standardinhalt:

| Platz | Satz | Inhalt |
|---|---|---|
| G0 | Primärsatz | Buchstaben, Ziffern, Satzzeichen: fast ASCII (siehe unten) |
| G1 | Mosaik 2 | Blockmosaike (2 x 3 "Sextanten"), runde Mosaike, einige Extras |
| G2 | Ergänzungssatz | Akzentzeichen, Symbole, Brüche, `ß`, `Æ`, `ø` ... |
| G3 | Mosaik 3 | Linien, Pfeile, Kreise und weitere runde Mosaike |

Der Primärsatz weicht an wenigen "nationalen Positionen" von ASCII ab, die ein Land ersetzen darf:
`#`, `4/0` (`@`), `[ \ ] ^`, `` ` ``, `{ | }` und die Position `2/4`, die das allgemeine
Währungszeichen enthält und kein `$`. Der Standard legt dafür keine deutschen Werte fest; deutsche
Seiten schreiben Umlaute und `ß` stattdessen mit Zeichen aus G2 (siehe unten).

![Dasselbe Byte 61 aus G0, G1, G2 und G3](../../../images/format/same-byte-four-sets.png)

Das Bild zeigt das Byte `61` viermal: `a` aus G0, ein Blockmosaik aus G1, `Æ` aus G2 und ein
rundes Mosaik aus G3. Die Bytes lauten `"a" 20 0E "a" 0F 20 1B 6E "a" 0F 20 1B 6F "a" 0F`.

## Festlegung: einen Platz laden

`ESC` + ein Platzbyte + ein Satzbyte lädt einen Platz:

| Platzbyte | Platz | | Satzbyte | Satz |
|---|---|---|---|---|
| `28` | G0 | | `40` | Primärsatz |
| `29` | G1 | | `63` | Mosaik 2 |
| `2A` | G2 | | `62` | Ergänzungssatz |
| `2B` | G3 | | `64` | Mosaik 3 |

`1B 28 63` legt also den Mosaiksatz nach G0, und `1B 28 40` holt den Primärsatz zurück. Jeder
Satz kann in jeden Platz geladen werden (16 Kombinationen). Ein frei definierbarer Zeichensatz
(DRCS, Kapitel 7) wird mit einem zusätzlichen `20` festgelegt: `1B 28 20 40` lädt ihn nach G0.

Normalerweise legt man nichts fest: Die obigen Standardwerte passen für Text und Mosaike.

## Aufruf: einen Platz sichtbar machen

Ein Platz muss in einen von zwei Bereichen der Codetabelle **aufgerufen** werden, bevor seine
Zeichen erscheinen:

- **GL**, der linke Bereich (Bytes `20`-`7F`), enthält standardmäßig G0.
- **GR**, der rechte Bereich (Bytes `A0`-`FF`), enthält standardmäßig G2.

Umschaltungen ändern, was darin steht:

| Bytes | Name | Wirkung |
|---|---|---|
| `0F` | SI / LS0 | G0 nach GL |
| `0E` | SO / LS1 | G1 nach GL |
| `1B 6E` | LS2 | G2 nach GL |
| `1B 6F` | LS3 | G3 nach GL |
| `1B 7E` | LS1R | G1 nach GR |
| `1B 7D` | LS2R | G2 nach GR |
| `1B 7C` | LS3R | G3 nach GR |
| `19` | SS2 | Nur das nächste Zeichen kommt aus G2 |
| `1D` | SS3 | Nur das nächste Zeichen kommt aus G3 |

Die `LSn`-Umschaltungen **rasten ein**: Sie gelten, bis eine andere Umschaltung folgt. Die
**Einzelumschaltungen** SS2 und SS3 wirken nur auf ein Zeichen; sie sind praktisch für einen
einzelnen Akzentbuchstaben in einer Textzeile. G0 lässt sich nicht nach GR legen: GR kann nur G1,
G2 oder G3 enthalten.

Beispiele, mit dem Decoder geprüft:

| Bytes | Ergebnis |
|---|---|
| `0E "abc" 0F "d"` | Drei Mosaike, dann ein normales `d` |
| `1B 6F "ab" 0F` | Zwei runde G3-Mosaike; `0F` zurück nach G0 |
| `1D 61 61` | Ein G3-Mosaik, dann ein normales `a` |
| `19 53 63` | Ein G2-Zeichen (`©`), dann ein normales `c` |
| `1B 7E A1` | G1 nach GR, dann zeigt `A1` das Mosaik `21` |

### Warum zwei Wege?

In einer 7-Bit-Umgebung (eine Modemleitung, die das 8. Bit nicht übertragen konnte) gibt es nur
GL, und jedes Zeichen aus G2 braucht SS2 oder eine einrastende Umschaltung. In der 8-Bit-Umgebung,
die Btx nutzte, liegt G2 standardmäßig in GR, sodass Akzentbuchstaben einzelne Bytes in `A0`-`FF`
sind. Unser Tokenizer akzeptiert beides.

## Akzente: zusammengesetzte Diakritika

Die meisten Akzente sind nicht als fertige Buchstaben gespeichert. G2 enthält an den Positionen
`41`-`4F` **nicht vorrückende Zeichen**, und ein solches Zeichen verbindet sich mit dem
**nächsten** Zeichen zu einer Zelle. Es gibt nur zwei Dinge zu merken:

1. Zuerst wird das Akzentzeichen gesendet, dann der Buchstabe.
2. Das Akzentzeichen bewegt den Cursor nicht; der Buchstabe tut es.

| Akzent | G2-Position | Akzent | G2-Position |
|---|---|---|---|
| Gravis | `41` | Trema (Umlaut) | `48` |
| Akut | `42` | Ring | `4A` |
| Zirkumflex | `43` | Cedille | `4B` |
| Tilde | `44` | Doppelakut | `4D` |
| Makron | `45` | Ogonek | `4E` |
| Breve | `46` | Hatschek | `4F` |
| Punkt darüber | `47` | | |

In der 8-Bit-Form ist das Akzentzeichen ein GR-Byte, nämlich `80` + die G2-Position: Der Umlaut
ist `48` + `80` = `C8`. In der 7-Bit-Form lautet er `19 48` (SS2, dann die G2-Position).

| Text | 8 Bit | 7 Bit |
|---|---|---|
| ä | `C8 61` | `19 48 61` |
| ö | `C8 6F` | `19 48 6F` |
| ü | `C8 75` | `19 48 75` |
| Ä Ö Ü | `C8 41` `C8 4F` `C8 55` | `19 48 41` ... |
| é | `C2 65` | `19 42 65` |
| ß | `FB` | `19 7B` |
| ç | `CB 63` | `19 4B 63` |

`ß` ist keine Kombination: Es ist das einzelne G2-Zeichen an der Position `7B`.

![Akzentbuchstaben aus Akzentzeichen und Grundbuchstabe](../../../images/format/diacritics.png)

Ein Akzentzeichen vor einem Leerzeichen ergibt den freistehenden Akzent. Ein Akzentzeichen vor
einem Zeichen, das nicht aus dem Primärsatz stammt (etwa ein Mosaik), wird verworfen, und das
Zeichen erscheint allein. Der Standard verlangt mindestens den Grundbuchstaben, wenn eine
Kombination nicht verfügbar ist.

## Blockmosaike: das Bitmuster der Sextanten

G1 enthält die **Blockmosaike**: Jedes Zeichen ist eine Zelle, die in zwei Spalten und drei Zeilen
geteilt ist, also sechs kleine Blöcke ("Sextanten"), jeder an oder aus. 2^6 = 64 Kombinationen.
Jeder Sextant ist ein Bit des Bytes:

```
     bit    byte value
   +----+----+  +------+------+
   | b1 | b2 |  | 0x01 | 0x02 |
   +----+----+  +------+------+
   | b3 | b4 |  | 0x04 | 0x08 |
   +----+----+  +------+------+
   | b5 | b7 |  | 0x10 | 0x40 |
   +----+----+  +------+------+
```

Man beginnt bei `20` (dem leeren Mosaik) und addiert die Werte der Sextanten, die leuchten
sollen. Bit 6 (`0x20`) ist in einem Mosaikcode immer gesetzt. Der Sextant unten rechts nutzt
Bit 7 (`0x40`); dadurch liegen seine Muster in den Spalten 6 und 7 der Tabelle statt in 2 und 3:

| Bytes | Leuchtende Sextanten |
|---|---|
| `21` | oben links |
| `22` | oben rechts |
| `24` | Mitte links |
| `28` | Mitte rechts |
| `30` | unten links |
| `60` | unten rechts |

![Die sechs Einzelsextanten-Mosaike 21 22 24 28 30 60](../../../images/format/mosaic-bits.png)

Das Bild zeigt `0E 21 20 22 20 24 20 28 20 30 20 60`: die sechs Zeichen aus der Tabelle, jeweils
mit einem Leerzeichen dazwischen. Kombinationen addieren sich einfach: `23` sind beide oberen
Sextanten (ein Balken oben), `35` = `20` + `01` + `04` + `10` ist die ganze linke Spalte, `6A` =
`20` + `02` + `08` + `40` ist die ganze rechte Spalte.

Alle 64 Muster in Codereihenfolge: `20`-`3F` (die ersten 32, unten rechts aus), `60`-`7E` (31
Muster, unten rechts an) und der volle Block `5F`. Das letzte Muster, alle sechs an, wäre `7F`,
aber `7F` ist DEL, deshalb liegt der volle Block bei `5F`:

![Alle 64 Blockmosaike, 8 pro Reihe](../../../images/format/mosaic-chart.png)

Das Bild zeigt 8 Muster pro Reihe, jeweils gefolgt von einer leeren Zelle. Lesereihenfolge: Reihe
1 ist `20`-`27`, Reihe 2 `28`-`2F`, Reihe 3 `30`-`37`, Reihe 4 `38`-`3F`, Reihe 5 `60`-`67`, Reihe
6 `68`-`6F`, Reihe 7 `70`-`77`, Reihe 8 `78`-`7E` und der volle Block `5F`.

Ein Mosaik ist nur ein Zeichen in einer Zelle: Seine Farbe ist die Vordergrundfarbe der Zelle,
und der Zellhintergrund scheint durch die ausgeschalteten Sextanten.

## Der L-Satz: Mosaike ohne Festlegung

Serielle Mosaike haben eine Abkürzung. Die seriellen Farben `90`-`97` ("Mosaik schwarz" bis
"Mosaik weiß") setzen die Vordergrundfarbe und **rufen außerdem den L-Satz auf**. In ihm sind die
Spalten 2, 3, 6, 7 dieselben 63 Blockmosaike, und die Spalten 4 und 5 sind die Großbuchstaben von
G0. So hat man Großbuchstaben und Blockgrafik zusammen, ohne ein G-Register anzufassen:

```
1f 41 41 92 "A" 61 35 7f 87 "A" 61
```

Die erste Zelle ist das Steuerzeichen selbst (ein Leerzeichen; der Vordergrund ist ab dort
grün). `A` bleibt ein Buchstabe, `61` und `35` sind Mosaike, `7F` ist ein voller Block (wie bei
aufgerufenem G1), `87` ("Alpha weiß") verlässt den L-Satz wieder, und danach sind `A` und `61`
ein gewöhnlicher Buchstabe und ein gewöhnliches `a`.

Der L-Satz endet am Zeilenende, mit einer seriellen Vordergrundfarbe `80`-`87`, wenn der parallele
Modus aufgerufen wird und wenn irgendein G-Satz nach GL gelegt wird (SI, SO, LS2, LS3).
Kleinbuchstaben gibt es darin nicht, da die Spalten 6 und 7 Mosaike sind.

## Runde Mosaike

Die Blockmosaike sind Rechtecke. Der Standard kennt außerdem **runde Mosaike**: Dreiecke und
Diagonalschnitte, mit denen sich schräge Linien und gerundete Formen zeichnen lassen.

![Runde Mosaike: G1 Spalten 4 und 5 (Reihen 1 und 2), G3 Spalten 4 bis 7 (Reihen 4 bis 7)](../../../images/format/smooth-mosaics.png)

- **G1 `40`-`5F`** (Reihen 1 und 2 des Bildes). 28 runde Mosaikformen, ein dünner senkrechter
  Balken links (`4E`) und einer rechts (`5E`), ein Punktmuster (`4F`) und `5F`, der volle Block.
- **G3** (Reihen 4 bis 7 des Bildes; es ist das Standard-G3, aufgerufen mit `1B 6F`):
  - `40`-`5E`: Linien, Pfeile, ein kleiner und ein großer gefüllter Kreis (`4D`, `4E`) und ein
    Ring (`4F`).
  - `60`-`7D`: 28 runde Mosaike, die die **Komplemente** der G1-Mosaike sind: Vorder- und
    Hintergrund vertauscht. Damit braucht eine diagonale Kante zwischen zwei Farben keinen Wechsel
    des Zellhintergrunds.

Alle übrigen G3-Positionen sind reserviert. Der Standard gibt für diese Zeichen Zeichnungen, aber
keine Punktmuster vor, daher zeichnet jeder Decoder eigene; die Formen im Bild stammen aus der
Schrift XCept (siehe [fonts.md](../../fonts.md)).

## DEL

`7F` (DEL) ist ein Steuerzeichen, kein Grafikzeichen, belegt aber eine Zelle und bewegt den Cursor
wie ein Leerzeichen. RPT kann es wiederholen.

- Im Primärsatz zeigt es ein "Lösch"-Kästchen, ein gefülltes Rechteck, etwas kleiner als die
  Zelle.
- Im Mosaikmodus lässt der Standard es die Zelle mit der Vordergrundfarbe auslöschen: ein voller
  Block. Unser Decoder tut das sowohl im L-Satz als auch bei aufgerufenem G1 (zum Beispiel durch
  `0E`).

Deshalb ist `7F` kein Mosaikmuster: Die Zelle mit allen sechs leuchtenden Sextanten ist `5F`.

## Ausprobieren

```
node tools/render-example.mjs --out /tmp/sets.png --scale 4 --rows 1-1 --cols 1-12 --grid \
  --hex '1f 41 41 "a" 20 0e "a" 0f 20 1b 6e "a" 0f 20 1b 6f "a" 0f'
```

`node tools/ceptdump.mjs` zeigt `DESIG`, `LS2`, `SO` und so weiter als einzelne Zeilen; suchen Sie
danach. Kapitel 5 fügt den Zeichen Attribute hinzu.
