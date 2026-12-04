# Kapitel 10: Die Wiederbelebung

*Ein Decoder aus Erlangen, ein Server namens neu-ulm.py und ein Vortrag auf der FOSDEM: wie Bildschirmtext als Hobby und Forschungsgegenstand zurückkam.*

## Erlangen, 1992-1993: Der Decoder, der überlebte

Die vielleicht schönste Verbindung zwischen der Btx-Zeit und heute liegt in einer Copyright-Zeile. Das moderne Open-Source-Projekt "btx_decoder" beruht auf der Decoderlogik der BSD-lizenzierten Software "XCept 2.1" von 1995; im Quelltext steht: "Copyright (c) 1992, 1993 Arno Augustin, Frank Hoering, University of Erlangen-Nuremberg, Germany."[^1] Zwei Autoren, deren Funktion die gelesene README nicht nennt, schrieben also an der Universität Erlangen-Nürnberg, in den Jahren vor dem Datex-J-Start (Kapitel 9), einen Decoder für den CEPT-Datenstrom.[^1] Wer die Autoren waren und wie XCept an der Universität entstand, haben die gelesenen Quellen nicht ergeben; die Zuordnung zu einem Institut ist unbelegt. Die Lizenz verlangt unter anderem einen Hinweis auf die Universität Erlangen-Nürnberg in Werbematerial.[^1]

Dass ein solcher Decoder möglich wurde, hatte mit der Politik zu tun: Die Post erlaubte erst 1990 Software-Decoder, wenn der Bildschirminhalt ausgedruckt werden konnte.[^2] 1991 erschienen erste Btx-Decoder für Windows 3.0.[^3] Die Koordinaten von Erlangen stehen in der Ortsliste (orte.md).[^4]

## Michael Steil und das GitHub-Projekt

Das Projekt "bildschirmtext" auf GitHub will den Dienst von 1983 bis 2001 wieder verfügbar machen. Es enthält Server-Software für vorhandene Terminals, eine Sammlung historischer Btx-Seiten, neue Inhalte und Werkzeuge für CEPT-Dateien; Maintainer ist Michael Steil.[^5] Der Server `neu-ulm.py` ist in Python 3 geschrieben, liefert Seiten, regelt Navigation und Eingabe, verwaltet Nutzer und Anmeldungen und bietet einen Mitteilungsdienst; er ist unter der MIT-Lizenz veröffentlicht.[^5] Die meisten historischen Seiten stammen aus einem Dump des Amiga-BTX-Decoders; das Projekt verlinkt Software-Decoder für MS-DOS, Windows 3.x, klassisches Mac OS, Amiga und C64.[^5] Als verwandte Projekte nennt die README Philipp Maier (Bildschirmtrix), Norbert Kehrer (Javascript BTX Server), Anna Christina Naß (Retrotext) und Christian Berger (btx_modem).[^5]

Steils Blog pagetable.com widmet sich der Hardware: Am 17. Mai 2019 beschrieb er das Commodore-Decodermodul (Universal Btx Decoder, ein Siemens-Produkt) mit seinem MC6803-Prozessor und dem eigenen Videohardware-Gate-Array; die Mitteilung verlinkt auf das Projekt und eine CEPT-Dokumentation.[^2] Der Decoder von Erlangen taucht modernisiert wieder auf: Die btx_decoder-README nennt Steil als Autor der Modernisierung und der macOS-Oberfläche; Frontends gibt es für macOS, iOS und SDL (Linux).[^1]

Der Server versucht, die Architektur des Originals zu treffen: Historische Seiten-Dumps wurden in ihre Bestandteile zerlegt (Palette, Include, Text sowie Kopf- und Fußzeile der Post), die der Server zur Laufzeit wieder zusammensetzt.[^5] Der Hinweis der README, dass die Dumps aus verschiedenen Epochen stammen und daher unterschiedlichen Post-Code enthalten können, erinnert daran, wie sehr sich das System zwischen 1980 und 2001 verändert hat.[^5]

## 36C3: Btx am Telefon

Im Jahr 2019 stand Btx auf dem Chaos Communication Congress (36C3) wieder auf dem Programm: Im Vintage-Computing-Assembly bot Casandro (Benutzername im 36C3-Wiki) Bildschirmtext an. Besucher konnten ein Btx-Terminal über das Eventphone-Netz anschließen (Rufnummer 0190), per TCP/IP auf Port 20000 verbinden oder den Software-Decoder nutzen; die Startseite war *3603#, die "Horsenburger Teletext Art Gallery" lag auf *2#.[^6] Der CCC, der den Dienst 1984 mit dem Haspa-Hack berühmt gemacht hatte (Kapitel 6), hatte damit symbolisch den Kreis geschlossen.[^7]

## FOSDEM 2025: Hans Hübner

Am Sonntag, dem 2. Februar 2025, sprach Hans Hübner im Retrocomputing-Track der FOSDEM (Raum UB4.136, 13:25 bis 13:45 Uhr) über "Bildschirmtext - Reenacting an ancient communication system using JavaScript and Common Lisp". Er erklärte, wie der Dienst organisiert war, wie Anbieter Inhalte einspielten und wie Nutzer zugriffen, und stellte seinen eigenen Nachbau vor: ein Btx-Terminal-Emulator in JavaScript und ein zentrales Dienstsystem in Common Lisp, teilweise auf Basis erhaltener Datendateien des Chaos Computer Clubs.[^8] Zum Zeitpunkt der Recherche lagen Video und Untertitel auf den FOSDEM-Servern vor; die Dateien wurden hier nicht angesehen, es wird nur die Ankündigung zitiert.[^8]

## Was bleibt

Die Wiederbelebung stützt sich auf erhaltene Originale: Die historischen Seiten im GitHub-Projekt stammen größtenteils aus einem Dump des Amiga-BTX-Decoders,[^5] und die Decoderlogik aus einem Programm von 1992/93.[^1] Wer nach der Geschichte von Btx sucht, findet sie dort, wo sie begann: bei Menschen, die Seiten gestaltet, Decoder gebaut und Server betrieben haben.

## Personen und Orte

| Name / Ort | Rolle | Kapitel |
|---|---|---|
| Arno Augustin, Frank Hoering | Autoren von XCept (Copyright 1992/1993, Univ. Erlangen-Nürnberg)[^1] | 10 |
| Michael Steil | Maintainer "bildschirmtext", Modernisierung des Decoders, pagetable.com[^5][^1] | 7, 10 |
| Philipp Maier, Norbert Kehrer, Anna Christina Naß, Christian Berger | Verwandte Projekte[^5] | 10 |
| Casandro | Btx-Angebot beim 36C3 (2019)[^6] | 10 |
| Hans Hübner | FOSDEM-Vortrag 2.2.2025[^8] | 10 |
| Erlangen | Herkunft des XCept-Decoders[^1] | 10 |

## Quellen

[^1]: GitHub, bildschirmtext/btx_decoder (README), https://github.com/bildschirmtext/btx_decoder, abgerufen 2026-12.

[^2]: Michael Steil, "Commodore Bildschirmtext II Decoder Cartridge", pagetable.com, 17.5.2019, https://www.pagetable.com/?p=1310, abgerufen 2026-12.

[^3]: Jürgen Hill, "Btx: Als Content noch Geld kostete", Computerwoche, 7.1.2002, https://www.computerwoche.de/article/2640911/btx-als-content-noch-geld-kostete.html, abgerufen 2026-12.

[^4]: Wikipedia (en), Koordinaten per MediaWiki-API-Abfrage (https://en.wikipedia.org/w/api.php?action=query&prop=coordinates ...) zu Bonn, Darmstadt, Dollis Hill, Düsseldorf, Erlangen, Graz, Hamburg, Kronach, Neuss, Ulm, Berlin, Berlin Radio Tower, Messe Berlin, Martlesham Heath, Vienna, Hildesheim, Cologne, Frankfurt, Munich, Stuttgart, Offenbach am Main, Brussels, London, Neu-Ulm; abgerufen 2026-12.

[^5]: GitHub, bildschirmtext/bildschirmtext (README; Maintainer Michael Steil), https://github.com/bildschirmtext/bildschirmtext, abgerufen 2026-12.

[^6]: 36C3 Wiki, "Projects:Bildschirmtext" (archiviert, letzte Änderung 28.12.2019), https://events.ccc.de/congress/2019/wiki/index.php/Projects:Bildschirmtext, abgerufen 2026-12.

[^7]: Wikipedia (de), "Chaos Computer Club", https://de.wikipedia.org/wiki/Chaos_Computer_Club (dort zitiert u. a. ZDF heute journal zum Btx-Hack), abgerufen 2026-12.

[^8]: FOSDEM 2025, Retrocomputing-Track, "Bildschirmtext - Reeenacting an ancient communication system using Javascript and Common Lisp" (Hans Hübner, 2.2.2025, Raum UB4.136), https://archive.fosdem.org/2025/schedule/event/fosdem-2025-4783-bildschirmtext-reeenacting-an-ancient-communication-system-using-javascript-and-common-lisp/, abgerufen 2026-12.

---

[Zur Übersicht](README.md)
