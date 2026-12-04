# Btx-Lehrgang: Inhaltsverzeichnis

Deutsche Fassung des Lehrgangs zum CEPT-Format. Aus diesen Kapiteln entsteht das Btx-Angebot `*1983#` (siehe [Die Dokumentation als Btx-Seiten](../../btx-docs.md)). Die englische Fassung steht in [format](../).

| Kapitel | Inhalt |
|---|---|
| [1. Überblick](01-overview.md) | Was Btx war, der Decoder als kleine Maschine, das Raster aus 40 x 24 Zellen zu 12 x 10 Punkten, Ebenen, CEPT-Profil 1 |
| [2. Der Datenstrom](02-the-byte-stream.md) | Die 8-Bit-Codetabelle, 7-Bit-Formen, ESC, CSI, US-Einheiten und wie der Tokenizer einen Strom zerlegt |
| [3. Cursor und Positionierung](03-cursor-and-positioning.md) | APA und die relativen Bewegungen, Zeilenumbruch, CS, CAN, RPT |
| [4. Zeichensätze](04-character-sets.md) | G0-G3, Festlegung und Aufruf, Akzente, Block- und Glättungsmosaike, der L-Satz, DEL |
| [5. Attribute](05-attributes.md) | Serielle Marken und parallele Attribute, Ganzzeilenattribute, Größe, Blinken, Verdecken, Unterstreichen, Invertieren, Rahmen |
| [6. Farben](06-colors.md) | Die Farbpalette mit 32 Einträgen, vier Farbtafeln, Neudefinition der Einträge 16-31, DCLUTs |
| [7. Frei definierbare Zeichen](07-drcs.md) | DRCS: Kopf, direkte Codierung Byte für Byte, zwei Codepositionen, Farbebenen |
| [8. Seiten und der Server](08-pages-and-the-server.md) | Die Dateien `.cept`, `.meta`, `.pal`, `.inc`, `a.glob`, Kopf- und Fußzeile, Links, Folgeseiten |
| [9. Echte Decoder](09-real-decoders.md) | Wo XCept und unser Decoder vom Standard und voneinander abweichen |
