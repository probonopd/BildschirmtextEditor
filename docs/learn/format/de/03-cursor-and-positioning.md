# 3. Cursor und Positionierung

[Zurück: Der Datenstrom](02-the-byte-stream.md) | [Weiter: Zeichensätze](04-character-sets.md)

Das Terminal hat einen Cursor, die **aktive Position**. Jedes Zeichen wird am Cursor gezeichnet,
und dann bewegt sich der Cursor weiter. Diese ganze Seite handelt davon, wo der Cursor steht und
wie er sich bewegt.

## Absolute Positionierung: APA

`US Zeile Spalte` ("Active Position Addressing", APA) setzt den Cursor an eine beliebige Stelle.
Beide Zahlen werden als `40` + Zahl gesendet, sind also druckbare Zeichen, und zählen ab 1:

| Bytes | Position |
|---|---|
| `1F 41 41` | Zeile 1, Spalte 1 (oben links) |
| `1F 58 41` | Zeile 24, Spalte 1 (`58` = `40` + 24) |
| `1F 41 68` | Zeile 1, Spalte 40 (`68` = `40` + 40) |
| `1F 4A 45` | Zeile 10, Spalte 5 |

Werte jenseits des Bildschirms werden auf die letzte Zeile oder Spalte begrenzt. Jede Seite beginnt
mit einem APA, und gut gebaute Seiten setzen zu Beginn jeder Textgruppe eines.

Ein APA setzt außerdem die parallelen Attribute zurück (Kapitel 5) und beendet den seriellen
Mosaikmodus (Kapitel 4).

## Relative Bewegung

| Hex | Name | Bewegt den Cursor |
|---|---|---|
| `08` | APB | eine Spalte nach links |
| `09` | APF | eine Spalte nach rechts |
| `0A` | APD | eine Zeile nach unten |
| `0B` | APU | eine Zeile nach oben |
| `0D` | APR | in Spalte 1 derselben Zeile |
| `1E` | APH | in Zeile 1, Spalte 1 ("Home") |

Ein von Hand geschriebener Buchstabe bewegt den Cursor wie APF, ein Leerzeichen ebenso. Jedes
serielle Attribut-Steuerzeichen belegt ebenfalls eine Zelle und bewegt den Cursor (Kapitel 5).

![A, B und C mit Zeilenvorschüben geschrieben, dann geht der Cursor zurück und schreibt x](../../../images/format/cursor-moves.png)

Das Bild entsteht aus `1F 41 41 "A" 0A "B" 0A "C" 0A 0A "E" 0B 0B 08 08 "x"`:

| Bytes | Cursor danach (Zeile, Spalte) |
|---|---|
| `1F 41 41` | 1, 1 |
| `"A"` | zeichnet bei 1, 1; Cursor 1, 2 |
| `0A` `"B"` | Cursor 2, 2; zeichnet B bei 2, 2; Cursor 2, 3 |
| `0A` `"C"` | Cursor 3, 3; zeichnet C; Cursor 3, 4 |
| `0A 0A` `"E"` | Cursor 5, 4; zeichnet E; Cursor 5, 5 |
| `0B 0B` | 3, 5 |
| `08 08` | 3, 3 |
| `"x"` | zeichnet x bei 3, 3 und ersetzt das C |

Beachten Sie, dass es keinen "Zeilenvorschub, der in Spalte 1 springt" gibt. APD ändert nur die
Zeile. Üblich ist, die nächste Zeile mit `0D 0A` (APR, dann APD) zu beginnen, denselben beiden
Bytes wie in einer Textdatei auf einem PC.

## Zeilenumbruch

Der Bildschirm hat für den Cursor keinen Rand. Der Cursor läuft über:

| Bewegung | Was am Rand geschieht |
|---|---|
| APF oder ein Zeichen in Spalte 40 | Spalte 1 der nächsten Zeile |
| APF oder ein Zeichen in Zeile 24, Spalte 40 | Zeile 1, Spalte 1 |
| APB in Spalte 1 | Spalte 40 der vorherigen Zeile |
| APB in Zeile 1, Spalte 1 | Zeile 24, Spalte 40 |
| APD in Zeile 24 | Zeile 1, gleiche Spalte |
| APU in Zeile 1 | Zeile 24, gleiche Spalte |

Probieren Sie es aus. 40 Zeichen füllen Zeile 1; das 41. landet in Zeile 2, Spalte 1:

```
1f 41 41 "0123456789012345678901234567890123456789" "next"
```

Zeile 24 gefolgt von APD springt nach oben:

```
1f 58 41 "bottom" 0a "x"
```

setzt `bottom` in Zeile 24 und `x` in Zeile 1, Spalte 7. Das ist eine klassische Überraschungsquelle:
Text, der unten aus dem Bildschirm herausläuft, überschreibt die Kopfzeile.

Eine Seite kann auch einen **Rollbereich** definieren (`CSI oben ; unten U`). Verlässt der Cursor
darin die letzte Zeile, rollt der Bereich, statt umzubrechen. Das übergehen wir hier; siehe
Abschnitt 3.7 der [CEPT-Referenz](../../../cept-reference.md).

Die **Format**-Unit kann den Zeilenumbruch abschalten (`US 2D ... 71`), aber der Standard sagt
nicht, was dann am Rand geschehen soll; dieser Decoder bricht weiterhin um.

Große Zeichen zählen doppelt: Ein Zeichen doppelter Breite bewegt den Cursor um zwei Spalten
(Kapitel 5).

## Löschen

**CS** (`0C`, "Clear Screen") füllt den ganzen Bildschirm mit Leerzeichen, setzt den Cursor in
Zeile 1, Spalte 1 und setzt die parallelen Attribute, Farbtafel 1 und jeden Rollbereich zurück. Es
berührt weder den Ganzseitenhintergrund noch die geladenen Zeichen oder die umdefinierten Farben.

**CAN** (`18`, "Cancel") löscht den Bildschirm vom Cursor bis zum Zeilenende. Der Cursor bewegt sich
nicht. CAN entfernt auch serielle Attributmarken rechts vom Cursor, sodass das am Cursor geltende
Attribut nun bis zum Zeilenende gilt. Seiten nutzen CAN, um eine Zeile aufzuräumen, die sie gleich
überschreiben:

```
1f 41 41 "ABCDEFGH"  1f 41 43 81  1f 41 46 82  1f 41 44 18
```

schreibt `ABCDEFGH`, dann ein rotes Steuerzeichen in Spalte 3 und ein grünes in Spalte 6,
positioniert dann in Spalte 4 und bricht ab. Danach sind die Zellen 4 bis 8 Leerzeichen, und der
ganze Rest der Zeile ist rot; das grüne Steuerzeichen ist weg.

## Wiederholen: RPT

`RPT` (`12`) gefolgt von einem Zählbyte wiederholt das vorherige Zeichen. Der Zähler sind die
unteren sechs Bits eines Bytes in `40`-`7F`, also bedeutet `41` eine zusätzliche Kopie und `7F`
63 Kopien:

| Bytes | Ergebnis |
|---|---|
| `"-" 12 41` | `--` (der Strich und noch einer) |
| `"-" 12 4F` | 16 Striche (`4F` = 15 zusätzliche Kopien) |
| `"-" 12 40` | null zusätzliche Kopien, nur der eine Strich |

Es wiederholt das ganze letzte Zeichen, auch ein Leerzeichen oder ein Mosaikzeichen; ein Buchstabe
mit Akzent (Kapitel 4) wird als zusammengesetztes Zeichen wiederholt. Andere Steuerzeichen als
Zeichen werden nicht mitgezählt: Ein serielles Farbsteuerzeichen zwischen dem Zeichen und dem RPT
ändert nichts an dem, was wiederholt wird.

RPT machte Seiten kurz. Fünfzehn Leerzeichen kosten drei Bytes (`20 12 4E`) statt fünfzehn.

(Kapitel 9 enthält einen Fall, in dem ein echter Decoder das Falsche wiederholt.)

## Ausprobieren

```
node tools/render-example.mjs --out /tmp/cursor.png --rows 1-5 --cols 1-12 --grid --scale 4 \
  --hex '1f 41 41 "A" 0a "B" 0a "C" 0a 0a "E" 0b 0b 08 08 "x"'
```

Mit `--grid` werden die Zellen sichtbar. Die Byteansicht des Editors zeigt den Cursor nach jedem
Token.
