# Bildschirmtext Editor: Kurzanleitung

Der Editor zeigt Bildschirmtext-Seiten (Btx) so, wie ein Decoder der Zeit sie aufbaute, und erklärt jedes Byte des Datenstroms. Die Oberfläche folgt der Browsersprache; mit der Auswahl **Sprache** in der Werkzeugleiste lässt sie sich umschalten.

## Modi

- **Ansicht**: die Seite genau so, wie der Datenstrom sie erzeugt. Rechts steht ein Inspektor mit den Reitern **Bytes** (mit Name und Kurzerklärung), **Erklärung** (ausführlich, zum gewählten Token), **Zelle** und **Decoder** (Cursor, Zeichensätze, Attribute und Farbtafel); der Browser merkt sich den Reiter je Modus. Die Schrittsteuerung unter der Seite führt den Decoder Byte für Byte durch den Strom; beim Editieren ist sie ausgeblendet.
- **Btx-Angebote** (letzte Gruppe im Beispiel-Menü, oder die Tasten 4 und 5 auf der Startseite): der Btx-Lehrgang (`*1983#`) und die Geschichte von Bildschirmtext (`*1977#`) öffnen sich als Projekt im Modus Blättern; Ziffern, `#` und `*Seite#` wie am Terminal. Die Adresse enthält `#offering=btx-docs` bzw. `#offering=btx-history`.
- **Gesamtübersicht (`*0#`)**: Anbieter (1), Schlagwörter (2) und Sachgebiete (3) sind erzeugte Seiten (`*01#`, `*02#`, `*03#`), unsere Angebote stehen im Block "Neu im Btx" ganz oben (Lehrgang `*1983#`, Geschichte `*1977#`, Quiz `*1985#`). Auf der Startseite Taste 7; in unseren Angeboten führt `*0#` zur Übersicht, `*#` zurück. Seiten aus dem Korpus gibt es nur, solange GitHub erreichbar ist; sonst fehlen Beispiele-Menü und Korpus-Einträge. Taste 4 (auf der Korpusseite nicht gezeichnet, unten auf `*01#`, `*02#` und `*03#` genannt) öffnet `*04#`, das Archiv der 958 von Bändern geretteten Seiten aus github.com/bildschirmtext/reconstructed_pages (nach Anbieter, nach Schlagwort, alle Seiten nach Dateiname; werden bei Bedarf geladen und offline ebenfalls ausgeblendet).
- **Editieren**: die Seite visuell ändern. Die Bytes erzeugt der Editor; Probleme (zum Beispiel zu viele frei definierbare Zeichen) zeigt die Statusleiste unten links als "Probleme"-Anzeige (nur wenn es welche gibt); ein Klick öffnet die Liste.
- **Dateien**: alles steht in den Menüs der Kopfleiste. **Öffnen**: Neue Seite, Neues Projekt, Dateien öffnen (Seiten, Projekte, Server-ZIPs und BTL-Dateien), Bild importieren, Projekt aus dieser Seite. **Speichern**: Seite (`.btxpage.json`), Projekt (`.btxproject.json`), Server-ZIP exportieren und Angebot exportieren (`.btl`, die Seitenbibliothek der damaligen Btx-Software InfoTool), diese drei nur mit offenem Projekt; Bild (PNG), Datenstrom (`.cept`). Die Schaltfläche **Seiten** der Werkzeugleiste öffnet die Seitenliste eines Projekts als Schublade; bei einer einzelnen Seite bietet sie **Projekt aus dieser Seite machen...** an, so wird aus der Seite die Startseite eines Projekts.
- **Blättern**: durch ein Projekt aus verknüpften Seiten klicken wie an einem Terminal 1985 (Menünummer, `*Seitennummer#`, `#` für die Folgeseite).
- **Bytes editieren** (in Ansicht): den Datenstrom selbst ändern; die Seite folgt sofort. Die Byteliste zeigt alle Bytes jedes Tokens (nie abgekürzt); ein Klick auf das Hex eines Tokens (oder Eingabetaste auf der Zeile) öffnet einen Hex-Editor, Eingabetaste übernimmt, Esc bricht ab. "+" (Einfg) fügt Bytes nach dem Token ein, "x" (Entf) löscht es, Strg+Z und Strg+Y machen Änderungen rückgängig. Alternativ lassen sich alle Bytes über "Als Hex-Text editieren" als Text ändern. Der Wechsel zu Editieren fragt, ob der geänderte Strom als Dokument übernommen werden soll.

Beim Editieren enthält die zweite Zeile der Werkzeugleiste eine Formatierungsleiste wie in einer Textverarbeitung: Textfarbe und Fläche (Farbfeld mit Auswahl der 32 Farben, auch mit der Tastatur bedienbar), Größe, Blinken, Unterstrichen, Invers, Verdeckt, Fenster und Zeichensatz. Sie ist der einzige Ort, an dem Sie wählen, womit Sie schreiben. Mit einer Auswahl formatiert eine Änderung alle gewählten Zellen in einem Schritt (Rückgängig macht ihn wieder zunichte); ohne Auswahl gilt sie für das, was Sie als Nächstes schreiben oder zeichnen. Die Leiste zeigt die aktuellen Attribute; steht der Textcursor auf einer Zelle, zeigt die Leiste deren Formatierung.

**Farbtafel bearbeiten...** (im Auswahlfenster der Text- oder Flächenfarbe) dient zum Editieren, nicht zum Wählen: Das schwebende Fenster zeigt die 32 Farben der Farbtafel (0-15 sind fest und schraffiert, nur 16-31 lassen sich umdefinieren) und die Umsetztabellen der frei definierbaren Zeichen mit 4 und 16 Farben. Jeder editierbare Eintrag hat einen Stift; ein Klick (oder Enter) öffnet im Fenster einen Editor mit Reglern für R, G und B (0-15), einem Hex-Feld und Vorschau auf der Seite; ein Schritt zum Rückgängigmachen pro bestätigter Änderung. Die Schaltfläche **Zeichen** der Formatleiste öffnet ein Fenster mit dem dort gewählten Zeichensatz; ein Klick wählt ein Zeichen zum Stempeln. Bei den eigenen Zeichen gibt es die Kachel "+ Neu" und an jedem Zeichen einen Stift (auch Doppelklick oder Enter), der den Editor für frei definierbare Zeichen öffnet. Die Optionen des Rechteck-Werkzeugs und des Pinsels erscheinen in der Werkzeugleiste, solange das Werkzeug aktiv ist.

## Anzeige und Vollbild

Die Auswahl **Anzeige** neben Raster, Aufdecken, Cursor und Blinken zeichnet die Seite scharf (exakte Pixel) oder wie einen RGB-Monitor, einen Fernseher (SCART, Composite, Antenne) oder einen Röhrenmonitor der Zeit: gewölbte Scheibe, Zeilenstruktur, Maske, Glühen, Nachleuchten, Rauschen, Rahmen. Der Regler daneben stellt die Stärke ein. Ansicht und Blättern beginnen mit "Fernseher (Composite)"; die Wahl bleibt im Browser gespeichert. Beim Editieren werden immer die exakten Pixel gezeigt. Im Blättern-Modus zeigt **Vollbild** (oder die Taste **F**) die Seite allein auf dem ganzen Bildschirm im Format 4:3; Ziffern, `*` und `#` funktionieren weiter, Klicks auf Seitennummern treffen auch auf dem gewölbten Bild, **Esc** beendet den Vollbildmodus.

In der Ansicht (auch im Vollbild) lässt sich wie an einem Decoder tippen: eine Ziffer wählt sofort einen Menüpunkt, `*` beginnt eine Seitennummer, die `#` abschließt (die Eingabe erscheint unten auf der Seite), `#` allein blättert weiter und `*#` zurück; Rücktaste und Esc korrigieren die Eingabe.

## Fenster, Statusleiste und Tastenkürzel

Der Editor verhält sich wie ein Desktop-Programm: Das Fenster selbst scrollt nicht (auf schmalen Bildschirmen unter 900 px schon), die Kopfleiste oben und die **Statusleiste** unten bleiben stehen, jede Spalte scrollt für sich. Die Statusleiste zeigt in einer Zeile den Modus, den Namen der Seite (im Projekt die Seitennummer), Zeile und Spalte der Zelle unter dem Mauszeiger in der Ansicht (beim Editieren den Textcursor), die Größe des Datenstroms mit der Übertragungszeit bei der gewählten Leitungsgeschwindigkeit, die Leitungsgeschwindigkeit im Blättern-Modus und den Zoom der Seite. Fehlermeldungen erscheinen rechts in Rot und verschwinden nach einigen Sekunden oder beim nächsten Klick.

| Tasten | Aktion |
|---|---|
| Strg+O | Dateien öffnen |
| Strg+S | Seite speichern (`.btxpage.json`) |
| Strg+Umschalt+S | Datenstrom speichern (`.cept`) |
| Strg+N | Neue Seite |
| Strg+Z, Strg+Y, Strg+Umschalt+Z | Rückgängig und Wiederholen (Ansicht: Byte-Änderungen; Editieren: die Seite) |
| F11 oder F | Vollbild (Blättern und Ansicht) |
| Strg+0 | Seitenzoom zurück auf die passende Größe |
| F1 | Diese Dokumentation |

Die Kürzel stehen in den Menüs Öffnen und Speichern. Sie gelten nicht, solange ein Textfeld den Fokus hat; Ziffern, `*` und `#` gehören immer der Seite. **Strg und Mausrad** über der Seite zoomen nur die Seite (nicht das Browserfenster). Ein **Rechtsklick** auf die Seite öffnet ein kleines Menü: Kopieren, Einfügen und Alles auswählen beim Editieren (mit dem Stift zeichnet die rechte Taste; mit Umschalt erscheint das Menü), Zelle erklären und Als PNG speichern in der Ansicht, Zurück `*#` beim Blättern. **Esc** schließt es.

Seite und Inspektor sind durch einen Teiler getrennt, der sich ziehen lässt (oder per Tastatur: Teiler fokussieren, Pfeiltasten, Umschalt für größere Schritte, Pos1 und Ende für die Grenzen; Doppelklick setzt zurück). Breite und Reiter des Inspektors merkt sich der Browser getrennt für Blättern, Ansicht und Editieren.

## Installieren und offline

Auf der gehosteten Seite lässt sich der Editor als App installieren (Installieren-Symbol in der Adressleiste oder im Browsermenü) und öffnet dann in einem eigenen Fenster. Ein Service Worker (`sw.js`) behält die Programmdateien und die mitgelieferten Btx-Angebote, damit der Editor auch ohne Netz startet. Er fragt immer zuerst das Netz, Aktualisierungen erscheinen online also sofort; Seiten des Online-Korpus bleiben höchstens eine Woche erhalten und täuschen nie eine Verbindung vor. Die Einzeldatei-Version hat keinen Service Worker und braucht keinen.

## Begriffe

Seite, Anbieter, Leitseite, Folgeseite, Zeichensatz (G0-G3), frei definierbare Zeichen (DRCS), Farbtafel (32 Einträge), Mosaik, Attribut (seriell oder parallel). Die Hintergründe stehen im [Lehrgang](../format/de/README.md).

## Dateien

Im Menü **Speichern** schreibt **Seite** eine `.btxpage.json`, **Datenstrom** die `.cept`-Datei und **Bild** ein PNG. **Öffnen > Bild importieren** wandelt ein Bild in Mosaike oder frei definierbare Zeichen um.

Im Editor für **frei definierbare Zeichen** sind bei 4 und 16 Farben die Farbfelder unter dem Raster die Werte: Anklicken wählt den Malwert (linke Taste; rechte Taste oder Alt malt Wert 0), Doppelklick oder der Pfeil darunter ändert die Farbe dieses Werts in der Umsetztabelle der Seite, und damit alle Zeichen dieser Farbtiefe auf einmal (ein Schritt zum Rückgängigmachen). Stift, Füllen und Aufnehmen arbeiten auf dem Raster; die Tasten 0-9 und A-F wählen den Wert. **Format umwandeln** tastet das Zeichen (oder den ganzen Satz) auf andere Punkte und Farben um; reichen die Codepositionen nicht, wird mit einer Meldung abgelehnt und nichts geändert.
