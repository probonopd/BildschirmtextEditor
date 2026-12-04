# Bildschirmtext Editor: Kurzanleitung

Der Editor zeigt Bildschirmtext-Seiten (Btx) so, wie ein Decoder der Zeit sie aufbaute, und erklärt jedes Byte des Datenstroms. Die Oberfläche folgt der Browsersprache; mit der Auswahl **Sprache** in der Werkzeugleiste lässt sie sich umschalten.

## Modi

- **Ansicht**: die Seite genau so, wie der Datenstrom sie erzeugt. Rechts stehen die Bytes mit Name und Kurzerklärung, darunter die ausführliche Erklärung des gewählten Tokens. Die Schrittsteuerung führt den Decoder Byte für Byte durch den Strom; der Bereich "Decoderzustand" zeigt Cursor, Zeichensätze, Attribute und Farbtafel.
- **Btx-Angebote** (letzte Gruppe im Beispiel-Menü, oder die Tasten 4 und 5 auf der Startseite): der Btx-Lehrgang (`*1983#`) und die Geschichte von Bildschirmtext (`*1977#`) öffnen sich als Projekt im Modus Blättern; Ziffern, `#` und `*Seite#` wie am Terminal. Die Adresse enthält `#offering=btx-docs` bzw. `#offering=btx-history`.
- **Bearbeiten**: die Seite visuell ändern. Die Bytes erzeugt der Editor; Probleme (zum Beispiel zu viele frei definierbare Zeichen) erscheinen im Bereich "Probleme".
- **Blättern**: durch ein Projekt aus verknüpften Seiten klicken wie an einem Terminal 1985 (Menünummer, `*Seitennummer#`, `#` für die Folgeseite).
- **Bytes**: den Datenstrom selbst bearbeiten; die Seite folgt sofort.

## Begriffe

Seite, Anbieter, Leitseite, Folgeseite, Zeichensatz (G0-G3), frei definierbare Zeichen (DRCS), Farbtafel (32 Einträge), Mosaik, Attribut (seriell oder parallel). Die Hintergründe stehen im [Lehrgang](../format/01-overview.md) (englisch).

## Dateien

**Seite speichern** schreibt eine `.btxpage.json`, **.cept** den Datenstrom, **PNG** das Bild. **Bild importieren** wandelt ein Bild in Mosaike oder frei definierbare Zeichen um.
