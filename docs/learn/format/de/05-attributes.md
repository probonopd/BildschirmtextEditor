# 5. Attribute

[Zurück: Zeichensätze](04-character-sets.md) | [Weiter: Farben](06-colors.md)

Eine Zelle enthält ein Zeichen und einen Satz von **Attributen**: wie das Zeichen dargestellt
wird. Die Attribute des Bildschirmtexts:

| Attribut | Werte | Standard |
|---|---|---|
| Vordergrundfarbe | eine von 8 Farben der aktuellen Farbtafel | weiß |
| Hintergrundfarbe | eine von 8 Farben oder transparent | transparent |
| Größe | normal, doppelte Höhe, doppelte Breite, doppelte Größe | normal |
| Blinken | ruhig, normal, invertiert, reduzierte Intensität, schnell (3 Phasen), wandernd | ruhig |
| Verdecken | aus, an | aus |
| Unterstreichen | aus, an (Unterstrich oder "getrennte" Mosaike) | aus |
| Invertieren | aus, an (Vorder- und Hintergrund tauschen) | aus |
| Rahmen | aus, an (Video scheint durch) | aus |

(Zwei weitere, "markiert" und "geschützt", spielen nur bei Eingabefeldern eine Rolle und werden
nicht gezeichnet.)

Es gibt zwei Wege, sie zu setzen, und eine Seite wählt einen davon mit `ESC 22 40` (seriell) oder
`ESC 22 41` (parallel). Das ist der Teil des Formats, der die meisten verwirrt, deshalb gehen wir
langsam vor.

## Dieselben Bytes bedeuten Verschiedenes

Die C1-Bytes `80`-`9F` haben zwei Bedeutungen:

| Hex | Serieller Modus | Paralleler Modus |
|---|---|---|
| `80`-`87` | Textvordergrundfarbe (ABK ANR ANG ANY ANB ANM ANC ANW) | Vordergrundfarbe (BKF RDF GRF ...) |
| `88` `89` | FSH Blinken, STD ruhig | gleich |
| `8A` `8B` | EBX Rahmen Ende, SBX Rahmen Anfang | gleich |
| `8C`-`8F` | NSZ normal, DBH doppelte Höhe, DBW doppelte Breite, DBS doppelte Größe | gleich |
| `90`-`97` | Mosaikvordergrundfarbe (MBK MSR MSG ...), ruft den L-Satz auf | **Hintergrund**farbe (BKB RDB GRB ...) |
| `98` | CDY Verdecken | gleich |
| `99` `9A` | SPL Unterstreichen Ende, STL Unterstreichen Anfang | gleich |
| `9B` | CSI | gleich |
| `9C` | BBD schwarzer Hintergrund | NPO normale Polarität |
| `9D` | NBD Hintergrund = aktueller Vordergrund | IPO inverse Polarität |
| `9E` | HMS Mosaik halten | TRB transparenter Hintergrund |
| `9F` | RMS Mosaik lösen | STC Verdecken Ende |

Seriell und parallel verwenden dieselben Bytes für Farben, Blinken, Rahmen, Größe, Verdecken und
Unterstreichen. Sie unterscheiden sich darin, was die Farbbytes `90`-`97` bewirken, wie `9C`-`9F`
verwendet werden, und vor allem darin, **was das Steuerzeichen mit dem Bildschirm macht**.

## Serielle Attribute: Marken und Zellen

Im seriellen Modus ist ein Attributsteuerzeichen Teil des Zeilentextes, wie beim Teletext. Es tut
drei Dinge:

1. Es **belegt eine Zelle**: Der Cursor rückt um eins weiter, und die Zelle zeigt ein
   Leerzeichen.
2. Es setzt in dieser Zelle eine **Marke** für seine Attributklasse (Vordergrundfarbe, Größe,
   Blinken ...).
3. Der neue Wert gilt **ab dieser Zelle nach rechts**, bis zur nächsten Marke derselben Klasse in
   dieser Zeile oder bis zum Zeilenende.

Der Standard sagt, die freigewordene Position werde im Allgemeinen als Leerzeichen angezeigt. Das
sichtbare Ergebnis ist die Lücke, die man vom Teletext kennt. Der neue Wert gilt in der eigenen
Zelle des Steuerzeichens ("set-at"): Ein Hintergrundsteuerzeichen ändert den Hintergrund genau
der Zelle, die es belegt.

![Seriell und parallel: dieselben Bytes, unterschiedliche Ergebnisse](../../../images/format/de/serial-vs-parallel.png)

Links: seriell. Rechts: parallel. Die Bytes waren `81 "Rot" 84 "Blau" 0D 0A 83 "Gelb"`, rechts mit
vorangestelltem `ESC 22 41`. Im seriellen Modus belegte jedes der drei Steuerzeichen eine Zelle,
daher beginnt `Rot` in Spalte 2, und `Gelb` beginnt ebenfalls in Spalte 2 der Zeile 2.

### Ausbreitung

Steuerzeichen reichen so weit nach rechts, wie sie können. Hier wird seriell interessant:

![Ein serielles Attribut gilt bis zur nächsten Marke oder bis zum Zeilenende](../../../images/format/serial-propagation.png)

Beide Zeilen sind zuerst `ABCDEFGHIJKL`. Dann wird in der oberen Zeile ein rotes Steuerzeichen
über Spalte 3 und ein grünes über Spalte 6 geschrieben. Rot gilt von Spalte 3 bis Spalte 5; Grün
von Spalte 6 bis zum Ende. In der unteren Zeile ist die zweite Marke stattdessen ein weißes
Steuerzeichen (`87`): Weiß ist der Standard, beendet als Marke aber trotzdem das Rot.

```
1f 41 43 81    red at column 3          1f 42 43 81    red at column 3
1f 41 46 82    green at column 6        1f 42 46 87    white at column 6
```

Anmerkungen:

- Einen Buchstaben über eine Steuerzeichenzelle zu schreiben entfernt die Marke nicht. Das
  Attribut bleibt.
- Marken gelten pro Zeile. Eine neue Zeile beginnt mit den Standardwerten; serielle Attribute
  setzen sich nie in der nächsten Zeile fort.
- Jede Attributklasse hat ihre eigenen Marken. Eine Größenmarke beendet keine Farbe.
- Um ein Attribut zu beenden, schreibt man sein Gegenteil (`87` zurück zu Weiß, `89` für ruhig,
  `8C` für normale Größe, `99` Unterstreichen Ende). Das Gegenteil belegt ebenfalls eine Zelle.
- `CAN` entfernt die Marken rechts vom Cursor, sodass sich die Attribute einer Zeile löschen
  lassen.

### Hintergrund im seriellen Modus

Seriell gibt es kein Steuerzeichen "Hintergrundfarbe 3". Es gibt zwei: `9C` setzt den Hintergrund
auf den ersten Eintrag der aktuellen Farbtafel (Schwarz in Tafel 1; Kapitel 6), und `9D` setzt
den Hintergrund gleich der **aktuellen Vordergrundfarbe**. Für einen gelben Hintergrund mit
blauem Text schreibt man die gelbe Vordergrundfarbe, `9D` (der Hintergrund wird gelb) und dann
die blaue Vordergrundfarbe: `83 9D 84`, drei Zellen.

### Mosaike und die Lücke

In einem Mosaikbild sind die Lücken durch serielle Steuerzeichen ein Problem. **Mosaik halten**
(`9E`) ist die Abhilfe: Ab dann zeigt die Zelle eines seriellen Steuerzeichens das zuletzt
gezeichnete Mosaik statt eines Leerzeichens. `9F` löst es. Das gehaltene Mosaik wird am Zeilenende
vergessen.

## Parallele Attribute: ein Datensatz, der mit dem Cursor wandert

Im parallelen Modus belegen die Steuerzeichen **keine Zelle**. Das Endgerät führt neben dem Cursor
einen **aktuellen Attributdatensatz**. Ein Steuerzeichen ändert diesen Datensatz; es wird nichts
gezeichnet, und der Cursor bewegt sich nicht. Jedes danach geschriebene Zeichen kopiert den
ganzen Datensatz in seine Zelle.

Das sollte man wissen:

- Der Datensatz wandert mit dem Cursor, auch in die nächste Zeile. Im parallelen Modus ergibt
  `81 "A" 0D 0A "B"` ein rotes A und ein rotes B.
- **APA, APH und CS setzen den Datensatz zurück** auf die Standardwerte (weiß auf transparent,
  normale Größe, ruhig ...). APR und APD tun das nicht.
- Leerzeichen zählen als Zeichen, daher füllt eine parallele Hintergrundfarbe die Zellen, in die
  man Leerzeichen schreibt.
- Wenn man in den seriellen Modus und zurück wechselt, bleibt der parallele Datensatz erhalten,
  wird aber ignoriert, solange seriell gilt.
- Parallele Änderungen betreffen nur danach geschriebene Zeichen. Ältere Zellen bleiben
  unberührt.

Echte Seiten nutzen beides. Eine Seite, die der Anbieter sendet, ist im seriellen Modus, es sei
denn, ihre Metadaten verlangen den parallelen Modus (Kapitel 8). Die meisten Bilder in diesem
Leitfaden nutzen den parallelen Modus, weil er keine Lücken hat.

### Beides mischen

Ein im parallelen Modus geschriebenes Zeichen legt seinen eigenen vollständigen Datensatz in der
Zelle ab und eine Marke für jede Attributklasse. Ein später folgendes serielles Steuerzeichen
endet daher an einer solchen Zelle. Schreibt man `ABCDEF` im parallelen Modus und dann ein
serielles grünes Steuerzeichen bei Spalte 3, wird nur Spalte 3 grün: Die Spalten 4 bis 6 haben
eigene Marken. (Ein serielles Steuerzeichen reicht nur durch Zellen ohne Marke bis zum Zeilenende.)

## Zeilen- und Bildschirmattribute

Zwei Escape-Sequenzen setzen ein Attribut für eine ganze Zeile oder den ganzen Bildschirm auf
einmal:

| Bytes | Geltungsbereich |
|---|---|
| `ESC 23 21 Fe` | Die Zeile, in der der Cursor steht |
| `ESC 23 20 Fe` | Der ganze Bildschirm |

`Fe` ist die 7-Bit-Form des parallelen Codes: Man nimmt das C1-Byte und zieht `40` ab. Ein roter
Hintergrund (`91`) wird zu `51`, Blau (`94`) wird zu `54`, rote Vordergrundfarbe (`81`) wird zu
`41`.

| Bytes | Wirkung |
|---|---|
| `1B 23 20 54` | Ganzer Bildschirm: blauer Hintergrund |
| `1B 23 21 52` | Aktuelle Zeile: grüner Hintergrund |
| `1B 23 21 41` | Aktuelle Zeile: jede Zelle wird rote Vordergrundfarbe |

Hintergründe gehen in eine eigene Hintergrundebene, den Zeilen- oder Bildschirmhintergrund aus
Kapitel 1. Sie sind nur sichtbar, wo der **Zeichenhintergrund transparent** ist (der Standard).
Ein roter Zeichenhintergrund `91` in einer grünen Zeile bleibt rot, wie im Bild von Kapitel 1.
Andere Attribute (Vordergrund, Blinken, Unterstreichen, normale Größe, Invertieren, Verdecken ...)
überschreiben die Zellen.

Ein Zeilenattribut **entfernt außerdem die Marken** dieser Attributklasse in der Zeile. Ein
Bildschirmattribut überschreibt die Zellen, behält aber die Marken, sodass eine serielle Marke
weiterhin dort endet, wo sie stand. Profil 1 verlangt nur eine Bildschirmhintergrundfarbe; man
sollte sich nicht auf mehr verlassen.

Das Ebenenbild aus [Kapitel 1](01-overview.md) wurde mit `1B 23 20 54` (Bildschirm blau) und
`1B 23 21 52` (Zeile grün) erzeugt, dazu ein schwarzer Zeichenhintergrund `90` in Zeile 2.

## Größe

| Attribut | Zellen, die das Zeichen abdeckt |
|---|---|
| Normal | die Cursorzelle |
| Doppelte Höhe | die Cursorzelle und eine Zelle der nächsten Zeile |
| Doppelte Breite | die Cursorzelle und die nächste Zelle rechts |
| Doppelte Größe | beides zusammen (2 x 2 Zellen) |

![Doppelte Höhe: parallel wächst nach oben, seriell nach unten](../../../images/format/de/double-height.png)

Beide Bilder wurden in Zeile 3 geschrieben. **Im parallelen Modus wächst ein Zeichen doppelter
Höhe nach oben**: Der Text belegt die Zeilen 2 und 3, und die Zelle, in der es verankert ist
(sein "Ursprung"), ist die obere in Zeile 2. **Im seriellen Modus wächst es nach unten**: Zeilen
3 und 4, mit dem Ursprung in Zeile 3. Das serielle Bild ist um eine Spalte nach rechts
verschoben: Das Steuerzeichen belegte Spalte 1.

```
1b 22 41  1f 43 41 8d "Parallel"        rows 2-3, starting at column 1
          1f 43 41 8d "Seriell"         serial: rows 3-4, text from column 2
```

(Die zweite Zeile ist ein serieller Datenstrom: kein `ESC 22 41`, daher ist `8D` ein
Steuerzeichen und belegt eine Zelle.)

Weitere Regeln:

- Das große Zeichen wird mit den Attributen seiner Ursprungszelle gezeichnet.
- **Parallel** ist doppelte Höhe in der **obersten** Zeile unwirksam (das Zeichen hätte keine
  Zelle darüber). Der Decoder zeichnet es in normaler Größe. **Seriell** ist doppelte Höhe in der
  **untersten** Zeile unwirksam.
- Ein Zeichen doppelter Breite oder doppelter Größe bewegt den Cursor beim Schreiben um **zwei**
  Spalten weiter. In der letzten Spalte ist es unwirksam.
- Ein weiteres Größensteuerzeichen ersetzt das vorherige. Serielle Steuerzeichen in Profil 1
  sind nur `8C` (normal) und `8D` (doppelte Höhe). Doppelte Breite und doppelte Größe gibt es nur
  parallel.
- Die Zellen unter dem großen Zeichen sind nicht verfügbar. Was dort vorher stand, ist verdeckt.

## Blinken

| Bytes | Name | Verhalten |
|---|---|---|
| `88` | FSH | Blinken: Vordergrund die halbe Zeit sichtbar, etwa 1 Hz |
| `89` | STD | Ruhig, beendet jedes Blinken |
| `9B 30 41` | IVF | Invertiertes Blinken: an, wenn FSH aus ist |
| `9B 31 41` | RIF | Blinken mit reduzierter Intensität: Vordergrund wechselt mit der passenden Farbe der "anderen" Farbtafel |
| `9B 32 41` `9B 33 41` `9B 34 41` | FF1 FF2 FF3 | Schnelles Blinken (etwa 2 Hz), ein Drittel der Zeit sichtbar, Phasen 1, 2, 3 |
| `9B 35 41` `9B 36 41` | ICF DCF | Die Phase rückt mit jedem Zeichen vor (oder zurück): Das Blinken scheint am Text entlangzulaufen |

![Normales Blinken: Sichtphase links, Dunkelphase rechts](../../../images/format/de/flash.png)

Beide Bilder zeigen denselben Datenstrom: `ESC 22 41`, `88 "Blinkt" 0D 0A 89 "Ruhig"`. Links ist
das blinkende Wort in seiner sichtbaren Phase; rechts (0,75 Sekunden nach Beginn der Animation) ist
es das nicht. Das ruhige Wort ist immer da. Ein Renderer fragt die Phase mit einem Zeitstempel ab;
bei Zeit 0 ist alles "an".

Blinken mit reduzierter Intensität wechselt zum gleichen Eintrag der gepaarten Farbtafel:
Farbpalettenelement `n` wechselt mit Element `n` xor 8 (Rot und halbes Rot).

Im seriellen Modus **belegen** die `9B ... 41`-Steuerzeichen eine Zelle, genau wie `88`. Der
Standard ist bei den CSI-Formen nicht eindeutig, aber echte Decoder (und unserer) behandeln sie wie
die C1-Formen. Autoren setzen daher ein `APB` (`08`) dahinter, wenn sie keine Lücke wollen. Kapitel 9
behandelt das.

## Verdecken und Aufdecken

![Verdeckter Text: die Antwort wird nicht gezeichnet](../../../images/format/de/conceal.png)

![Dieselbe Seite, nachdem der Benutzer die Taste Aufdecken gedrückt hat](../../../images/format/de/conceal-revealed.png)

`98` (CDY) verdeckt Zeichen: Sie werden als Leerzeichen gezeichnet. Der Benutzer kann sie mit einer
Taste am Decoder aufdecken. Quizseiten nutzten das. Zum Beenden: parallel `9F` (STC) oder seriell
`9B 42`. Eine Seite, die `98` im parallelen Modus verwendet, verdeckt weiter, bis sie `9F`
schreibt, weil der Datensatz mit dem Cursor wandert.

In beiden Bildern lauten die Bytes `ESC 22 41`, `1F 41 41`, `"Quiz: 7 x 6 = "`, `98 "42" 9F`,
`0D 0A "Taste Aufdecken"`.

## Unterstreichen

![Unterstrichener Text und getrennte Mosaike](../../../images/format/de/lining.png)

`9A` (STL) startet das Unterstreichen und `99` (SPL) beendet es. Bei Text ist es ein
**Unterstrich** auf der letzten Punktzeile der Zelle. Bei **Mosaiken** (und Liniengrafikzeichen)
wählt es die **getrennte** Form: Jeder Block hat links und unten eine Lücke, sodass die Blöcke
wie einzelne Kacheln aussehen. Das Bild zeigt dieselben Mosaikbytes zuerst zusammenhängend und
dann unterstrichen (getrennt).

Der Standard sagt nicht, wie breit die Lücke ist. Wir verwenden einen Punkt.

## Invertieren

![Invertierter Text](../../../images/format/de/invert.png)

Parallel tauscht `9D` (IPO) Vorder- und Hintergrund; `9C` (NPO) kehrt zum Normalzustand zurück.
Bei der Standardeinstellung weiß auf transparent ergibt das Invertieren eine weiße Zelle mit
ausgeschnittenen Buchstaben, durch die die darunterliegende Ebene scheint (siehe die erste Zeile
des Bildes; die zweite Zeile ist gelb). Invertieren kehrt auch den Blinktakt um. Es gibt es nur im
parallelen Modus und als Zeilenattribut.

## Rahmen

`8B` (SBX) beginnt einen umrahmten Bereich und `8A` (EBX) beendet ihn. Eine umrahmte Zelle zeigt
den Bildschirm- oder Zeilenhintergrund nicht; wo ihr eigener Hintergrund transparent ist, lässt
sie das **Video** durch. So konnte eine Seite ein Fenster auf das Fernsehbild öffnen. Ohne
Videoquelle zeigt unser Renderer Schwarz.

## Ausprobieren

```
node tools/render-example.mjs --out /tmp/attr.png --scale 4 --rows 1-2 --cols 1-14 --grid \
  --hex '1f 41 41 81 "Rot" 82 "Gras" 0d 0a 83 "Gelb"' \
  --hex '1b 22 41 1f 41 41 81 "Rot" 82 "Gras" 0d 0a 83 "Gelb"'
```

`node tools/ceptdump.mjs file.cept` gibt serielle Steuerzeichen als `ANR`, `ANG`, ... aus und
parallele als `RDF`, `GRF`, ...; das Erklärungsfeld des Editors tut dasselbe für jede Zelle.
