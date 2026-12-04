# 6. Farben

[Zurück: Attribute](05-attributes.md) | [Weiter: Frei definierbare Zeichen](07-drcs.md)

Farbsteuerzeichen (`81` rot, `94` blauer Hintergrund ...) enthalten keine Farben. Sie enthalten
eine Zahl von 0 bis 7, die zweimal nachgeschlagen wird: zuerst in einer **Farbtafel**, dann in
der **Farbpalette**. Eine Seite kann beides ändern. Dieses Kapitel erklärt das Nachschlagen und
wie man neue Farben definiert.

## Die Farbpalette: 32 Einträge

Das Endgerät hat eine **Farbpalette** mit 32 Einträgen. Jeder Eintrag ist eine RGB-Farbe. Die
Standardwerte:

| Eintrag | Standardfarbe |
|---|---|
| 0-7 | Schwarz, Rot, Grün, Gelb, Blau, Magenta, Cyan, Weiß (volle Intensität) |
| 8 | **transparent** (sieht in der Tafel wie Schwarz aus, bedeutet aber "darunterliegende Ebene zeigen") |
| 9-14 | dieselben sechs Farben mit halber Intensität |
| 15 | Grau (halbes Weiß) |
| 16-23 | wieder Schwarz ... Weiß, volle Intensität |
| 24-31 | wieder Schwarz ... Weiß, volle Intensität |

Die Einträge 0 bis 15 sind in Profil 1 fest. **Die Einträge 16 bis 31 kann eine Seite neu
definieren.** Ihre Standardwerte wiederholen die ersten acht Farben, sodass eine Seite, die nichts
unternimmt, an allen vier Stellen dieselben acht Farben sieht.

## Vier Tafeln mit je acht Farben

Jedes Farbsteuerzeichen wählt eine von 8 Farben, als Zahl 0-7 aus der **aktuellen Farbtafel**. Es
gibt vier Tafeln mit je 8 Einträgen:

| Tafel | Gewählt durch | Standardinhalt |
|---|---|---|
| CT1 | `9B 30 40` | Farbpalette 0-7 |
| CT2 | `9B 31 40` | Farbpalette 8-15 |
| CT3 | `9B 32 40` | Farbpalette 16-23 |
| CT4 | `9B 33 40` | Farbpalette 24-31 |

(`CT1`-`CT4`: `CSI 0 @` ... `CSI 3 @`. Die Ziffer ist das ASCII-Zeichen `30`-`33`.)

Mit den Standardtafeln ergibt sich also:

| Steuerzeichen | CT1 | CT2 | CT3 | CT4 |
|---|---|---|---|---|
| `80` / `90` (0) | schwarz | transparent | schwarz | schwarz |
| `81` / `91` (1) | rot | halbes Rot | rot | rot |
| `87` / `97` (7) | weiß | grau | weiß | weiß |

![Die vier Farbtafeln als Hintergrundfarben über blauem Bildschirm: Tafeln 1, 3 und 4 sehen gleich aus, Tafel 2 hat halbe Intensität und einen transparenten ersten Eintrag](../../../images/format/color-tables.png)

Das Bild zeigt die acht Hintergründe `90`-`97` für jede Tafel, geschrieben über einen blauen
Bildschirmhintergrund. Die Tafeln 3 und 4 entsprechen Tafel 1, bis die Seite etwas neu definiert.
Der erste Eintrag von Tafel 2 ist transparent: Das Blau des Bildschirms scheint durch, während das
Schwarz der anderen Reihen echtes Schwarz ist.

Gut zu wissen:

- Die Wahl einer Tafel **rastet ein**: Sie gilt bis zum nächsten `CT` oder bis CS (CS geht zurück
  auf Tafel 1).
- Die Wahl einer Tafel färbt bereits Dargestelltes **nicht um**. Die Farbe wird beim Setzen des
  Attributs nachgeschlagen, und die Zelle speichert den aufgelösten Farbpaletteneintrag. Der
  Wechsel zu CT3 nach rotem Text lässt den roten Text rot.
- Das Blinken mit reduzierter Intensität wechselt zwischen einem Eintrag und dem, der in der
  Palette 8 entfernt liegt (Kapitel 5).
- `Transparent` zeigt als Vordergrund die Ebene unter dem Zeichen; als Zeichenhintergrund zeigt
  es den Bildschirm- oder Zeilenhintergrund; als Bildschirmhintergrund zeigt es das Video.

Viele Seiten nutzen CT3 oder CT4 mit neu definierten Einträgen als eigene Farbpalette.

## Farben neu definieren: `US 26`

Eine Farbeinheit beginnt mit `1F 26`. Ohne Kopfzeile lädt die Einheit die Farbpalette mit
RGB-Werten, mit 4 Bit pro Farbkomponente. Die Form ist:

```
1F 26 20                          header with all defaults (color map, 4 bits, RGB)
1F 26 <n1> <n2> <data bytes...>   load colors starting at entry number n1n2 (decimal digits)
```

Der erste Eintrag wird als ein oder zwei Dezimalziffern in ASCII geschrieben, Eintrag 19 ist also
`31 39`. Jede Farbe braucht **zwei Datenbytes** (je 2 Bit für R, G, B pro Byte, höchstwertige Bits
zuerst):

| Byte | Bit 7 6 | 5 | 4 | 3 | 2 | 1 | 0 |
|---|---|---|---|---|---|---|---|
| erstes | `0 1` | R3 | G3 | B3 | R2 | G2 | B2 |
| zweites | `0 1` | R1 | G1 | B1 | R0 | G0 | B0 |

R3 ist das höchstwertige Bit des 4-Bit-Rotwerts, R0 das niedrigstwertige. Die `01` in den beiden
oberen Bits macht jedes Datenbyte zu einem druckbaren Zeichen aus den Spalten 4-7. Aufeinanderfolgende
Paare füllen aufeinanderfolgende Einträge. Die Einheit endet beim nächsten `US`.

### Durchgerechnetes Beispiel: Eintrag 19 wird Orange

Orange als 4-Bit-Komponenten: R = 15 (`1111`), G = 8 (`1000`), B = 0 (`0000`).

| | R3 G3 B3 R2 G2 B2 | R1 G1 B1 R0 G0 B0 |
|---|---|---|
| Bits | `1 1 0 1 0 0` | `1 0 0 1 0 0` |
| Byte | `01 110100` = `74` | `01 100100` = `64` |

```
1F 26 20                header
1F 26 31 39 74 64       entry 19 := (15, 8, 0)
```

Der Decoder dehnt jeden 4-Bit-Wert auf 8 Bit aus: 15 wird 255 und 8 wird 136, Eintrag 19 ist also
`(255, 136, 0)`. Eintrag 19 liegt in Tafel 3, Nummer 3: dem gelben Platz von CT3. Nach der
Definition wählt `9B 32 40 93` die CT3 und einen Hintergrund auf dem gelben Platz, der nun Orange
zeigt.

![Tafel 3 vor und nach der Neudefinition von Eintrag 19 als Orange](../../../images/format/color-redefine.png)

Links: CT3 mit Standardwerten. Rechts: dieselben Bytes nach den beiden obigen Zeilen; nur das
vierte Farbfeld hat sich geändert.

Dasselbe Beispiel aus dem Merkblatt des Community-Dokuments: Eintrag 19 := R=F, G=D, B=0 ist
`1F 26 20 1F 26 31 39 76 66`, was (255, 221, 0) ergibt.

### Eine ganze Farbpalette

Eine Palettendatei des Anbieters (`.pal`, Kapitel 8) ist eine Liste von bis zu 16 Farben ab
Eintrag 16. Sie wird zu `1F 26 20`, `1F 26 31 36` (Eintrag 16) und dann 32 Datenbytes: 16 Farben x
2 Bytes. Die Farben sind in der Datei 8 Bit breit; gesendet werden nur die oberen 4 Bit jeder
Komponente.

### Was der Decoder ablehnt

- Die Einträge 0-15 lassen sich nicht neu definieren. Eine Definition, die dort beginnt, wird
  ignoriert (der Decoder vermerkt `color-entry-fixed` in seinem Protokoll).
- `1F 26 21` setzt die Farbpalette, alle Tafeln und die DCLUTs auf ihre Standardwerte zurück.
- Ein Reset (`US 2F ...`) und CS setzen die Farben **nicht** zurück; nur `1F 26 21` tut das.

Echte CLUT-Hardware ändert die Farben in dem Moment, in dem man sie neu definiert: Jede Zelle, die
Eintrag 19 verwendete, wird sofort umgefärbt. Dieser Decoder verhält sich genauso. Kapitel 9 zeigt
einen Decoder, der das nicht tut.

## DCLUTs: Farben für frei definierbare Zeichen

Ein frei definierbares Zeichen mit mehr als einem Bit pro Punkt (Kapitel 7) enthält keine Farben;
jeder Punkt trägt eine kleine Zahl (0-3 bei 2 Bit, 0-15 bei 4 Bit). Eine **DCLUT** ("DRCS-Farbtabelle")
wandelt diese Zahl in einen Farbpaletteneintrag um.

| Punkte | Einträge | Standard-DCLUT |
|---|---|---|
| 2 Bit | 4 | Farbpalette 0, 1, 2, 3 (Schwarz, Rot, Grün, Gelb) |
| 4 Bit | 16 | Farbpalette 16-31 (die neu definierbare Hälfte) |

Man ändert sie mit einer Farbeinheit, die eine andere Kopfzeile hat:

```
1F 26 20 22 20 35 40        header: target = DCLUT (22 20), 5 bits per entry (35), entries are
                            color-map numbers (40)
1F 26 31 53                 DCLUT entry 1 := color map entry 19
```

Das Datenbyte `53` ist `01 0 T1 T0 F2 F1 F0` mit gesetztem `0x40`, die unteren 5 Bit sind also der
Paletteneintrag: `53` -> `10011` = 19. Die Bytes der Kopfzeile in der Reihenfolge:

| Bytes | Bedeutung |
|---|---|
| `1F 26 20` | Farbkopfzeile |
| `22` | Ziel: `20` Farbpalette, `21` CLUT, `22` DCLUT |
| `20` | Tabellennummer 0 |
| `35` | 5 Bit pro Eintrag (die ASCII-Ziffer) |
| `40` | Die Daten sind Farbpalettennummern (`41` hieße RGB-Daten) |

Eine Kopfzeile bleibt gültig bis zur nächsten. Nach einer DCLUT-Kopfzeile braucht eine folgende
RGB-Farbeinheit zuerst eine neue `1F 26 20`-Kopfzeile, sonst werden die Bytes als Tabelleneinträge
gedeutet.

Das Kapitel über frei definierbare Zeichen nutzt das, um ein Zeichen umzufärben, ohne es erneut
zu senden.

## Ausprobieren

```
node tools/render-example.mjs --out /tmp/pal.png --scale 2 --rows 1-1 --cols 1-17 \
  --hex '1b 22 41 0c 1f 41 41 9b 32 40 90 "  " 91 "  " 92 "  " 93 "  " 94 "  " 95 "  " 96 "  " 97 "  "' \
  --hex '1b 22 41 0c 1f 26 20 1f 26 31 39 74 64 1f 41 41 9b 32 40 90 "  " 91 "  " 92 "  " 93 "  " 94 "  " 95 "  " 96 "  " 97 "  "'
```
