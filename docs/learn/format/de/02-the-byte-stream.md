# 2. Der Datenstrom

[Zurück: Überblick](01-overview.md) | [Weiter: Cursor und Positionierung](03-cursor-and-positioning.md)

Eine Seite ist eine Liste von Bytes. Dieses Kapitel erklärt, wie der Decoder diese Liste in
Anweisungen zerlegt. Es geht nur um die Gestalt: welche Bytes zusammengehören. Was eine Anweisung
bewirkt, kommt in den nächsten Kapiteln.

## Die 8-Bit-Codetabelle

Btx verwendet einen 8-Bit-Code. Die 256 Bytewerte sind in vier Bereiche aufgeteilt:

| Bytes | Name | Inhalt |
|---|---|---|
| `00`-`1F` | **C0** | Steuerfunktionen: Cursorbewegung, Bildschirm löschen, Umschaltungen, `ESC`, `US` |
| `20`-`7F` | **GL** (graphics left) | `20` Leerzeichen, 94 grafische Zeichen, `7F` DEL |
| `80`-`9F` | **C1** | Steuerfunktionen für Attribute: Farben, Größe, Blinken, `CSI` |
| `A0`-`FF` | **GR** (graphics right) | 94 weitere grafische Zeichen (`A1`-`FE`) |

Der Standard schreibt ein Byte als Spalte/Zeile: Das obere Halbbyte ist die Spalte, das untere die
Zeile. So ist `4/1` gleich `0x41`, der Buchstabe A, und `1/15` gleich `0x1F`. Diese Schreibweise
begegnet Ihnen im Standard; diese Anleitung verwendet Hex.

Welche Zeichen in GL und GR erscheinen, hängt vom aktuell aufgerufenen Zeichensatz ab. Standardmäßig
zeigt GL den "primären" Satz (fast ASCII) und GR den "ergänzenden" Satz mit Umlauten und Akzenten.
Kapitel 4 erklärt, wie man das ändert.

## C0-Steuerzeichen

Die C0-Steuerzeichen, die Btx-Seiten verwenden:

| Hex | Name | Bedeutung |
|---|---|---|
| `08` `09` `0A` `0B` | APB APF APD APU | Cursor nach links, rechts, unten, oben bewegen |
| `0D` | APR | Cursor in Spalte 1 derselben Zeile |
| `1E` | APH | Cursor in Zeile 1, Spalte 1 |
| `0C` | CS | Bildschirm löschen |
| `18` | CAN | Vom Cursor bis zum Zeilenende löschen |
| `12` | RPT | Vorheriges Zeichen wiederholen; ein Parameterbyte folgt |
| `0E` `0F` | SO SI | Linke Tabelle auf G1 oder zurück auf G0 schalten |
| `19` `1D` | SS2 SS3 | Nur das nächste Zeichen kommt aus G2 oder G3 |
| `11` `14` | CON COF | Cursor ein, aus |
| `1B` | ESC | Beginn einer Escape-Sequenz |
| `1F` | US | Unit Separator; beginnt die Cursoradressierung und alle "Units" |

Alle anderen C0-Codes bewirken auf dem Bildschirm nichts oder sind Protokollcodes des Btx-Netzes
(zum Beispiel ist `13` die Taste `*`, `1C` die Taste `#` und `1A` beendet eine Seite).

## C1-Steuerzeichen und die 7-Bit-Formen

Der C1-Bereich `80`-`9F` enthält die Attribut-Steuerzeichen: `81` bedeutet in einem Modus "Rot"
und im anderen "Vordergrund Rot" (Kapitel 5), `8D` ist "doppelte Höhe", `9B` ist `CSI`, der Beginn
einer längeren Steuersequenz.

Telefonleitungen und manche Endgeräte konnten das 8. Bit nicht übertragen, daher lässt sich jedes
C1-Steuerzeichen auch in 7 Bit schreiben: **`ESC` gefolgt von einem Byte in `40`-`5F`**. Die Regel
ist einfach: Man addiert `40` zum zweiten Byte und erhält den 8-Bit-Code.

| 8 Bit | 7 Bit | Bedeutung |
|---|---|---|
| `81` | `1B 41` | Rot |
| `8D` | `1B 4D` | Doppelte Höhe |
| `9B` | `1B 5B` | CSI |

Beide Formen bedeuten genau dasselbe. Unser Tokenizer wandelt die 7-Bit-Formen in die
8-Bit-Token um und merkt sich, welche Form er gesehen hat, damit ein Editor den Strom unverändert
zurückschreiben kann.

```
$ node tools/ceptdump.mjs sevenbit.cept        # bytes: 1f 41 41 1b 41 "Hi"
    0  1f 41 41    APA    US row col sets the cursor, both 1-based.
    3  1b 41        ANR    Text foreground red.
    5  text "Hi"
```

(`ceptdump` gibt je Anweisung eine Zeile aus: Offset, Bytes, Mnemonik, Erklärung. Die Listings in
diesem Kapitel haben gekürzte Spalten.)

## Escape-Sequenzen

Eine Sequenz, die mit `ESC` beginnt, hat diese Gestalt: `ESC`, dann beliebig viele
"Zwischenbytes" in `20`-`2F`, dann ein "Endbyte" in `30`-`7E`. Die in Btx-Seiten vorkommenden:

| Bytes | Mnemonik | Bedeutung |
|---|---|---|
| `1B 22 40` | | Die folgenden C1-Steuerzeichen sind **serielle** Attribute |
| `1B 22 41` | | Die folgenden C1-Steuerzeichen sind **parallele** Attribute |
| `1B 28 40` | | Den primären Satz als G0 festlegen (`28` = G0, `29` = G1, `2A` = G2, `2B` = G3) |
| `1B 29 63` | | Mosaiksatz 2 als G1 festlegen |
| `1B 28 20 40` | | Frei definierbare Zeichen (DRCS) als G0 festlegen |
| `1B 6E` / `1B 6F` | LS2 / LS3 | G2 / G3 in die linke Tabelle sperren |
| `1B 7E` `1B 7D` `1B 7C` | LS1R LS2R LS3R | G1, G2, G3 in die rechte Tabelle sperren |
| `1B 23 21` + Attribut | | Ein Attribut auf die **ganze Zeile** anwenden |
| `1B 23 20` + Attribut | | Ein Attribut auf den **ganzen Bildschirm** anwenden |

`1B 22 41 ...` ist kein `ESC Fe`-C1-Code, auch wenn es so aussieht: Das Zwischenbyte `22` ändert
die Bedeutung. Der Tokenizer prüft zuerst auf Zwischenbytes.

Mit dem Decoder bestätigt:

```
 1b 22 41        PARALLEL ESC 22 41: attributes become parallel.
 1b 28 40        DESIG  Loads a G register with Primary set (G0).
 1b 29 63        DESIG  Loads a G register with Mosaic set 2 (G1).
 1b 6e           LS2    Invokes G2 into GL (ESC 6E).
 1b 7e           LS1R   Invokes G1 into GR (ESC 7E).
 1b 23 21 54     FULLROW ESC 23 21 Fe applies an attribute to the whole current row.
```

Ein `ESC`, auf das ein Byte folgt, das keine Sequenz beenden kann, wird verworfen, und das
störende Byte wird normal gelesen; echte Decoder verhalten sich genauso.

## Steuersequenzen (CSI)

`CSI` (`9B`, oder `1B 5B` in 7 Bit) leitet ein längeres Steuerzeichen ein. Seine Gestalt: Ziffern
und `;` als Parameter (`30`-`3F`), optionale Zwischenbytes, ein Endbyte in `40`-`7E`.

| Bytes | Bedeutung |
|---|---|
| `9B 30 40` ... `9B 33 40` | Farbtafel 1 bis 4 wählen (CT1-CT4) |
| `9B 32 41` | Schnelles Blinken, Phase 1 |
| `9B 31 50` | Diese Zeile schützen |
| `9B 32 3B 32 30 55` | Einen Rollbereich von Zeile 2 bis Zeile 20 anlegen (Parameter sind Dezimalziffern, durch `;` getrennt) |

Der Parameter `1` ist das Byte `31` (die ASCII-Ziffer), nicht das Byte `01`.

```
 9b 31 40      CT2    Selects color table 2 (CSI 1 40).
 1b 5b 32 41   FF1    CSI 2 41: fast flash, phase 1.
 9b 32 41      FF1    CSI 2 41: fast flash, phase 1.
```

7-Bit- und 8-Bit-Form sind wieder gleichwertig (zweite und dritte Zeile).

## US: Units

`US` (`1F`) ist der Unit Separator. In ASCII trennt er Datenfelder; hier beginnt er jede "Unit",
die größeren Datenblöcke des Formats. Das Byte nach `US` entscheidet, welche Unit folgt:

| Bytes | Unit |
|---|---|
| `1F 40-7F` | **APA**: Cursor positionieren (Zeile, Spalte). Der Text geht weiter |
| `1F 23` | Frei definierbare Zeichen (DRCS) definieren, Kapitel 7 |
| `1F 26` | Farben definieren, Kapitel 6 |
| `1F 2D` | Format definieren (Bildschirmgröße, Zeilenumbruch) |
| `1F 2E` | Zeitsteuerung |
| `1F 2F` | Rücksetzen oder Dienstunterbrechung |
| `1F 3F` | Transparente Daten |

Eine Unit endet beim nächsten `US`. Dieser Satz ist die ganze Rahmenregel des Formats, und er hat
eine Folge, die Leute überrascht.

### Die Regel "ignoriert bis zum nächsten US"

Nach einer Unit, die kein Text ist (DRCS, Farben, Format, Rücksetzen ...), befindet sich der
Decoder nicht mehr im Textzustand. Welche Bytes auch immer folgen, bis zum nächsten `US` sind sie
kein Text. Ein Decoder, der solche herumliegenden Bytes sieht, ignoriert sie; er gibt sie nicht aus.
Text setzt erst mit `US Zeile Spalte` (APA) oder nach der Rücksetz-Unit `US 2F ...` wieder ein.

```
1f 41 41 "A"  1f 2d 41 "ABC"  1f 41 42 "B"
```

Auf die Format-Unit `1F 2D 41` folgt `ABC`, das übersprungen wird, und dann setzt `1F 41 42` den
Cursor in Zeile 1, Spalte 2, und `B` wird ausgegeben. Der Tokenizer meldet es so:

```
    0  1f 41 41     APA    US row col sets the cursor, both 1-based.
    3  text "A"
    4  1f 2d 41     FORMAT US 2D sets the screen format and wraparound.
    7  41 42 43            A stray byte directly after a unit header, skipped.
   10  1f 41 42     APA    US row col sets the cursor, both 1-based.
   13  text "B"
```

Der Bildschirm zeigt dann `AB`. Das bedeutet auch, dass ein Editor nach jeder Nicht-Text-Unit ein
APA setzen muss, sonst würde alles Folgende stillschweigend verschwinden. Ein echter Server tut
genau das: Die `.inc`-Datei einer Seite endet mit einer DRCS-Unit, und der Seitenkörper beginnt
mit `1F 41 41` (Kapitel 8).

## Wie der Tokenizer einen Strom zerlegt

Unser Tokenizer ([core/tokenizer.js](../../../../core/tokenizer.js)) liest die Bytes von links nach
rechts und erzeugt Token. Jedes Byte gehört zu genau einem Token, die Tokenliste ergibt also immer
wieder die Eingabe. Dadurch kann der Editor Bytes und Zellen verknüpfen.

| Token | Besteht aus |
|---|---|
| `char` | Einem grafischen Byte (GL oder GR) |
| `c0` | Einem C0-Byte |
| `c1` | Einem C1-Byte oder `ESC` + `40`-`5F` |
| `csi` | `CSI` Parameter Zwischenbytes Endbyte |
| `designate` | `ESC 28`-`2B` ... Endbyte |
| `shift` | `ESC 6E 6F 7C 7D 7E` |
| `c1select` | `ESC 22 40` oder `ESC 22 41` |
| `fullattr` | `ESC 23 20` oder `ESC 23 21` plus ein Attributbyte |
| `repeat` | `RPT` und sein Parameterbyte |
| `apa` | `US` Zeile Spalte |
| `reset`, `format`, `unit` | `US 2F`, `US 2D`, `US 23`, `US 26` ... |
| `ignored` | Bytes, die der Decoder verwirft: abgeschnittene oder fehlerhafte Sequenzen und herumliegende Bytes nach einer Unit |

Gehen wir ein Beispiel durch, das die meisten Arten verwendet (`Gr` + u-Umlaut + scharfes s + `e`,
dann ein wiederholter Bindestrich):

```
1f 41 41  83 "Gr" c8 75 fb 65  0d 0a  87 12 45 "-"
```

```
    0  1f 41 41     APA    US row col sets the cursor, both 1-based.
    3  83           ANY    Text foreground yellow.
    4  text "Gr"
    6  c8                  A printable character from the invoked character set.
    7  text "u"
    8  fb                  A printable character from the invoked character set.
    9  text "e"
   10  0d           APR    Moves the cursor to column 1 of the same row.
   11  0a           APD    Moves the cursor one row down, same column.
   12  87           ANW    Text foreground white.
   13  12 45        RPT    Repeats the previous character 0-63 times.
   15  text "-"
```

Zwei Einzelheiten:

- `C8` ist ein grafisches Byte in GR: der G2-Trema-Akzent. Er belegt nicht von sich aus eine Zelle.
  Er verbindet sich mit dem folgenden `75` (`u`) zu einer Zelle, einem u-Umlaut (Kapitel 4). `FB`
  ist das scharfe s aus G2. `ceptdump` zeigt Bytes der rechten Hälfte als "a printable character
  from the invoked set" und gibt den folgenden Buchstaben als eigenen Textlauf aus, aber es ist ein
  einziges Zeichen.
- `RPT` hat ein Parameterbyte aus `40`-`7F`; seine unteren sechs Bits sind die Zahl der zusätzlichen
  Kopien, also bedeutet `12 45` fünf weitere. Es wiederholt das zuletzt gezeichnete Zeichen, hier
  das `e` von `Gre`, nicht den darauffolgenden `-`. Das Farbsteuerzeichen `87` belegte eine Zelle,
  ist aber kein Zeichen und zählt daher nicht. Der Decoder zeichnet `Gru#e` (das `#` steht für das
  scharfe s) in Zeile 1 und `eeeee-` in Zeile 2, beginnend nach der Zelle des Farbsteuerzeichens:

```
 Gru#e
 eeeee-
```

Die letzten beiden Zeilen sind die Ausgabe von `node tools/ceptdump.mjs --text` für diesen Strom
(Zeichen außerhalb von ASCII gibt es als `#` aus).

## Wie es weitergeht

Der Tokenizer weiß nichts von Bedeutung. Das Terminal, das die nächsten Kapitel beschreiben, nimmt
jeweils ein Token und verändert den Bildschirm.
