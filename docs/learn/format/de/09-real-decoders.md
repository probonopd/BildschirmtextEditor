# 9. Echte Decoder

[Zurück: Seiten und der Server](08-pages-and-the-server.md) | [Inhalt](README.md)

Ein Standard beschreibt, was geschehen soll. Hardware- und Software-Decoder tun, wozu ihre Autoren
sie gemacht haben. Dieses Kapitel sammelt die Stellen, an denen Decoder vom Text des Standards und
voneinander abweichen. Wir haben sie gefunden, indem wir Seiten zweimal gerendert haben, einmal
mit unserem Renderer und einmal mit **XCept**, einem Decoder, der 1992/93 an der
Friedrich-Alexander-Universität Erlangen-Nürnberg geschrieben wurde (wir verwenden die Version in
[btx_decoder](https://github.com/bildschirmtext/btx_decoder) als Referenz, "das Orakel"), und jeden
abweichenden Bildpunkt angesehen haben.

Der letzte vollständige Lauf (`node tools/compare.mjs`, braucht `tools/fetch-corpus.sh` und
`tools/oracle/build.sh`) verglich 612 Seiten des Korpus: **513 sind identisch**, 8 wurden
übersprungen (sie brauchen den CM-Generator des Servers oder haben fehlerhafte Metadaten). Fast
jeder Unterschied bei den übrigen geht auf einen der folgenden Punkte zurück.

Die Regel dieses Projekts: Wo der Standard klar ist, folgen wir ihm; wo er schweigt, folgen wir den
Decodern, an denen die Btx-Seiten getestet wurden.

| # | Thema | Standard | XCept | Unser Decoder |
|---|---|---|---|---|
| 1 | Format-Einheit und der Bildschirm | "keine Annahme" über den Inhalt | behält den Bildschirm | behält den Bildschirm (außer die Größe ändert sich) |
| 2 | DRCS mit 24 Bit pro Zeile | nicht angegeben | zwei Codepositionen | zwei Codepositionen |
| 3 | CSI-Blinksteuerung im seriellen Modus | schweigt | belegt eine Zelle | belegt eine Zelle |
| 4 | Spätere Umdefinition einer Farbe | eine Nachschlagetabelle in der Anzeigehardware | Farben beim Zeichnen der Zelle festgelegt | sofort wirksam, wie die Hardware |
| 5 | RPT nach einem Einzelumschalter | das Zeichen wiederholen | wiederholt das rohe Byte | wiederholt das Zeichen |
| 6 | Definierte Farben | 4 Bit je Komponente | auf `F0` begrenzt | voller Bereich |
| 7 | Blinken | blinkt | blinkt nie | blinkt (der Renderer erhält eine Zeit) |
| 8 | APA und parallele Attribute | setzt sie zurück | setzt sie zurück | setzt sie zurück |

## 1. Die Format-Einheit löscht den Bildschirm nicht

`US 2D` ("Define FORMAT") legt Bildschirmgröße und Zeilenumbruch fest. Der Standard sagt, dass
nach einer Formatänderung "keine Annahme" darüber getroffen werden kann, was auf dem Bildschirm
steht. Ein strenger Decoder könnte ihn löschen, ein nachlässiger könnte ihn stehen lassen. Seiten
(neun Seiten des Korpus enthalten die Einheit, manchmal mitten in der Seite) verlassen sich darauf,
dass der Bildschirm **bleibt**.

```
1F 41 41 "A"  1F 2D 41  1F 42 41 "B"
```

Beide Decoder zeigen `A` und `B`. Wir bauen den Bildschirm nur neu auf, wenn sich die Zeilenzahl
tatsächlich ändert (24 auf 20 oder zurück). Die Format-Einheit ist außerdem eine Nicht-Text-Einheit:
Die Bytes unmittelbar danach (`41` und ein optionales `70` oder `71`) gehören zu ihr, und alles
Übrige bis zum nächsten `US` wird übersprungen (Kapitel 2).

## 2. DRCS mit 24-Bit-Zeilen belegen zwei Codes

Behandelt in [Kapitel 7](07-drcs.md): Ein Zeichen von 12 x 10 mit 2 Bit pro Punkt oder ein Zeichen
von 6 x 10 mit 4 Bit braucht 24 Bit pro Zeile und belegt **zwei** Zeichenplätze, sodass
aufeinanderfolgende Definitionen auf jedem zweiten Code landen. XCept macht es so (`drcs_step`),
und Korpusseiten adressieren solche Zeichen mit jedem zweiten Code, also tun wir dasselbe. Der
Encoder in diesem Repository warnt, wenn eine Seite ein Zeichen auf dem Code definiert, den das
vorige schon belegt hat.

## 3. Serielle CSI-Blinksteuerung belegt eine Zelle

Im seriellen Modus belegt jedes Attributsteuerzeichen eine Zelle. Für C1-Steuerzeichen sagt der
Standard das ausdrücklich. Die Blinkzustände, die einen Parameter brauchen (schnelles Blinken,
invertiertes Blinken, verminderte Helligkeit, `CSI n A`), werden mit `CSI` geschrieben, und der
Text sagt nicht, ob sie ebenfalls eine Zelle belegen.

Beide Decoder sagen ja. Dieselben Bytes gerendert:

```
ESC 22 40  1F 41 41 "ab"  9B 32 41  "cd"
```

![Unser Decoder | XCept: beide lassen nach ab eine Lücke](../../../images/format/xcept-serial-csi-flash.png)

Links: unser Renderer; rechts: XCept. Eine Seite, die die Lücke nicht will, muss hinter dem
Steuerzeichen mit `APB` (`08`) einen Schritt zurückgehen. Keine der Korpusseiten benutzt diese
Steuerzeichen überhaupt, dies ist also eine Falle für Seiten, die heute geschrieben werden, keine in
historischen Seiten gefundene.

Das Orakelprogramm, das wir eingebunden haben, startet im **parallelen** Modus, in dem es gar keine
Zelle gibt; um serielles Verhalten zu vergleichen, muss der Teststrom mit `ESC 22 40` beginnen.
Echte Seiten wählen den Modus normalerweise selbst: mit `US 2F 41` oder `US 2F 43` am Anfang des
Seitenkörpers oder über die Merker `clear_screen` und `parallel_mode` des Servers (Kapitel 8).

## 4. Farben nach dem Zeichnen umdefinieren

Der erste der echten Unterschiede bei den Farben.

```
CT3, gelber Text (Farbpalette-Eintrag 19) .... dann ... 1F 26 20 1F 26 31 39 74 64 (Eintrag 19 := Orange)
```

![Unser Decoder | XCept: die vor der Umdefinition geschriebene Zeile](../../../images/format/xcept-baked-colors.png)

Echte Hardware hat eine Farbnachschlagetabelle: Die Zelle speichert "Farbe 19", und die
Anzeigehardware macht bei jedem Bild aus 19 einen RGB-Wert. Wird 19 umdefiniert, ändert sich
**jede** Zelle, die sie nutzt, auf einmal.

XCept wandelt die Farbe in RGB um, **wenn es das Zeichen zeichnet**, sodass vor der Umdefinition
gezeichnete Zellen ihre alte Farbe behalten (rechtes Bild, erste Zeile). Der danach gezeichnete
Text (zweite Zeile) ist in beiden orange.

Wir speichern den Farbpalette-Eintrag in der Zelle und schlagen ihn beim Rendern nach, wie die
Hardware. Eine Seite, die erst ihre Farbpalette definiert und dann zeichnet, sieht überall gleich
aus; eine Seite, die eine Farbe nach der Benutzung umdefiniert, sieht in XCept anders aus.

## 5. RPT nach einem Einzelumschalter

```
1D 61 12 43
```

SS3 zeigt das Byte `61` aus G3 (ein glattes Mosaikzeichen), und `RPT 3` soll wiederholen, was
gerade gezeichnet wurde.

![Unser Decoder | XCept: vier Mosaikzeichen gegen ein Mosaikzeichen und drei Buchstaben](../../../images/format/xcept-repeat-shifted.png)

Wir wiederholen das **Zeichen** (vier glatte Mosaikzeichen). XCept wiederholt das rohe Byte `61`
unter Verwendung des *aktuellen* GL-Satzes, sodass das erste Zeichen das Mosaikzeichen ist und die
drei Wiederholungen Buchstaben `a` sind. Der Standard sagt, das vorangehende grafische Zeichen
zu wiederholen. Eine Seite, die auf XCept sicher sein will, schreibt das Zeichen noch einmal, statt
RPT nach einem Einzelumschalter zu benutzen.

## 6. XCept begrenzt definierte Farben auf F0

Eine Farbkomponente von 4 Bit wird auf 8 Bit erweitert. Der volle Wert 15 sollte 255 ergeben. XCept
erzeugt `F0` (240).

![Unser Decoder | XCept: Weiß ist weiß, und hellgrau](../../../images/format/xcept-color-cap.png)

Beide Bilder zeigen dieselben zwei Farbfelder: Farbe 16, auf Weiß umdefiniert (der 4-Bit-Wert `F`
in allen Komponenten), und Farbe 17, die Rot bleibt. Links ist Weiß. Rechts ist das Weiß hellgrau
(240, 240, 240): Die Erweiterung des 4-Bit-Wertes in XCept erreicht nie 255. Das ist ein Fehler
dieses Decoders, kein Merkmal des Formats. Unser Vergleichswerkzeug nutzt deshalb eine Toleranz von
16 je Kanal.

## 7. XCept blinkt nicht

Alle Blinkmodi (`88`, die CSI-Modi, Blinken mit zunehmender und abnehmender Helligkeit) werden
gelesen und ignoriert: Der Text ist immer sichtbar. Unser Renderer erhält einen Zeitparameter: Bei
Zeit 0 ist alles "an" (das nutzt der Vergleich), sonst gelten die Phasen der Blinkmodi (Kapitel 5).
Auch die Windows-Portierung von XCept hat dieselbe Lücke. Wir haben deshalb keinen zweiten Decoder,
mit dem sich unser Blinktakt prüfen ließe; die Phasen sind aus dem Standard abgeleitet.

## 8. APA setzt die parallelen Attribute zurück

Im parallelen Modus wandert der Attributsatz mit dem Cursor, und **APA, APH und CS setzen ihn
zurück** (der Standard führt sie in seiner Tabelle der Rücksetzungen auf, und XCept tut dasselbe).
Die Wirkung überrascht Leute, die ein farbiges Wort schreiben, den Cursor positionieren und
erwarten, dass die Farbe weiterwirkt:

```
ESC 22 41  1F 41 41 81 "A"  1F 41 42 "B"
```

`A` ist rot; `B` ist weiß, weil das APA davor den Satz zurückgesetzt hat. Die neue Farbe muss nach
jedem APA erneut gesendet werden. (Im seriellen Modus gibt es keinen Satz und kein Zurücksetzen: Die
Marken liegen in den Zellen.)

## Was daraus folgt

Für Seitenautoren und für den Encoder des Editors ergibt die Tabelle den sicheren Stil:

- Den Attributmodus am Anfang einer Seite ausdrücklich wählen.
- Farben definieren, bevor man sie benutzt.
- RPT nicht nach SS2 oder SS3 benutzen.
- Nach seriellen CSI-Blinksteuerungen, die keine Lücke hinterlassen sollen, ein `APB` setzen.
- Nicht davon ausgehen, dass eine Format-Einheit den Bildschirm löscht.
- Ein APA und seine Attribute zusammen senden.

## Ausprobieren

Eine Seite vergleichen. Mit geholtem Korpus und gebautem Orakel:

```
node tools/compare.mjs --out /tmp/cmp .cache/corpus/bildschirmtext/data/0/a
```

schreibt für jede abweichende Seite ein Bild nebeneinander (unser Decoder | Orakel | Unterschied).
Die Bilder dieses Kapitels werden mit `node docs/images/format/make-oracle-images.mjs` neu erzeugt.
