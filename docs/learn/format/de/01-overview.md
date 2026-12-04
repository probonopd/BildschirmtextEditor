# 1. Überblick: eine Seite ist ein kleines Programm

Dies ist das erste Kapitel einer Führung durch das CEPT-Videotex-Format, die Sprache, in der
jede deutsche Bildschirmtext-Seite (Btx) geschrieben wurde. Sie müssen noch nichts über Videotex
wissen. Sie brauchen aber Node 22, wenn Sie die Beispiele ausprobieren wollen; jedes Bild und
jede Bytefolge in diesen Kapiteln wurde vom Code in diesem Repository erzeugt.

| Kapitel | Thema |
|---|---|
| **1. Überblick** | Was Btx war und wie ein Decoder denkt |
| [2. Der Datenstrom](02-the-byte-stream.md) | Codetabelle, Escape-Sequenzen, wie ein Strom in Token zerlegt wird |
| [3. Cursor und Positionierung](03-cursor-and-positioning.md) | Wo das nächste Zeichen landet |
| [4. Zeichensätze](04-character-sets.md) | G0-G3, Umschaltungen, Akzente, Mosaikzeichen |
| [5. Attribute](05-attributes.md) | Serielle und parallele Attribute, Größe, Blinken, Unterstreichen |
| [6. Farben](06-colors.md) | Die 32 Einträge der Farbpalette und wie man sie umdefiniert |
| [7. Frei definierbare Zeichen](07-drcs.md) | DRCS: ladbare Zeichensätze und Farbkacheln |
| [8. Seiten und der Server](08-pages-and-the-server.md) | Wie eine Seite gespeichert und gesendet wird |
| [9. Echte Decoder](09-real-decoders.md) | Wo Hardware und Software voneinander abweichen |

## Was Bildschirmtext war

Bildschirmtext war der Videotex-Dienst der Deutschen Bundespost. Er lief von 1983 bis 2001.
Ein Teilnehmer schloss einen Decoder an eine Telefonleitung und ein Fernsehgerät (später einen
PC) an und rief von einem zentralen Rechner Seiten ab: Nachrichten, Fahrpläne, Überweisungen,
Versandhandel. Man tippte eine Seitennummer zwischen `*` und `#` ein, und die Seite erschien.

So sahen die Bilder aus:

![Eine Beispielseite: Titel, farbiger Text, ein Farbbalken und eine kleine Mosaiktreppe](../../../images/format/de/overview.png)

Das ist kein Bildschirmfoto eines Bitmaps, das über die Leitung geschickt wurde. Ein Bitmap von
480x240 Punkten hätte bei 1200 Baud Minuten gedauert. Gesendet wurde ein Strom von einigen
hundert Bytes. Die ersten Zeilen der obigen Seite sind diese Bytes (die Teile in Anführungszeichen
sind einfacher Text):

```
1b 22 41 0c                          parallele Attribute, Bildschirm löschen
1f 42 41 1b 23 21 54                 Zeile 2: ganze Zeile blau
1f 43 41 83 8d "Bildschirmtext"      Zeile 3: gelb, doppelte Höhe, Text
```

Der Decoder im Fernsehgerät las die Bytes nacheinander und befolgte sie, wie ein winziger
Interpreter.

## Der Decoder ist eine kleine Maschine

Stellen Sie sich den Decoder als Maschine mit ein paar Registern und einem Speicher vor:

- **Ein Raster aus 40 Spalten und 24 Zeilen.** Jede Zelle enthält ein Zeichen.
- **Ein Cursor**, die "aktive Position". Zeichen landen dort, wo der Cursor steht, und der Cursor
  rückt nach jedem Zeichen eine Zelle nach rechts.
- **Attribute**: Farbe, Größe, Blinken und einiges mehr, je Zelle.
- **Zeichensätze**: Tabellen, die festlegen, welches Bild zu welchem Byte gehört.
- **Eine Farbpalette** mit 32 Farben und einige Farbtafeln, die auf sie verweisen.
- **Speicher für frei definierbare Zeichen**, die eine Seite laden kann.

Eine Seite ist eine Folge von Anweisungen für diese Maschine: Cursor hierhin setzen, auf Rot
schalten, diesen Text zeichnen, auf den Mosaikzeichensatz umschalten, einen neuen Buchstaben
definieren. Mehr gibt es nicht. Im Teil der Sprache, den Btx nutzte, gibt es weder "zeichne eine
Linie" noch "lade ein Bild".

Deshalb kann der Editor in diesem Projekt für jede Zelle auf dem Bildschirm zeigen, welche Bytes
sie erzeugt haben: Der Decoder muss sich lediglich merken, welche Anweisung was geschrieben hat.

## Das Raster: 40 x 24 Zellen zu je 12 x 10 Punkten

Jede Zelle ist 12 Punkte breit und 10 Punkte hoch. 40 x 12 = 480 und 24 x 10 = 240, das ganze
Bild hat also 480 x 240 Punkte. Auf einem echten Fernseher waren die Punkte nicht quadratisch (das
Bild ist 4:3), aber das Format selbst kennt nur Punkte.

Zeilen und Spalten werden im Format ab 1 gezählt: Zeile 1 ist oben, Spalte 1 links. Zeile 1 und
Zeile 24 sind bei einem echten Dienst besonders: Kopfzeile (Anbietername) und Fußzeile
(Seitennummer und Eingabezeile). Kapitel 8 zeigt, wie der Server sie aufbaut.

Ein zweites Format, 40 x 20 Zellen zu je 12 x 12 Punkten, gab es auch. Wir ignorieren es hier
weitgehend.

## Ebenen

Was an einem bestimmten Punkt zu sehen ist, ergibt sich aus bis zu vier übereinanderliegenden
Ebenen. Von oben:

1. **Zeichenvordergrund**: die Punkte des Zeichens.
2. **Zeichenhintergrund**: der Rest der Zelle.
3. **Ganzseiten- oder Ganzzeilenhintergrund**: eine Farbe für den ganzen Bildschirm oder eine
   Zeile.
4. **Video**: das Fernsehbild oder was der Decoder sonst zeigt, wenn nichts anderes da ist.

Die Farbpalette hat einen besonderen Eintrag, Nummer 8, **transparent** genannt. Ist der
Zeichenhintergrund transparent, scheint die darunterliegende Ebene durch. Der Standard für den
Zeichenhintergrund ist transparent und der für den Ganzseitenhintergrund Schwarz; ohne weitere
Angaben erhält man also weißen Text auf Schwarz.

![Transparent zeigt die Ebene darunter; Schwarz ist eine echte Farbe](../../../images/format/de/layers.png)

Das Bild zeigt einen blauen Ganzseitenhintergrund. Zeile 1 hat transparente Zeichenhintergründe,
daher scheint Blau um die Buchstaben herum durch. Zeile 2 setzt den Zeichenhintergrund auf
Schwarz, eine echte Farbe, die das Blau verdeckt. Die Zeilen 4 und 5 haben einen grünen
Ganzzeilenhintergrund; in Zeile 5 haben einige Zellen darüber einen roten Zeichenhintergrund.

## Warum "CEPT-Profil 1"?

Das Format wurde von der CEPT, der europäischen Organisation der Post- und
Fernmeldeverwaltungen, als Empfehlung T/CD 06-01 festgelegt. Später wurde daraus ETSI
ETS 300 072, und die ITU-T übernahm denselben Text in T.101 Annex C. Es ist ein großer
Werkzeugkasten: Er enthält auch Vektorgrafik, fotografische Bilder und eine Möglichkeit, Software
zu laden.

Nicht jedes Endgerät konnte alles umsetzen, daher definiert der Standard **Profile**: benannte
Teilmengen. Der deutsche Bildschirmtext verwendete **Profil 1** ("erster Horizont"):

- 8-Bit-Codes (die Steuerzeichen des "C1"-Bereichs gibt es als einzelne Bytes).
- Sowohl serielle als auch parallele Attributmodi.
- Alle vier Zeichensätze, Akzente, Block- und Glättungsmosaike.
- Frei definierbare Zeichen (DRCS) und eine umdefinierbare Farbpalette.
- Keine Vektorgrafik, kein fotografischer Modus.

Der Editor in diesem Repository setzt diese Teilmenge um. Sie ist Byte für Byte in der
[CEPT-Referenz](../../../cept-reference.md) beschrieben, aus der die Kapitel mit Abschnittsnummer
zitieren.

## Ausprobieren

Die kleine Beispielseite dieses Kapitels rendern:

```
node tools/render-example.mjs --out /tmp/hello.png --scale 2 --hex '
  1b 22 41 0c  1f 42 41 83 8d "Bildschirmtext"'
```

und ausgeben, was der Decoder damit gemacht hat, Token für Token:

```
node tools/ceptdump.mjs --text my-page.cept
```

`render-example.mjs` nimmt eine Hex-Zeichenkette (Text in doppelten Anführungszeichen gilt als
ASCII) oder eine `.cept`-Datei; `--rows 1-5 --cols 1-20` beschneidet, `--scale 4` vergrößert und
`--grid` zeichnet das Zellraster. Der Viewer zeigt dasselbe interaktiv, siehe
[Den Viewer benutzen](../../using-the-viewer.md). Kapitel 2 beginnt mit dem Lesen der Bytes.
