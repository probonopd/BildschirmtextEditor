# Btx-Quiz: Fragen

Diese Datei ist die Quelle des Btx-Quiz auf Seite *1985#. `tools/docs-to-btx/quiz-site.mjs`
macht daraus die Btx-Seiten; die englische Fassung steht in `questions.md`.

Das Format ist bewusst einfach:

- Eine Gruppe beginnt mit `# Gruppe: Titel`. Der Titel steht im Menü der Leitseite und im Seitenkopf
  (höchstens 24 Zeichen).
- Eine Frage beginnt mit `## Frage: Kurzthema`. Das Kurzthema steht im Inhaltsverzeichnis, verrät aber die
  Antwort nicht (höchstens 24 Zeichen).
- Darunter steht der Fragetext als Absatz, dann drei oder vier Antworten als Liste. Die richtige
  Antwort trägt `[x]`, jede andere `[ ]`; genau eine ist richtig.
- Danach folgt die Erklärung als Absatz. Sie steht auf der Seite "Richtig!" und auf der Seite
  "Leider falsch". Ein Verweis wie `[^k1]` am Ende nennt die Quelle.
- Die Quelle steht als Fußnote `[^k1]: ...` in Kurzform (Verfasser, Titel, Jahr, Seite), und zwar so,
  wie das Geschichtskapitel dieselbe Quelle schon nennt (`docs/history`). Die Labels sind in der
  ganzen Datei eindeutig.
- Auf einer Btx-Seite gilt jede einzelne Ziffer von 0 bis 4 als Taste. Im Fragetext und in den
  Antworten stehen deshalb nur Zahlen mit mehreren Stellen oder Zahlwörter ("zwei"), nie eine
  einzelne Ziffer.

# Gruppe: Die Technik

## Frage: Das Raster

Aus wie vielen Zellen besteht der Bildschirm einer Btx-Seite?

- [ ] 32 Spalten und 16 Zeilen
- [ ] 80 Spalten und 25 Zeilen
- [x] 40 Spalten und 24 Zeilen
- [ ] 64 Spalten und 48 Zeilen

Der Decoder rechnet mit einem Raster aus 40 Spalten und 24 Zeilen; jede Zelle trägt ein Zeichen samt Attributen. Die erste und die letzte Zeile schreibt der Server selbst: oben den Anbieternamen, unten die Eingabezeile.

## Frage: Serielle Attribute

Was ist bei seriellen Attributen anders als bei parallelen?

- [ ] Sie gelten nur für die erste Zeile der Seite
- [ ] Sie brauchen ein zusätzliches Byte je Zeichen
- [x] Das Steuerzeichen belegt selbst eine Zelle

Ein serielles Attributzeichen steht im Text wie beim Teletext: Es belegt eine Zelle, die als Lücke bleibt, und wirkt von dort an nach rechts. Parallele Attribute belegen keine Zelle; sie gelten für alle danach geschriebenen Zeichen.

## Frage: Die Farbpalette

Wie viele Farben zeigt eine Btx-Seite gleichzeitig, und wie viele stehen zur Wahl?

- [x] 32 Farben aus einer Palette von 4.096
- [ ] 8 Farben aus einer Palette von 64
- [ ] 16 Farben aus einer Palette von 256
- [ ] 256 Farben aus 16 Millionen

Die Farbpalette hat 32 Einträge, jeder eine von 4.096 möglichen Farben (je vier Bit für Rot, Grün und Blau). Ein Farbsteuerzeichen wählt über eine der vier Farbtafeln zu je acht Farben einen Eintrag.[^k1]

[^k1]: Ziegler, Bildschirmtext (1984), S. 13

## Frage: Eigene Farben

Wie viele Paletteneinträge darf eine Seite selbst neu definieren?

- [ ] Alle 32
- [ ] Nur die ersten acht
- [x] Die Einträge 16 bis 31, also 16 Farben
- [ ] Keinen, die Farben sind fest

Die ersten 16 Einträge sind fest: die acht Grundfarben, ihre Halbtöne, Grau und Transparent. Die Einträge 16 bis 31 kann eine Seite neu definieren; von Haus aus wiederholen sie die ersten acht Farben.

## Frage: Eigene Zeichen

Was kann eine Seite mit DRCS, den frei definierbaren Zeichen, tun?

- [ ] Seiten im Decoder auf Dauer speichern
- [x] Eigene Zeichen laden und wie Text schreiben
- [ ] Die Telefonverbindung verschlüsseln
- [ ] Den Fernseher auf ein anderes Format umschalten

DRCS steht für "dynamically redefinable character set". Ein Satz fasst bis zu 94 Zeichen; Btx-Seiten nutzten sie für Logos, Schriften und Bilder aus vielen kleinen farbigen Kacheln.

## Frage: Blockmosaike

Wie ist ein Blockmosaik-Zeichen aufgebaut?

- [ ] Vier Quadranten in zwei Reihen
- [ ] Acht Felder in einer Reihe
- [x] Sechs Felder in zwei Spalten und drei Zeilen
- [ ] Sechzehn Punkte in vier mal vier

Jede Zelle ist in zwei Spalten und drei Zeilen geteilt: sechs kleine Blöcke, die einzeln an oder aus sind. Das ergibt 64 Kombinationen; die Blöcke heißen Sextanten.

## Frage: Seite wählen

Wie wählte man am Decoder eine Seite an?

- [ ] Die Seitennummer zwischen Raute und Stern tippen
- [ ] Den Seitennamen tippen und Return drücken
- [x] Die Seitennummer zwischen Stern und Raute tippen
- [ ] Die Nummer auf der Wählscheibe wählen

Man tippte Stern, die Seitennummer und Raute, zum Beispiel *30000#. Stern und Raute sind Tasten des Decoders; sie senden die Steuerzeichen INI und TER und gehören zu keiner Seite.[^k2]

[^k2]: Wikipedia (de), "Bildschirmtext"

## Frage: Die Raute

Was bewirkt die Taste # allein, ohne Nummer davor?

- [ ] Sie schaltet den Decoder ab
- [ ] Sie bestätigt eine Zahlung
- [x] Sie blättert zur nächsten Folgeseite
- [ ] Sie wählt die Telefonnummer neu

Der letzte Buchstabe einer Seitennummer bezeichnet die Folgeseite: a, b, c und so weiter. Ein einzelnes # springt zur nächsten; *# geht eine Seite zurück.

## Frage: Der Datenstrom

Was schickte der Server für eine Seite über die Leitung?

- [ ] Ein fertiges Bild von 480 mal 240 Punkten
- [x] Einen kurzen Strom aus Zeichen und Steuerzeichen
- [ ] Ein Faxbild der Seite
- [ ] Eine Folge von Fernsehbildern

Ein Bitmap von 480 mal 240 Punkten hätte bei 1.200 Baud Minuten gedauert. Gesendet wurden einige hundert Bytes: Text und Steuerzeichen, die der Decoder wie ein kleiner Interpreter nacheinander befolgte.

# Gruppe: Die Geschichte

## Frage: Ein Labor zieht um

Wohin zog 1975 das Forschungszentrum der britischen Post?

- [ ] Nach Dollis Hill in London
- [x] Nach Martlesham Heath in Suffolk
- [ ] Nach Darmstadt in Hessen
- [ ] Nach Cambridge

Das Forschungslabor der Post zog aus Dollis Hill im Nordwesten Londons auf die flache Heide von Martlesham Heath in Suffolk. Der Ort heißt heute Adastral Park.[^g1][^g2]

[^g1]: Wikipedia (en), "Post Office Research Station"

[^g2]: Wikipedia (en), "Adastral Park"

## Frage: Die Idee

Was war die Grundidee von Viewdata, dem britischen Vorbild des Btx?

- [ ] Seiten per Funk an alle Fernseher senden
- [ ] Das Telefonnetz durch Funk ersetzen
- [ ] Programme von Videokassetten abrufen
- [x] Seiten auf Abruf per Telefonleitung auf den Fernseher holen

Sam Fedida von der britischen Post wollte Daten aus einem Großrechner über die gewöhnliche Telefonleitung auf einen umgebauten Fernseher holen. Der Teletext dagegen wird gesendet und ist kostenlos zu empfangen.[^g3][^g4]

[^g3]: "A Short History of Prestel"

[^g4]: Wikipedia (en), "Prestel"

## Frage: Die Vorführung

Wer stellte Btx 1977 auf der Funkausstellung in Berlin der Öffentlichkeit praktisch vor?

- [ ] Christian Schwarz-Schilling
- [x] Kurt Gscheidle
- [ ] Eric Danke
- [ ] Sam Fedida

Bundespostminister Kurt Gscheidle stellte den Bildschirmtext 1977 auf der Internationalen Funkausstellung vor. Die Resonanz war überwältigend: 98 Prozent der befragten Messebesucher wollten das System später nutzen.[^g5]

[^g5]: Schönrich, Mit der Post in die Zukunft (2021)

## Frage: Das FTZ

In welcher Stadt saß das Fernmeldetechnische Zentralamt der Bundespost, das neue Dienste erprobte?

- [ ] In Bonn
- [ ] In Ulm
- [ ] In Hamburg
- [x] In Darmstadt

Das FTZ prüfte und ließ Telekommunikationsgeräte zu und erprobte neue Dienste der Post. Von 1980 bis 1983 lief hier der Btx-Probebetrieb.[^g6]

[^g6]: Wikipedia (de), "Fernmeldetechnisches Zentralamt"

[^g7]: Hill, Btx: Als Content noch Geld kostete (2002)

## Frage: Der Feldversuch

Wo lief ab 1980 der Feldversuch, mit dem Btx im Kleinen erprobt wurde?

- [ ] In Hamburg und München
- [x] In West-Berlin und im Raum Düsseldorf/Neuss
- [ ] In Darmstadt und Bonn
- [ ] In Ulm und Stuttgart

In beiden Regionen durften je 2.000 Privatleute mitmachen. Nordrhein-Westfalen und Berlin schufen dafür eigene Gesetze. [^g8][^g9]

[^g8]: Ziegler, Bildschirmtext (1984), S. 43

[^g9]: Deutscher Bundestag, Drucksache 9/404

## Frage: Die Zentrale

Wo stand die Leitzentrale des Btx, die alle Seiten in einer Original-Datenbank führte?

- [ ] In Düsseldorf
- [ ] In Darmstadt
- [x] In Ulm an der Donau
- [ ] In Bonn

Um die Leitzentrale lagen an rund 50 Orten örtliche Vermittlungsstellen. Sie brauchte einen Raum, in dem man bequem eine Turnhalle einrichten könnte, und führte alle Seiten zentral, damit keine verloren ging.[^g10][^g11]

[^g10]: Baums, Das große Buch zu Btx (1987), S. 16

[^g11]: Ziegler, Bildschirmtext (1984), S. 24 f.

## Frage: Der Start

Wann eröffnete Bundespostminister Schwarz-Schilling den Bildschirmtext mit einem symbolischen Knopfdruck?

- [ ] Im Mai 1980 in Düsseldorf
- [x] Anfang September 1983 auf der Funkausstellung in Berlin
- [ ] Im November 1984 in Hamburg
- [ ] Im Januar 1993 mit Datex-J

Auf der Internationalen Funkausstellung in Berlin drückte er den Startknopf. Bundesweit lief der Dienst zunächst nur im Übergangsbetrieb auf den alten Versuchsrechnern.[^g12][^g13]

[^g12]: Museum für Kommunikation Nürnberg

[^g13]: Ziegler, Bildschirmtext (1984), S. 23 f.

## Frage: Der Haspa-Hack

Was kostete der Abruf der Spendenseite des CCC bei jedem Aufruf?

- [ ] 0,97 DM
- [x] 9,97 DM
- [ ] 99,70 DM
- [ ] 1,97 DM

Im November 1984 rief ein CCC-Mitglied mit der Kennung der Hamburger Sparkasse die Seite des eigenen Clubs rund 13.500 Mal auf: etwa 135.000 DM, die man der Bank zurückgab.[^g14][^g15]

[^g14]: Borchers, 40 years ago (2024)

[^g15]: Randow, Ein Schlag gegen das System (1984)

## Frage: Datex-J

Im Januar 1993 bekam das überarbeitete Btx einen neuen Namen: Datex-J. Wofür steht das J?

- [ ] Jugend
- [ ] Justiz
- [x] Jedermann
- [ ] Jahresgebühr

Datex-J hieß "Datendienst für Jedermann" und rechnete nach Minuten ab; Kritiker nannten ihn "Datex-Jammer". Zu den Telefongebühren kamen 6 Pfennig je Minute.[^g7][^g16]

[^g16]: Computerwoche, 20.11.1992

## Frage: Das Ende

Wann stellte T-Online das klassische Btx ein?

- [ ] Mitte 1985
- [ ] Im Jahr 1995, als T-Online startete
- [ ] Gar nicht, es läuft bis heute
- [x] Zum Jahreswechsel 2001/2002

Fast alle Anbieter hatten ihre Inhalte ins Internet verlegt. Viele Banken betrieben ihre Angebote noch bis Mai 2007 auf der alten Btx-Technik.[^g7][^g17]

[^g17]: dpa, Pixel-Grafiken und tröpfelnde Daten: BTX startete vor 30 Jahren

# Gruppe: Die Geräte

## Frage: Das Modem

Wie hieß das Modem, das die Bundespost für Btx vorschrieb?

- [ ] MCT 26
- [x] DBT-03
- [ ] MUPID
- [ ] Bitel T 3210

Die Post schrieb ihr eigenes Modem vor, das an eine feste Hardware-Kennung gebunden war. In der Anschlussbox war die Telefonnummer der nächsten Vermittlungsstelle schon eingebrannt.[^d1][^d2]

[^d1]: Wikipedia (de), "Bildschirmtext"

[^d2]: Baums, Das große Buch zu Btx (1987), S. 53

## Frage: Die Geschwindigkeit

Mit welcher Geschwindigkeit übertrug das Modem DBT-03?

- [ ] 300 Bit/s in beide Richtungen
- [ ] 75 Bit/s zum Teilnehmer, 1.200 Bit/s zum Rechner
- [ ] 9.600 Bit/s in beide Richtungen
- [x] 1.200 Bit/s zum Teilnehmer, 75 Bit/s zum Rechner

Die Seiten kamen nach V.23 mit 1.200 Bit/s beim Teilnehmer an; die Eingaben gingen mit nur 75 Bit/s zurück. Das genügte, weil eine Seite nur aus einigen hundert Bytes besteht.[^d1]

## Frage: Der erste Decoder

Welche Firma aus Kronach stellte 1983 den ersten serienreifen CEPT-Decoder vor?

- [ ] Blaupunkt
- [ ] Siemens
- [x] Loewe Opta
- [ ] Valvo

Loewe zeigte den Decoder im Februar 1983 vor einem Online-Kongress in Düsseldorf. Er beherrschte den neuen europäischen CEPT-Standard, kostete 1.000 Mark und ein Farbfernseher mit eingebautem Decoder 3.500 Mark.[^d3]

[^d3]: Computerwoche, 11.2.1983

## Frage: Der Heimcomputer

Warum brauchte der Commodore 64 für Btx ein eigenes Decodermodul?

- [ ] Er hatte keinen Anschluss für einen Fernseher
- [ ] Er verstand die Tasten Stern und Raute nicht
- [x] Er konnte 480 mal 240 Punkte mit 32 aus 4.096 Farben nicht darstellen
- [ ] Er war zu langsam für das Telefonnetz

Das Siemens-Modul enthält einen eigenen Computer mit Motorola MC6803, 64 KB DRAM und 32 KB EPROM. Software-Decoder ließ die Post lange nicht zu; erst ab 1990 waren sie erlaubt, wenn das Bild ausgedruckt werden konnte.[^d4]

[^d4]: Steil, Commodore Bildschirmtext II Decoder Cartridge

## Frage: Öffentliche Geräte

Wer entwarf die öffentlichen Btx-Terminals von SEL, die vor allem in Banken standen?

- [ ] Dieter Rams
- [ ] Hartmut Esslinger
- [ ] Otl Aicher
- [x] Luigi Colani

Der Designer Luigi Colani entwarf die Terminals. Ein weiteres Gerät der Zeit war das Siemens-Telefon Bitel T 3210 von 1986, mit dem man Btx und Telefonie gleichzeitig nutzen konnte.[^d5]

[^d5]: Museum für Kommunikation Nürnberg
