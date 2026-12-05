# Bildschirmtext Editor: Kurzanleitung

Der Editor zeigt Bildschirmtext-Seiten (Btx) so, wie ein Decoder der Zeit sie aufbaute, und erklärt jedes Byte des Datenstroms. Die Oberfläche folgt der Browsersprache; mit der Auswahl **Sprache** in der Werkzeugleiste lässt sie sich umschalten.

## Modi

- **Ansicht**: die Seite genau so, wie der Datenstrom sie erzeugt. Rechts stehen die Bytes mit Name und Kurzerklärung, darunter die ausführliche Erklärung des gewählten Tokens. Die Schrittsteuerung führt den Decoder Byte für Byte durch den Strom; der Bereich "Decoderzustand" zeigt Cursor, Zeichensätze, Attribute und Farbtafel.
- **Btx-Angebote** (letzte Gruppe im Beispiel-Menü, oder die Tasten 4 und 5 auf der Startseite): der Btx-Lehrgang (`*1983#`) und die Geschichte von Bildschirmtext (`*1977#`) öffnen sich als Projekt im Modus Blättern; Ziffern, `#` und `*Seite#` wie am Terminal. Die Adresse enthält `#offering=btx-docs` bzw. `#offering=btx-history`.
- **Gesamtübersicht (`*0#`)**: Anbieter (1), Schlagwörter (2) und Sachgebiete (3) sind erzeugte Seiten (`*01#`, `*02#`, `*03#`), unsere Angebote stehen im Block "Neu im Btx" ganz oben (Lehrgang `*1983#`, Geschichte `*1977#`, Quiz `*1985#`). Auf der Startseite Taste 7; in unseren Angeboten führt `*0#` zur Übersicht, `*#` zurück. Seiten aus dem Korpus gibt es nur, solange GitHub erreichbar ist; sonst fehlen Beispiele-Menü und Korpus-Einträge. Taste 4 (auf der Korpusseite nicht gezeichnet, unten auf `*01#`, `*02#` und `*03#` genannt) öffnet `*04#`, das Archiv der 958 von Bändern geretteten Seiten aus github.com/bildschirmtext/reconstructed_pages (nach Anbieter, nach Schlagwort, alle Seiten nach Dateiname; werden bei Bedarf geladen und offline ebenfalls ausgeblendet).
- **Editieren**: die Seite visuell ändern. Die Bytes erzeugt der Editor; Probleme (zum Beispiel zu viele frei definierbare Zeichen) erscheinen im Bereich "Probleme".
- **Blättern**: durch ein Projekt aus verknüpften Seiten klicken wie an einem Terminal 1985 (Menünummer, `*Seitennummer#`, `#` für die Folgeseite).
- **Bytes editieren** (in Ansicht): den Datenstrom selbst ändern; die Seite folgt sofort. Die Byteliste zeigt alle Bytes jedes Tokens (nie abgekürzt); ein Klick auf das Hex eines Tokens (oder Eingabetaste auf der Zeile) öffnet einen Hex-Editor, Eingabetaste übernimmt, Esc bricht ab. "+" (Einfg) fügt Bytes nach dem Token ein, "x" (Entf) löscht es, Strg+Z und Strg+Y machen Änderungen rückgängig. Alternativ lassen sich alle Bytes über "Als Hex-Text editieren" als Text ändern. Der Wechsel zu Editieren fragt, ob der geänderte Strom als Dokument übernommen werden soll.

Beim Editieren enthält die zweite Zeile der Werkzeugleiste eine Formatierungsleiste wie in einer Textverarbeitung: Textfarbe und Fläche (Farbfeld mit Auswahl der 32 Farben, auch mit der Tastatur bedienbar), Größe, Blinken, Unterstrichen, Invers, Verdeckt und Zeichensatz. Mit einer Auswahl formatiert eine Änderung alle gewählten Zellen in einem Schritt (Rückgängig macht ihn wieder zunichte); ohne Auswahl gilt sie für das, was Sie als Nächstes schreiben oder zeichnen. Die Leiste und die Bereiche "Farben" und "Attribute" zeigen dieselben aktuellen Attribute; steht der Textcursor auf einer Zelle, zeigt die Leiste deren Formatierung.

## Anzeige und Vollbild

Die Auswahl **Anzeige** neben Raster, Aufdecken, Cursor und Blinken zeichnet die Seite scharf (exakte Pixel) oder wie einen RGB-Monitor, einen Fernseher (SCART, Composite, Antenne) oder einen Röhrenmonitor der Zeit: gewölbte Scheibe, Zeilenstruktur, Maske, Glühen, Nachleuchten, Rauschen, Rahmen. Der Regler daneben stellt die Stärke ein. Ansicht und Blättern beginnen mit "Fernseher (Composite)"; die Wahl bleibt im Browser gespeichert. Beim Editieren werden immer die exakten Pixel gezeigt. Im Blättern-Modus zeigt **Vollbild** (oder die Taste **F**) die Seite allein auf dem ganzen Bildschirm im Format 4:3; Ziffern, `*` und `#` funktionieren weiter, Klicks auf Seitennummern treffen auch auf dem gewölbten Bild, **Esc** beendet den Vollbildmodus.

In der Ansicht (auch im Vollbild) lässt sich wie an einem Decoder tippen: eine Ziffer wählt sofort einen Menüpunkt, `*` beginnt eine Seitennummer, die `#` abschließt (die Eingabe erscheint unten auf der Seite), `#` allein blättert weiter und `*#` zurück; Rücktaste und Esc korrigieren die Eingabe.

## Begriffe

Seite, Anbieter, Leitseite, Folgeseite, Zeichensatz (G0-G3), frei definierbare Zeichen (DRCS), Farbtafel (32 Einträge), Mosaik, Attribut (seriell oder parallel). Die Hintergründe stehen im [Lehrgang](../format/de/README.md).

## Dateien

Im Menü **Speichern** schreibt **Seite** eine `.btxpage.json`, **Datenstrom** die `.cept`-Datei und **Bild** ein PNG. **Öffnen > Bild importieren** wandelt ein Bild in Mosaike oder frei definierbare Zeichen um.
