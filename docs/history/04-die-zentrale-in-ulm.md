# Kapitel 4: Die Zentrale in Ulm

*Ein Raum so groß wie eine Turnhalle, eine Hierarchie aus Großrechnern und ein Zeitplan, der nicht hielt: der Maschinenraum des Bildschirmtextes.*

## IBM baut das Netz

Für den bundesweiten Dienst brauchte die Post mehr als die englischen Versuchsrechner. 1981 erhielt der US-Konzern IBM den Zuschlag für die Netzentwicklung, und die Bundespost beschloss, Btx im Herbst 1983 bundesweit einzuführen.[^1] Das Konzept des deutschen Netzes stammt nach einem zeitgenössischen Ratgeber von IBM und beruht auf einer "Rechner- und Datenbankhierarchie".[^2] Die deutsche Spezifikation wurde von einer kleinen britischen Firma, Systems Designers Ltd, im Auftrag von IBM Deutschland nach den Prestel-Vorgaben entwickelt.[^3] Den Auftrag zur Umsetzung erhielt IBM am 26. November 1981.[^20]

## Ulm an der Donau

Im Zentrum dieser Hierarchie stand die Btx-Leitzentrale in Ulm an der Donau. Sie brauchte, so Klaus Peter Ziegler 1984, einen Raum, in dem man bequem eine Turnhalle einrichten könnte; sie war das Kontrollzentrum des Dienstes und führte alle Btx-Seiten in einer zentralen Original-Datenbank, damit keine Seite verloren gehen konnte.[^4] Das "Große Buch zu Btx" von 1987 beschreibt es ähnlich: Die Leitzentrale in Ulm verwaltet den Datenbestand sämtlicher von den Anbietern eingegebenen Seiten; um sie herum sind an rund 50 Orten der Bundesrepublik örtliche Vermittlungsstellen aufgebaut, über die die Teilnehmer einer Region über das gewöhnliche Telefonnetz auf den Datenbestand zugreifen.[^5]

1983 bestanden die Leitzentrale in Ulm und Vermittlungsstellen in Düsseldorf, Hamburg, Frankfurt am Main, München und Stuttgart; geplant gewesen seien 150 Vermittlungsstellen.[^6] Ziegler nennt als Standorte regionaler Vermittlungsstellen "z. B." Frankfurt, Hamburg, Stuttgart und München.[^7]

Die Pressegesellschaft Ulm gab das Informationsblatt "Bildschirmtext aktuell" heraus. Ab April 1981 wollte die Post die Zahl der Leitseiten von 1.000 auf 1.500 erhöhen.[^16]

## Zwei Welten in einer Software

Die Systemsoftware gliederte sich nach dem "Großen Buch zu Btx" in zwei Teile: die Abwicklung der Teilnehmerfunktionen und einen Anbieterbereich mit einem Editor, in dem Anbieter ihre Seiten selbst einspielen und pflegen konnten.[^8] Das war neu für ein Postprodukt: Der Staat stellte nicht nur Leitungen bereit, sondern auch das Werkzeug, mit dem Dritte Seiten bauten. Der Seitenbestand wuchs rasch: Die Statistik der Post nannte im Februar 1986 gut 778.000 Btx-Seiten und rund 4.000 Anbieter.[^9] Wer als Anbieter mit eigenem Rechner arbeiten wollte, schloss sich über den nächstgelegenen Datex-P-Knoten an; der Teilnehmer bemerkte davon nichts.[^8]

## Drei Rechner pro Stadt

Jede regionale Vermittlungsstelle bestand aus drei verschiedenen Großrechnern: dem Teilnehmerrechner, dem Datenbankrechner und dem Verbundrechner. Über den Teilnehmerrechner war der "Teleleser" verbunden; dort lag ein Großteil der Seiten als Duplikat der Ulmer Originaldatenbank, so dass nur in Ausnahmefällen eine Seite aus Ulm nachgeholt werden musste.[^7] Für externe Anbieter mit eigenem Rechner, Banken, Versandhäuser oder Reiseunternehmen, lief die Anbindung über das Datex-P-Netz; sie lieferten Seiten dynamisch aus.[^8][^6] Über diesen Weg liefen später etwa Bank- und Versandhaus-Anwendungen.[^6]

Das Netzkonzept von 1981 sah ein bundesweites Netz von Btx-Zentren vor, die über Datex-P miteinander verbunden sind. Die Haushalte erreichen ihr örtliches Zentrum über das Telefonortsnetz und das Fernsprechwählnetz als billiges Zubringernetz, und Rechner von Informationsanbietern lassen sich als externe Computer an das öffentliche Btx-System anschließen, schon während des Feldversuchs.[^17][^18]

## Verspätung, Notlösung, Übergangsbetrieb

Im Frühjahr 1983 zeichnete sich ab, dass der Zeitplan wackelte. Am 1. April 1983 berichtete die Computerwoche, IBM Deutschland habe aus Sicherheitsgründen eine Verschiebung des Btx-Starts beantragt; zugleich verteidigte der Kolumnist IBM: Wenn Btx am Markt scheitere, sei das nicht IBMs Schuld.[^10] Rückblickend schrieb Ziegler 1984: Bundespost und IBM seien 1983 nicht wie zugesagt mit der Inbetriebnahme der neuen Zentralen fertig geworden, die bundesweite Einführung zur Funkausstellung 1983 sei "fast ins Wasser" gefallen.[^11]

Die Post half sich mit einer "Übergangslösung" auf den alten Versuchsrechnern. Mit ihr ließ sich der neue CEPT-Standard (hochauflösende Grafik) immerhin eingeschränkt verwirklichen; aus fünf deutschen Großstädten war die Zentrale im Ortstarif erreichbar, dank Standleitungen in die Zentrale Berlin; und bis Mai 1984 wurden zu den bestehenden 5.000 Anschlüssen des Feldversuchs weitere 5.000 im Bundesgebiet zugelassen.[^12] Erst 1984 komme die "richtige bundesweite Premiere", dann ohne Schranken; schon 1985 sollten praktisch alle Deutschen per Ortsgespräch Btx anwählen können, und wer kein Gerät besaß, sollte öffentliche Btx-Geräte nutzen, wie sie damals schon auf Flughäfen oder in Rathäusern standen.[^2] Wie fragil das war, zeigte die Funkausstellung selbst: Laut Computerwoche vom 16. September 1983 beruhten Darstellungsfehler auf der IFA auf dem fehlenden Leitungsprotokoll der Übergangslösung, nicht auf mangelnder Qualität der Decoder.[^13]

Die FAZ schrieb im Frühjahr 1983, die Bundespost sei von IBM enttäuscht; ein Kolumnist der Computerwoche hielt das für ein Gerücht und meinte, Btx-Projektleiter Eric Danke müsse wissen, dass komplexe Großaufträge selten glatt verlaufen.[^19]

## Ein Name lebt weiter

Das moderne Open-Source-Projekt "bildschirmtext" nennt seinen Server `neu-ulm.py`; er versucht, die ursprüngliche Architektur nachzubilden.[^14]

## Personen und Orte

| Name / Ort | Rolle | Kapitel |
|---|---|---|
| Ulm/Donau | Btx-Leitzentrale mit Original-Datenbank[^4] | 4 |
| Düsseldorf, Hamburg, Frankfurt, München, Stuttgart | Vermittlungsstellen 1983[^6] | 4 |
| IBM Deutschland | Entwicklung des Netzes, Zuschlag 1981[^1] | 4 |
| Systems Designers Ltd | Brit. Firma, Spezifikation im Auftrag von IBM Deutschland (nach einer Darstellung)[^3] | 4 |
| Klaus Peter Ziegler | Autor des Ravensburger Btx-Taschenbuchs 1984[^15] | 4 |
| Pressegesellschaft Ulm | Herausgeberin des Informationsblatts "Bildschirmtext aktuell"[^16] | 4 |
| Dieter Lazak | Siemens, beschrieb 1981 das Netzkonzept[^17] | 3, 4 |

## Quellen

[^1]: Museum für Kommunikation Nürnberg (Museumsstiftung Post und Telekommunikation), "Bildschirmtext, ein Videotex-System: Ein Netzwerk vor dem Internet" (Google Arts & Culture, Kuratorin Elke Schimanski), https://artsandculture.google.com/story/mwVROPu6jgAeLA, abgerufen 2026-12.

[^2]: Klaus Peter Ziegler, "Bildschirmtext. Ihr Fernsehgerät wird zum Computer" (Ravensburger Freizeit-Taschenbücher 174), Otto Maier Verlag, Ravensburg 1984 (ISBN 3-473-43174-5; Digitalisat: https://www.pagetable.com/docs/btx/books/Bildschirmtext.%20Ihr%20Fernsehgeraet%20wird%20zum%20Computer.pdf), S. 24.

[^3]: Wikipedia (en), "Bildschirmtext", https://en.wikipedia.org/wiki/Bildschirmtext (dort zitiert u. a. ETSI ETS 300 072 und Der Spiegel vom 13.3.1983), abgerufen 2026-12.

[^4]: Ziegler, Bildschirmtext (1984), S. 24 f.

[^5]: Jürgen Baums, "Das große Buch zu Btx", DATA BECKER, Düsseldorf 1987 (ISBN 3-89011-056-8; Digitalisat: https://www.pagetable.com/docs/btx/books/Das%20grosse%20Buch%20zu%20BTX.pdf), S. 16.

[^6]: Wikipedia (de), "Bildschirmtext", https://de.wikipedia.org/wiki/Bildschirmtext (dort zitiert u. a. Der Spiegel Nr. 32/1980), abgerufen 2026-12.

[^7]: Ziegler, Bildschirmtext (1984), S. 25.

[^8]: Baums, Das große Buch zu Btx (1987), S. 16 f.

[^9]: Martin Milwich und Albert Ruff, "Bildschirmtext erfolgreich einsetzen. Einsatzmöglichkeiten in Klein- und Mittelbetrieben", Kiehl Verlag, Ludwigshafen 1986 (ISBN 3-470-56741-3; Digitalisat: https://www.pagetable.com/docs/btx/books/Bildschirmtext%20erfolgreich%20einsetzen.pdf), S. 14.

[^10]: Kolumne zu IBM und Bundespost (Titel laut URL-Adresse: "btx aufschibm"), Computerwoche, 1.4.1983, https://www.computerwoche.de/article/2847561/btx-aufschibm.html, abgerufen 2026-12.

[^11]: Ziegler, Bildschirmtext (1984), S. 23.

[^12]: Ebd., S. 23 f.

[^13]: "Loewe behält die Nase vorn", Computerwoche, 16.9.1983, https://www.computerwoche.de/article/2855250/loewe-behaelt-die-nase-vorn.html, abgerufen 2026-12.

[^14]: GitHub, bildschirmtext/bildschirmtext (README; Maintainer Michael Steil), https://github.com/bildschirmtext/bildschirmtext, abgerufen 2026-12.

[^15]: Ziegler, Bildschirmtext (1984).

[^16]: "Leitlinien vom Top-Management selbst gesetzt: BTX bricht unaufhaltsam durch", Computerwoche, 3.4.1981, https://www.computerwoche.de/article/2876674/btx-bricht-unaufhaltsam-durch.html, abgerufen 2026-12.

[^17]: Dieter Lazak, "Bildschirmtext - die neue Dimension der Datenfernverarbeitung" (Teil I), Computerwoche, 20.3.1981, https://www.computerwoche.de/article/2875635/bildschirmtext-die-neue-dimension-der-datenfernverarbeitung.html, abgerufen 2026-12.

[^18]: Dieter Lazak, "Bildschirmtext - die neue Dimension der Datenfernverarbeitung" (Teil II), Computerwoche, 27.3.1981, https://www.computerwoche.de/article/2876032/bildschirmtext-die-neue-dimension-der-datenfernverarbeitung-teil-ii.html, abgerufen 2026-12.

[^19]: "Danke, Danke!", Computerwoche, 1.4.1983, https://www.computerwoche.de/article/2847563/danke-danke.html, abgerufen 2026-12.

[^20]: "Bildschirmtext (BTX)", Fernmeldeclub, https://www.fernmeldeclub.de/btx.html, abgerufen 2026-12.

---

[Zur Übersicht](README.md)
