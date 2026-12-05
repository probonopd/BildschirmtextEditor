# Sonderkapitel: Inhouse-Btx und die Bahn

*Ein Btx im Zug? Was im ICE tatsächlich fuhr, was geplant war und was bis heute offen ist.*

Kurzfassung vorab: Ein eigener "Btx-Rechner im Zug" im Sinne eines CEPT-Servers mit Funkanbindung ist nirgends belegt. Belegt ist etwas Bescheideneres: In den ICE-Serienzügen von 1991 stand ein Kommunikationsterminal, an dem sich Btx-Seiten der Bahn abrufen ließen, die "lokal zwischengespeichert" waren.[^1] Das ist ein Zwischenspeicher, kein Online-Zugang zum Btx-Netz. Die Geschichte drumherum ist trotzdem lehrreich, denn sie zeigt, wie Btx-Technik in geschlossene Systeme wanderte.

## Der Prototyp: InterCityExperimental, 1985

Der InterCityExperimental (ICE/V) wurde 1985 vorgestellt; die Entwicklung lag beim Bundesbahn-Zentralamt München, Siemens, AEG und BBC lieferten den elektrischen Teil, die Antriebsköpfe bauten Krupp, Henschel und Krauss-Maffei.[^2] Die Deutsche Bahn nennt in einem Faktenblatt von 2021 unter den Neuerungen "eine Datenübertragung im Zug per Glasfaserkabel" und "ein elektronisches Fahrgastinformationssystem"; Sitze im erhaltenen Mittelwagen sind zum Teil mit Displays dieses Systems ausgestattet.[^3] Die Bahn-Pressemappe zum 30-jährigen Jubiläum wiederholt das.[^4]

Mehr Einzelheiten nennt nur eine Quelle, gestützt auf einen Sonderband von Matthias Maier und Rüdiger Block (Eisenbahn-Kurier Special 21, 1991): Die Monitore wurden über Breitband-Koaxialkabel aus einem Zentralrechner im Messwagen gespeist. Sie zeigten Zug- und Wagennummer, Zuglauf, Sitzplatzreservierungen, Ankunftszeit, Anschlusszüge, die aktuelle Geschwindigkeit und Werbung der Bundesbahn. Hinzu kamen fünf Audiokanäle und ein Rufknopf für das Servicepersonal. "Zu den weiteren Angeboten zählten Bildschirmtext, Videoprogramme und Bordtelefone."[^5] Das ist der einzige gefundene Beleg für Btx im Prototyp. Wie der Bildschirmtext dort technisch ankam (Funk, Speicher, Testbetrieb), steht nirgends; es ist offen, ob echtes CEPT-Videotex oder nur ein Videosignal gemeint ist. Die Serie übernahm später "Audiomodule an allen und Videomodule an einigen Sitzplätzen"; Work&Ride-Großabteile und Telefone am Sitzplatz entfielen.[^6]

## Der Plan von 1988: Büro im Zug mit Unisys

Am 11. November 1988 meldete die Computerwoche aus Frankfurt, im Umfeld einer Fachausstellung des Verkehrsforums und der Bundesbahn: In den neuen ICE solle der Fahrgast "Bürokommunikation" betreiben können, nicht nur mit Portables. Die Hard- und Software für die Waggons werde von Unisys stammen; genannt werden Textverarbeitung, Tabellenkalkulation, Terminplanung, Grafik, Wörterbuch, Fahrplanauskunft, Telex und Telefax, auf Unisys-Office-Designer und System 28.[^7] Der Artikel stellt das ausdrücklich als Plan dar. In der gleichen Meldung heißt es, die Bundesbahn rücke zusammen mit der Bundespost Bildschirmtext für den Kundenservice stärker in den Vordergrund und wolle an 50 Intercity-Bahnhöfen öffentliche Btx-Geräte aufstellen; vom Zug-Btx ist dort keine Rede.[^7]

Beschrieben ist für die ICE-1-Serie nur ein Konferenzabteil in Wagen 9 mit Tisch, elektronischer Schreibmaschine, Faxgerät, Telefon und Steckdosen.[^8] Ein Artikel der Computerwoche zum Start des ICE vom 2. August 1991 erwähnt Unisys, Btx oder Bordsysteme nicht; er handelt nur vom Fahrkartenverkauf und dem Preissystem "ICE-PS '91" des Bonner Softwarehauses Gikom.[^9]

## Das Terminal im Gang, 1991

Im Serienzug gab es zwischen Telefonzelle und Toilette in den Erste-Klasse-Wagen der Reihe 801.8 ein Kommunikationsterminal mit Tastatur, bedienbar vom Gang aus. Man habe darüber "die BTX-Seiten der Bahn" aufrufen können, "die lokal zwischengespeichert wurden", und Nachrichten wie Beschwerden oder Bestellungen im Fan-Shop absetzen.[^1] Bei der Modernisierung entfielen "das Informationsterminal für Fahrplanauskünfte", die Telefonzellen und das Audio- und Videosystem.[^10] Ein Siemens-Patent von 2000 bestätigt den Kern aus anderer Richtung: In den ICE gebe es bereits Anzeigeeinheiten mit Zifferntastatur, bei deren Betätigung Informationen zu einem Thema angezeigt würden, abgelegt in einer statischen Datenquelle "beispielsweise einer CD-ROM".[^11] Zusammengenommen spricht das für ein Terminal mit festen, im Zug gespeicherten Seiten, nicht für eine Funkverbindung zum Btx. Das ist eine Schlussfolgerung aus zwei Quellen, keine Aussage einer von ihnen über Btx.

Für Sprache und Daten stützte sich der Zug auf das C-Netz: Zwei Telefonzellen und das Telefon im Konferenzabteil hingen über drei Hauptanschlüsse am Bundespost-Netz, Funkfeststationen und Leckkabel in den Tunneln der Neubaustrecken stellten die Verbindung her.[^12] Eine Datenverbindung für Btx wird dort nicht genannt.

## Btx der Bahn auf der Strecke und im Bahnhof

Das öffentliche Btx der Bahn gab es dagegen sicher. In der Sammlung des Projekts liegt die Seite *25800#: "Das Btx-Informations- und Dialog-Programm der Deutschen Bundesbahn", "rund um die Uhr, 24 Stunden am Tag", mit Menüpunkten wie Personenverkehr, Fahrplan, Kleingutverkehr, Reservierung und Bestellung sowie einer Weihnachts-Geschenkseite.[^13] Eine Atari-Zeitschrift nennt 1995 die DB-Seiten als oft abgerufen, zu 0,30 DM pro Minute.[^14] Mit dem Verkaufssystem Kurs '90 sollten Platzreservierung, Fahrausweisverkauf, Reisebüros und Fahrplanauskunft zusammenwachsen; dort waren auch Automaten und ein Verkauf per Bildschirmtext vorgesehen.[^15] Das Projekt lief auf Tandem-Rechnern und Siemens-PC-D-2-Terminals, die Fahrplanauskunft sollte zum Sommerfahrplan 1989 weitgehend stehen.[^16] Eine amerikanische Datenbank führt außerdem einen Fachaufsatz "Bildschirmtext als Kommunikationssystem zwischen Kunden und Verkehrsunternehmen" (englisch: "BTX (Interactive Viewdata) as a System for Communication between Customers and Transport Enterprises").[^17]

## Inhouse-Btx: der allgemeine Rahmen

"Inhouse" hieß: ein Unternehmen betreibt CEPT-Videotex auf eigenem Rechner, mit Btx-Terminals, ohne die Post-Zentrale. Die Computerwoche dokumentiert das Angebot der ersten Jahre:

- IBM bot ab Februar 1982 die Serie/1 an, als Inhouse-System und/oder externen Rechner, bis zu 16 Fernseher, etwa 200.000 DM; das "Inhouse-Informations-System" kostete als Einmallizenz etwa 30.000 DM.[^18]
- Im Dezember 1982 beschrieb die Hamburger Tele-Dataservice mit "Btx-KOS" auf einer Digital VAX 11/730 die Wahl zwischen "outhouse" (Rechenzentrum stellt den externen Rechner) und "inhouse" (eigener Rechner, direkter Zugriff auch über die Nebenstellenanlage).[^19]
- Dornier (Friedrichshafen) bot im September 1983 CEPT-fähige Btx-Zentralen für Inhouse-Systeme oder als externen Rechner an: bis zu 96 gleichzeitige Anschlüsse, X.25-Anbindung, Anschluss über Standleitung oder Nebenstellenanlage.[^20]
- Siemens stellte im April 1984 seine BS2000-Btx-Software vor; Inhouse-Systeme liefen mit Btx-Terminals unabhängig von Btx-Zentralen, auch kombiniert mit externen Rechnern.[^21]
- Nixdorf stellte im Februar 1984 auf dem Online-Kongress sein Btx-System vor: Btx-Funktionen sind von den Monitorfunktionen getrennt, Anwendungen lassen sich in Assembler, Cobol, CPG oder PL/I schreiben, das System XTAM läuft entkoppelt vom Betriebssystem Nidos/VSE und beherrscht Vollduplex-Protokolle über HDLC; das Paket NBTX übernimmt Btx-Seiten per BSC- oder RJE-Prozedur in eine VSAM-Übergabedatei.[^24]
- Im Juni 1989 entwickelte Nixdorf gemeinsam mit der Pharmacia Arzneimittel GmbH (Ratingen) eine Lösung, Daten zwischen Rechnern zum Ortstarif über Btx zu übertragen: Für ein Außendienst-Informationssystem verband ein Server das Nixdorf-Quattro-System der Pharmacia mit dem externen Btx-Rechner, der keine Btx-Seiten speicherte; die Post lieferte nur den Übertragungsweg, übertragen wurden nur Nettodaten, die Antwortzeit lag bei 11 bis 17 Sekunden pro Seite.[^25]

Eine eigene Monografie dazu nennt der hbz-Verbund: "Bildschirmtext-Inhouse-Systeme. Nutzungsmöglichkeiten u. Wirtschaftlichkeit" (Sachon, Bad Wörishofen 1985, 135 S.).[^22] Der ICE-Fall passt in dieses Muster nur als Analogie: ein geschlossener Speicher mit Btx-Seiten und Terminal. Ein Hersteller (Siemens, AEG, SEL, Philips, Loewe) ist für das Terminal nicht bekannt.

## Was bleibt offen

Das Kapitel endet daher mit mehr Fragen als Antworten (Liste unten). Sicher ist: ICE/V und ICE 1 hatten ein elektronisches Fahrgastinformationssystem mit Monitoren; für den Prototyp wird Bildschirmtext erwähnt; die Serie hatte ein Terminal mit zwischengespeicherten Bahn-Btx-Seiten; ein onboard-Btx-Server mit Funk- oder Satellitenzugang ist nicht bekannt.

## Personen und Orte

| Name / Ort | Rolle | Quelle |
|---|---|---|
| Bundesbahn-Zentralamt München | Federführung bei der Entwicklung des InterCityExperimental[^2] | [^2] |
| Bundesbahn-Zentralamt Minden | Heute DB Systemtechnik; Standort des erhaltenen ICE/V[^3] | DB-Faktenblatt |
| Unisys | Vorgesehener Lieferant der Büro-Hard- und Software für ICE-Waggons (Plan 1988)[^7] | Computerwoche |
| Siemens, AEG, BBC | Elektrik des ICE/V[^2] | [^2] |
| Tandem, Siemens PC-D 2 | Rechner und Terminals des Vertriebssystems Kurs '90[^16] | Computerwoche |
| Gikom (Bonn) | Preissystem ICE-PS '91[^9] | Computerwoche |
| Nixdorf (Paderborn) | Btx-Systempaket NBTX/XTAM (1984), Btx-Rechnerkopplung mit Pharmacia (1989)[^24][^25] | Computerwoche |
| Tele-Dataservice (Hamburg), IBM, Dornier, Siemens | Anbieter von Inhouse-Btx-Systemen 1981-1984[^18][^19][^20][^21] | Computerwoche |

## Offene Fragen

1. Gab es im ICE/V 1985 bis 1988 einen Versuchsbetrieb mit Bildschirmtext, und über welche Verbindung (Funk, Zugspeicher, Videosignal)? Beleg bisher nur ein Satz einer Darstellung mit Verweis auf Maier/Block (1991).[^5]
2. Welcher Hersteller baute das Gangterminal der Wagen 801.8, und wie wurden die zwischengespeicherten Seiten aktualisiert? Der Satz steht dort ohne Einzelnachweis in unmittelbarer Nähe.[^1] Eine Webseite für ICE-Fans nennt dagegen Wagen 9 (803) als Standort; das ließ sich nicht bestätigen.[^23]
3. Wurde der Unisys-Plan von 1988 gebaut oder durch Konferenzabteil und Terminal ersetzt?[^7][^8]
4. Waren die Seiten CEPT-Videotex (ETS 300 072) oder ein eigenes Format? Offen.
5. Wann wurde das Terminal abgeschaltet? Nur "bei der Modernisierung" belegt, ohne Jahr.[^10]
6. Bundesbahn-Btx: Start, Anbieter-Rechner und Hersteller des *25800#-Programms sind nicht bekannt; Kurs '90 deckt nur den Verkauf ab.[^13][^15]
7. Fachaufsätze in Die Bundesbahn und ETR zu Fahrgastinformation und Btx: siehe `docs/wanted-documents.md`, Abschnitt "Bahn und Inhouse-Btx".

## Quellen

[^1]: Wikipedia (de), "ICE 1", Abschnitt zu den Erste-Klasse-Wagen der Baureihe 801.8, https://de.wikipedia.org/wiki/ICE_1, abgerufen 2026-12-05. Der Satz über das Terminal hat dort keinen eigenen Einzelnachweis; der benachbarte Beleg ist Horst J. Obermayer, "Die Serienfahrzeuge des InterCityExpress", Eisenbahn-Journal special 1/91 (Merker), ohne Seitenangabe gesehen.

[^2]: Wikipedia (de), "InterCityExperimental", https://de.wikipedia.org/wiki/InterCityExperimental, abgerufen 2026-12-05 (Abschnitte zur Entwicklung; dort u. a. Heinz Kurz, Eisenbahn-Kurier 403, April 2006; ETR 34 (1985), Heft 7/8, S. 618-620).

[^3]: Deutsche Bahn AG, Faktenblatt "Der Urahn der ICE-Flotte" (ICE/V bei der DB Systemtechnik in Minden), Stand April 2021, https://www.deutschebahn.com/resource/blob/7032798/f3a329d567484722f36885aace613271/Faktenblatt-ICE-V-data.pdf, abgerufen 2026-12-05.

[^4]: Deutsche Bahn AG, "Der Vorläufer", Medienpaket 30 Jahre ICE, https://www.deutschebahn.com/de/presse/suche_Medienpakete/30-Jahre-ICE/Der-Vorlaeufer, abgerufen 2026-12-05.

[^5]: Wikipedia (de), "InterCityExperimental", Abschnitt zur Innenausstattung (Fahrgastinformationssystem), https://de.wikipedia.org/wiki/InterCityExperimental, abgerufen 2026-12-05; Beleg dort: Matthias Maier, Rüdiger Block, "ICE. InterCity Experimental. InterCity Express", Eisenbahn-Kurier Special 21 (Hochgeschwindigkeitsverkehr), 1991, S. 58-67 (Primärquelle nicht gelesen).

[^6]: Wikipedia (de), "InterCityExperimental", Abschnitt zur Übernahme in die Serie, abgerufen 2026-12-05 (dort Belege u. a. Riechers, Krische).

[^7]: (sch), "Neue Lösung auf der Basis von Tandem-Rechnern und Siemens-PCs: Bahn will offenen Rechner-Verbund schaffen", Computerwoche Nr. 46, 11.11.1988, Frankfurt, https://www.computerwoche.de/article/2795845/bahn-will-offenen-rechner-verbund-schaffen.html, abgerufen 2026-12-05.

[^8]: Wikipedia (de), "ICE 1", Abschnitt Servicewagen (Baureihe 803) mit Konferenzabteil, https://de.wikipedia.org/wiki/ICE_1, abgerufen 2026-12-05.

[^9]: "Gikom-Software bucht Tickets für den ICE", Computerwoche, 2.8.1991 (Bonn, pi), https://computerwoche.de/article/2844367/gikom-software-bucht-tickets-fuer-den-ice.html, abgerufen 2026-12-05.

[^10]: Wikipedia (de), "ICE 1", Abschnitt Modernisierung, https://de.wikipedia.org/wiki/ICE_1, abgerufen 2026-12-05.

[^11]: Siemens AG, Europäische Patentanmeldung EP 1 035 532 A1, "Vorrichtung zur Anzeige von Informationsdaten", Anmeldetag 28.2.2000, Priorität DE 19910612 vom 10.3.1999, Absatz [0002], https://data.epo.org/publication-server/rest/v1.2/patents/EP1035532NWA1/document.pdf, abgerufen 2026-12-05.

[^12]: Wikipedia (de), "ICE 1", Abschnitt Telefon im Zug (C-Netz, Funkfeststationen, Eurosignal), https://de.wikipedia.org/wiki/ICE_1, abgerufen 2026-12-05 (dort Belege, darunter "Telefonieren im ICE mit Telekarten", Die Deutsche Bahn Nr. 11, 1993, S. 940 f.).

[^13]: Korpus des GitHub-Projekts bildschirmtext/bildschirmtext, Seite hist/12/25800/a (Seitennummer *25800#; auch hist/10 und hist/11), lokal geprüft 2026-12-05 unter `.cache/corpus/bildschirmtext/data/hist/12/25800/`; der Seitentext wurde aus der CEPT-Datei gelesen. Erfassungsdatum unbelegt. Projekt: https://github.com/bildschirmtext/bildschirmtext

[^14]: "Bildschirmtext BTX im Überblick", Atari Inside 6/1995, https://www.stcarchiv.de/index.php/atari-inside/1995/06/btx, abgerufen 2026-12-05.

[^15]: Wikipedia (de), "Kurs 90", https://de.wikipedia.org/wiki/Kurs_90, abgerufen 2026-12-05 (dort Belege u. a. Fritz Timm, "KURS '90", Die Bundesbahn 10/1988, S. 913-916; Timm in ETR 36, Nr. 9, S. 593-598; Handelsblatt 16.12.1987, S. 17).

[^16]: "Bundesbahn fährt mit Tandem auf Kurs 90", Computerwoche, 18.12.1987, https://www.computerwoche.de/article/2815295/bundesbahn-faehrt-mit-tandem-auf-kurs-90.html, abgerufen 2026-12-05.

[^17]: TRID (Transportation Research Board), Eintrag 218268, "BTX (INTERACTIVE VIEWDATA) AS A SYSTEM FOR COMMUNICATION BETWEEN CUSTOMERS AND TRANSPORT ENTERPRISES", https://trid.trb.org/View/218268; nur der Titel (und der deutsche Titel) war in einer Suchmaschinenvorschau lesbar, die Seite selbst nicht abrufbar.

[^18]: "Kopplung zwischen eigenem Rechner und DBP-Service: IBM-Mini/1 sorgt für Btx-Total", Computerwoche, 30.10.1981 (Stuttgart), https://www.computerwoche.de/article/2884214/ibm-mini-1-sorgt-fuer-btx-total.html, abgerufen 2026-12-05.

[^19]: "Rechenzentrum hilft bei ersten Gehversuchen: Btx-Rechnerverbund 'outhouse or inhouse'", Computerwoche, 10.12.1982, https://www.computerwoche.de/article/2872279/btx-rechnerverbund-outhouse-or-inhouse.html, abgerufen 2026-12-05.

[^20]: "Dornier bringt eigene Btx-Zentrale", Computerwoche, 16.9.1983, https://www.computerwoche.de/article/2855053/dornier-bringt-eigene-btx-zentrale.html, abgerufen 2026-12-05.

[^21]: "Für alle Rechner unter BS2000: Siemens-Btx-Software mit neuen Protokollen", Computerwoche, 19.4.1984, https://www.computerwoche.de/article/2831860/siemens-btx-software-mit-neuen-protokollen.html, abgerufen 2026-12-05.

[^22]: lobid.org (hbz-Verbunddaten), "Bildschirmtext-Inhouse-Systeme. Nutzungsmöglichkeiten u. Wirtschaftlichkeit", Sachon, Bad Wörishofen 1985, 135 S., ISBN 3-923493-21-5, hbz HT002133793, OCLC 74684445, https://lobid.org/resources/990007955330206441, abgerufen 2026-12-05.

[^23]: ICE-Fansite, "ICE 1 - das Fahrgastinformationssystem", https://www.ice-fansite.com/index.php/ice-baureihen/ice-1/23-ice-1-das-fahrgastinformationssystem; nur als Suchtreffer mit Inhaltszusammenfassung gesehen, Seite bei Abruf nicht erreichbar; Angaben ungeprüft.

[^24]: "Online '84: Reges Interesse und abwartende Haltung schließen sich nicht aus: Btx-Akzeptanz Abfallprodukt des PC-Einsatzes", Computerwoche, 24.2.1984, https://www.computerwoche.de/a/btx-akzeptanz-abfallprodukt-des-pc-einsatzes,1172854, abgerufen 2026-12.

[^25]: "Nixdorf macht Btx Beine", Computerwoche, 30.6.1989, https://www.computerwoche.de/article/2772623/nixdorf-macht-btx-beine.html, abgerufen 2026-12.

---

[Zur Übersicht](README.md)
