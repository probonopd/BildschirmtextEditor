# 7. Frei definierbare Zeichen

[Zurück: Farben](06-colors.md) | [Weiter: Seiten und der Server](08-pages-and-the-server.md)

Die vier Zeichensätze sind fest. Braucht eine Seite ein Firmenlogo, eine gotische Schrift, ein
Kartensymbol oder ein kleines Bild, **lädt sie eigene Zeichen** ins Endgerät und schreibt sie dann
wie Text. Der Standard nennt das DRCS, "dynamically redefinable character set". Btx-Seiten
nutzten es für Logos, Schriften und fotoähnliche Bilder aus vielen kleinen farbigen Kacheln.

Ein DRCS ist ein Satz von bis zu 94 Zeichen mit den Codes `21`-`7E`. Die Benutzung geschieht in
drei Schritten:

1. Eine **Kopf**-Einheit beschreibt die Zeichen: Größe und Anzahl der Farben.
2. Eine oder mehrere **Muster**-Einheiten senden die Punkte.
3. Eine Escape-Sequenz **bestimmt** den DRCS nach G0, G1, G2 oder G3, und die Seite schreibt die
   Codes.

![Ein geladener Smiley in einer Textzeile](../../../images/format/de/drcs-smiley.png)

Die siebte Zelle dieser Zeile ist ein frei definiertes Zeichen (Code `21`); alles andere ist
normaler Text. Die Seite steht weiter unten. Das Zeichen vergrößert:

![Der Smiley, 12 x 10 Punkte](../../../images/format/drcs-smiley-big.png)

## Schritt 1: der Kopf

```
1F 23 20 28 20 40 47 41
```

| Bytes | Feld | Bedeutung |
|---|---|---|
| `1F 23` | | DRCS-Einheit |
| `20` | | Das ist ein Kopf (bei einer Muster-Einheit steht hier der erste Zeichencode) |
| `28` | ICS | "Identification of the character set": erstes Repertoire, den vorhandenen Satz zuerst **löschen** |
| `20 40` | ICS | Der Satz ist nicht bei der ISO registriert; sein privater Name ist `40` |
| `47` | SDC | Punktmatrix: `4/7` = 12 x 10 Punkte |
| `41` | SDC | 1 Bit pro Punkt (`41` = 1, `42` = 2, `43` = 3, `44` = 4 Bit) |

Das erste ICS-Byte ist `20` plus ein Merkmal: `20` / `21` behalten den alten Satz (erstes /
zweites Repertoire), `28` / `29` löschen ihn zuerst. Der private Name (`40`-`7E`) kennzeichnet den
Satz, wenn man ihn bestimmt. Die übrigen Bytes des Kopfes, "SCM" (Codierungsverfahren) und "SSA",
sind optional: Voreinstellung ist die **direkte Codierung**, die einzige, die Profil 1 braucht.
Unser Decoder implementiert nur die direkte Codierung.

Die Matrixgrößen `4/p` der Kurzschreibweise:

| p | Größe | p | Größe | p | Größe | p | Größe |
|---|---|---|---|---|---|---|---|
| `40` | 16 x 24 | `44` | 12 x 24 | `48` | 8 x 12 | `4C` | 6 x 5 |
| `41` | 16 x 20 | `45` | 12 x 20 | `49` | 8 x 10 | `4D` | 4 x 10 |
| `42` | 16 x 12 | `46` | 12 x 12 | `4A` | 6 x 12 | `4E` | 4 x 5 |
| `43` | 16 x 10 | `47` | **12 x 10** | `4B` | 6 x 10 | `4F` | 6 x 6 |

Profil 1 verlangt von Endgeräten 12 x 10, 12 x 12, 6 x 10, 6 x 12, 6 x 5 und 6 x 6 mit 1, 2 oder
4 Bit pro Punkt. Eine Matrix, die nicht der Zellgröße entspricht, wird auf die Zelle gedehnt. Der
Kopf gilt für alle folgenden Muster-Einheiten bis zum nächsten Kopf.

## Schritt 2: Musterdaten

```
1F 23 21 30 2C 47 78 48 44 52 52 21 54 4A 53 72 48 44 47 78 20
```

Wieder `1F 23`, dann **`21`: der Code des ersten Zeichens**, das diese Einheit definiert. Danach
kommen die Punkte.

Die Punkte eines Zeichens werden **sechs auf einmal** gesendet, Zeile für Zeile ab der linken
oberen Ecke. Jedes Byte von `40` bis `7F` trägt in seinen unteren sechs Bits sechs Punkte; das
höchstwertige davon ist der linkeste Punkt, und 1 ist ein leuchtender Punkt. Eine Zeile von 12
Punkten Breite braucht zwei Bytes. Eine Zeile muss nicht an einer Bytegrenze beginnen: Bei einem
Zeichen von 4 Punkten Breite beginnt die zweite Zeile mitten in einem Byte.

Bytes in Spalte 2 und 3 sind **Befehle**:

| Byte | Name | Wirkung |
|---|---|---|
| `30` | B1 | Neues Zeichen beginnen (seine erste Bitebene) |
| `31`-`33` | B2-B4 | Nächste Bitebene beginnen (Farben; siehe unten) |
| `20` | Sf | Den Rest des Zeichens mit 0 füllen |
| `2F` | Ss | Den Rest des Zeichens mit 1 füllen |
| `21`-`2A` | R1-R10 | Die letzte vollständige Zeile 1- bis 10-mal wiederholen |
| `2C` | S0 | Eine vollständige Zeile aus 0 |
| `2D` | S1 | Eine vollständige Zeile aus 1 |
| `2E` | Sr | Den Rest des Zeichens mit der letzten vollständigen Zeile füllen |

Der Smiley, Byte für Byte. Ein Bit ist `X`, wenn es leuchtet:

| Bytes | Bedeutung | Entstehende Zeilen |
|---|---|---|
| `30` | B1: neues Zeichen | |
| `2C` | S0: eine Zeile aus Nullen | Zeile 0: `............` |
| `47 78` | `000111 111000` | Zeile 1: `...XXXXXX...` |
| `48 44` | `001000 000100` | Zeile 2: `..X......X..` |
| `52 52` | `010010 010010` | Zeile 3: `.X..X..X..X.` |
| `21` | R1: die letzte Zeile einmal wiederholen | Zeile 4: `.X..X..X..X.` |
| `54 4A` | `010100 001010` | Zeile 5: `.X.X....X.X.` |
| `53 72` | `010011 110010` | Zeile 6: `.X..XXXX..X.` |
| `48 44` | | Zeile 7: `..X......X..` |
| `47 78` | | Zeile 8: `...XXXXXX...` |
| `20` | Sf: den Rest mit 0 füllen | Zeile 9: `............` |

Das Punktbyte `47` ist `0x40 | 000111`, die Punkte `000111` sind also die unteren sechs Bits.
Zehn Zeilen zu je zwei Bytes wären 20 Bytes; mit S0, R1 und Sf braucht das Zeichen 17 Datenbytes
plus die `30`.

Mehrere Zeichen können in derselben Einheit folgen: Jede `30` beginnt das nächste, und sein Code
ist der vorherige Code plus eins (aber siehe "Zwei Codepositionen" weiter unten).

## Schritt 3: bestimmen und schreiben

```
1B 28 20 40        G0 := der DRCS mit dem Namen 40
21                 zeichnet den Smiley
1B 28 40           G0 := wieder der Primärzeichensatz
```

`ESC` `28` + Platz, dann `20` und der private Name. Die Platzbytes sind `28` für G0, `29` für G1,
`2A` für G2, `2B` für G3; ein zweites Repertoire nutzt `2C`-`2F`. Platz und Name zusammen bilden
einen Schlüssel; hat die Seite den Satz im Kopf `40` genannt, bestimmt man `... 20 40`.

Solange der DRCS in G0 liegt, sind die gewöhnlichen Buchstaben weg, deshalb bestimmt die Seite
danach wieder den Primärzeichensatz. Die Alternative ist, den DRCS nach G3 zu legen (`1B 2B 20 40`)
und einzelne Zeichen mit SS3 (`1D 21`) abzurufen.

Das Bild oben entsteht aus:

```
1B 22 41 0C
1F 23 20 28 20 40 47 41  1F 23 21 30 2C 47 78 48 44 52 52 21 54 4A 53 72 48 44 47 78 20
1F 41 41 "Hallo " 1B 28 20 40 21 1B 28 40 " da"
```

Ein echter Server hält die ersten beiden Zeilen in einer `.inc`-Datei, und der Seitenkörper
beginnt mit `1F 41 41` (Kapitel 8).

Alle Attribute gelten für einen 1-Bit-DRCS: Vordergrund- und Hintergrundfarbe, Blinken, Größe,
Unterstreichen. Ein frei definiertes Zeichen ist einfach ein Zeichenbild.

## Zwei Codepositionen für große Zeichen

Die einfache Regel "nächstes Zeichen, nächster Code" hat eine Ausnahme. Ein Zeichen mit **24 Bit
pro Zeile** (eine 12 x 10-Matrix mit 2 Bit pro Punkt oder eine 6 x 10-Matrix mit 4 Bit pro Punkt)
belegt **zwei Codepositionen**. Der DRCS-Speicher eines Endgeräts war für 12 x 10 Punkte bei einem
Bit pro Zeichenplatz bemessen, und ein Zeichen doppelter Größe belegt zwei davon. Folglich
bekommt das nächste in derselben Einheit definierte Zeichen den Code **um zwei höher**, und eine
Seite muss die Zeichen mit jedem zweiten Code anzeigen.

In unserem Decoder, in XCept und auf den Korpusseiten, die es nutzen, gilt dieselbe Regel:

| Matrix | Bit pro Punkt | Bit pro Zeile | Codes pro Zeichen |
|---|---|---|---|
| 12 x 10 | 1 | 12 | 1 |
| 12 x 10 | 2 | **24** | **2** |
| 6 x 10 | 4 | **24** | **2** |
| 6 x 10 | 1 | 6 | 1 |

Das folgende Bild definiert zwei 4-farbige Zeichen in einer Einheit ab `21`; das zweite liegt auf
`23`. Der Code `22` ist leer.

## Farbige Zeichen: Bitebenen

Ein Zeichen mit 2 oder 4 Bit pro Punkt wird als mehrere **Bitebenen** gesendet, je Bit ein Block
Punkte. `30` (B1) beginnt die Ebene mit dem **niedrigsten** Bit der Nummer jedes Punktes, `31` (B2)
die nächste, `32` und `33` die höchsten. Die Nummer des Punktes ist dann die Summe, und mit der
Nummer wird in der **DCLUT** (Kapitel 6) eine Farbe nachgeschlagen: Die 4-Farben-Voreinstellung
ist Schwarz, Rot, Grün, Gelb.

Ein Zeichen mit vier Quadranten in verschiedenen Farben, 12 x 10 Punkte, 2 Bit pro Punkt:

```
1F 23 20 28 20 40 47 42                  Kopf: 12 x 10, 2 Bit (42)
1F 23 21                                 erster Code 21
 30 2D 24 20                             Ebene 1 (niedriges Bit): S1, R4, Sf
 31 7F 40 29                             Ebene 2 (hohes Bit): 111111 000000, R9
```

| Bytes | Ebene | Bedeutung |
|---|---|---|
| `30` | niedriges Bit | Neues Zeichen, erste Ebene |
| `2D` | | Zeile 0: alles Einsen |
| `24` | | R4: 4-mal wiederholen, also sind die Zeilen 0-4 alles Einsen |
| `20` | | Sf: Zeilen 5-9 sind Nullen |
| `31` | hohes Bit | Zweite Ebene |
| `7F 40` | | Zeile 0: linke Hälfte 1, rechte Hälfte 0 (`111111` `000000`) |
| `29` | | R9: dieselbe Zeile noch 9-mal, also alle 10 Zeilen |

Je Punkt (hohes Bit, niedriges Bit) lauten die Nummern: oben links `11` = 3 (Gelb), oben rechts
`01` = 1 (Rot), unten links `10` = 2 (Grün), unten rechts `00` = 0 (Schwarz).

Ein zweites Zeichen in derselben Einheit ist hier `30 2F 31 20`: Ebene 1 ist komplett Einsen
(Ss), Ebene 2 komplett Nullen, also ist jeder Punkt 1: eine einfarbig rote Kachel. Weil dies der
Fall mit 24 Bit pro Zeile ist, landet sie auf dem Code `23`.

![Links: Standardfarben. Rechts: DCLUT-Eintrag 1 zeigt jetzt auf Farbpalette-Eintrag 19, der auf Orange umdefiniert wurde](../../../images/format/drcs-color.png)

Die Seite des linken Bildes: `1B 22 41 0C`, der Kopf und die obige Einheit, dann
`1F 41 41 1B 28 20 40 21 22 23`. Zelle 1 ist die Quadrantenkachel, Zelle 2 (Code `22`) ist leer
und Zelle 3 (Code `23`) ist die rote Kachel. Für das rechte Bild kommt vor dem Seitentext:

```
1F 26 20 1F 26 31 39 74 64             Farbpalette-Eintrag 19 := Orange (Kapitel 6)
1F 26 20 22 20 35 40 1F 26 31 53       DCLUT-Eintrag 1 := Farbpalette-Eintrag 19
```

Beide roten Flächen sind jetzt orange, die anderen Farben sind unverändert.

### Ebenen teilen

Sind Ebenen gleich, werden ihre Daten nur einmal gesendet, mit allen zugehörigen Ebenenbefehlen
davor: `30 31 <Block>` macht Ebene 1 und Ebene 2 zum selben Block. Bei einem 16-Farben-Zeichen
bedeutet `30 31 32 <Block> 33 20`, dass die Ebenen 1 bis 3 den Block teilen und Ebene 4 komplett
Nullen ist (`20`, "mit 0 füllen").

## Grenzen

- Profil 1 verlangt einen Satz von 94 Zeichen. Unser Decoder hält mehrere, geordnet nach dem
  privaten Namen.
- Lauflängencodierung (`SCM 51`) ist im Standard definiert, aber in Profil 1 nicht nötig; wir
  implementieren sie nicht.
- Zeichen können jederzeit und beliebig oft definiert werden; ein vorhandener Code wird ersetzt.
- 16-Farben-Zeichen nutzen die 16 Einträge 16-31 der Farbpalette, sofern keine DCLUT etwas anderes
  bestimmt.

## Ausprobieren

```
node tools/render-example.mjs --out /tmp/smiley.png --scale 20 --rows 1-1 --cols 1-1 --hex '
1b 22 41 0c 1f 23 20 28 20 40 47 41
1f 23 21 30 2c 47 78 48 44 52 52 21 54 4a 53 72 48 44 47 78 20
1f 41 41 1b 28 20 40 21'
```

Ein Byte ändern, neu rendern. Die Zeilenbytes `47 78` sind die Oberseite des Gesichts:
Probieren Sie `4F 7C` für ein breiteres.
