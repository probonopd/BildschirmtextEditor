# Special Chapter: Inhouse Btx and the Railway

*Btx on a train? What actually ran in the ICE, what was planned, and what remains open to this day.*

Summary up front: A dedicated "Btx computer on the train", in the sense of a CEPT server with a radio link, is not documented anywhere. Something more modest is documented: the series-production ICE trains of 1991 had a communication terminal at which Btx pages of the railway could be retrieved that were "locally cached".[^1] That is a cache, not an online connection to the Btx network. The surrounding story is instructive nonetheless, because it shows how Btx technology migrated into closed systems.

## The Prototype: InterCityExperimental, 1985

The InterCityExperimental (ICE/V) was presented in 1985; development was led by the Bundesbahn-Zentralamt München, Siemens, AEG and BBC supplied the electrical parts, and Krupp, Henschel and Krauss-Maffei built the power cars.[^2] In a fact sheet of 2021, the Deutsche Bahn lists among the innovations "a data transmission in the train via fiber-optic cable" and "an electronic passenger information system"; some seats in the preserved middle car are equipped with displays of this system.[^3] The Bahn press kit for the 30th anniversary repeats this.[^4]

More details are given only by one source, based on a special volume by Matthias Maier and Rüdiger Block (Eisenbahn-Kurier Special 21, 1991): The monitors were fed via broadband coaxial cable from a central computer in the measuring car. They showed train and car number, route, seat reservations, arrival time, connecting trains, the current speed and advertising of the Bundesbahn. In addition there were five audio channels and a call button for the service staff. "Further offerings included Bildschirmtext, video programs and on-board telephones."[^5] This is the only evidence found for Btx in the prototype. How the Bildschirmtext technically got there (radio, storage, test operation) is stated nowhere; it is open whether real CEPT videotex or merely a video signal is meant. The series later adopted "audio modules at all and video modules at some seats"; Work&Ride large compartments and telephones at the seat were dropped.[^6]

## The 1988 Plan: Office on the Train with Unisys

On November 11, 1988, Computerwoche reported from Frankfurt, in the context of a trade exhibition of the Verkehrsforum and the Bundesbahn: In the new ICE, the passenger was to be able to do "office communication", not only with portables. The hardware and software for the cars would come from Unisys; word processing, spreadsheet, scheduling, graphics, dictionary, timetable information, telex and telefax are mentioned, on Unisys Office Designer and System 28.[^7] The article explicitly presents this as a plan. The same report says that the Bundesbahn, together with the Bundespost, was putting Bildschirmtext for customer service more in the foreground and wanted to set up public Btx devices at 50 Intercity stations; train Btx is not mentioned there.[^7]

For the ICE 1 series, only a conference compartment in car 9 with a table, electronic typewriter, fax machine, telephone and power outlets.[^8] A Computerwoche article on the start of the ICE of August 2, 1991 mentions neither Unisys, Btx nor on-board systems; it deals only with ticket sales and the pricing system "ICE-PS '91" of the Bonn software house Gikom.[^9]

## The Terminal in the Aisle, 1991

In the series-production train, there was a communication terminal with a keyboard between the telephone booth and the toilet in the first-class cars of class 801.8, operable from the aisle. Via it, one could call up "the BTX pages of the Bahn" that "were cached locally", and send messages such as complaints or orders in the fan shop.[^1] During the modernization, "the information terminal for timetable information", the telephone booths and the audio and video system were dropped.[^10] A Siemens patent of 2000 confirms the core from another direction: the ICE already has display units with a numeric keypad, on whose operation information on a topic is displayed, stored in a static data source "for example a CD-ROM".[^11] Taken together, this points to a terminal with fixed pages stored on the train, not to a radio link to Btx. This is a conclusion from two sources, not a statement by either of them about Btx.

For voice and data, the train relied on the C-Netz: two telephone booths and the telephone in the conference compartment were connected to the Bundespost network via three main lines; fixed radio stations and leaky feeder cables in the tunnels of the new lines provided the connection.[^12] A data connection for Btx is not mentioned there.

## The Railway's Btx on the Line and in the Station

The public Btx of the railway, on the other hand, certainly existed. The project's collection holds the page *25800#: "Das Btx-Informations- und Dialog-Programm der Deutschen Bundesbahn" (the Btx information and dialog program of the Deutsche Bundesbahn), "around the clock, 24 hours a day", with menu items such as passenger transport, timetable, small freight, reservation and ordering, and a Christmas gift page.[^13] An Atari magazine names the DB pages in 1995 as frequently retrieved, at 0.30 DM per minute.[^14] With the sales system Kurs '90, seat reservation, ticket sales, travel agencies and timetable information were to grow together; machines and sales by Bildschirmtext were also planned there.[^15] The project ran on Tandem computers and Siemens PC-D 2 terminals, and the timetable information was to be largely in place by the summer timetable of 1989.[^16] An American database also lists a paper "Bildschirmtext als Kommunikationssystem zwischen Kunden und Verkehrsunternehmen" (English: "BTX (Interactive Viewdata) as a System for Communication between Customers and Transport Enterprises").[^17]

## Inhouse Btx: The General Framework

"Inhouse" meant: a company operates CEPT videotex on its own computer, with Btx terminals, without the Post's central. Computerwoche documents the offerings of the first years:

- From February 1982, IBM offered the Serie/1, as an inhouse system and/or external computer, up to 16 television sets, about 200,000 DM; the "Inhouse-Informations-System" cost about 30,000 DM as a one-time license.[^18]
- In December 1982, the Hamburg company Tele-Dataservice described, with "Btx-KOS" on a Digital VAX 11/730, the choice between "outhouse" (the computing center provides the external computer) and "inhouse" (own computer, direct access also via the PBX).[^19]
- In September 1983, Dornier (Friedrichshafen) offered CEPT-capable Btx centers for inhouse systems or as an external computer: up to 96 simultaneous connections, X.25 connection, connection via leased line or PBX.[^20]
- In April 1984, Siemens presented its BS2000 Btx software; inhouse systems ran with Btx terminals independently of Btx centers, also combined with external computers.[^21]
- In February 1984, Nixdorf presented its Btx system at the Online congress: Btx functions are separated from monitor functions, applications can be written in Assembler, Cobol, CPG or PL/I, the system XTAM runs decoupled from the operating system Nidos/VSE and supports full-duplex protocols over HDLC; the package NBTX transfers Btx pages via BSC or RJE procedure into a VSAM transfer file.[^24]
- In June 1989, Nixdorf developed together with Pharmacia Arzneimittel GmbH (Ratingen) a solution for transferring data between computers at the local rate via Btx: for a field-service information system, a server linked Pharmacia's Nixdorf Quattro system to the external Btx computer, which stored no Btx pages; the Post supplied only the transmission path, only net data was transmitted, and the response time was 11 to 17 seconds per page.[^25]

A dedicated monograph on this is listed by the hbz network: "Bildschirmtext-Inhouse-Systeme. Nutzungsmöglichkeiten u. Wirtschaftlichkeit" (Sachon, Bad Wörishofen 1985, 135 pp.).[^22] The ICE case fits this pattern only as an analogy: a closed store with Btx pages and a terminal. A manufacturer (Siemens, AEG, SEL, Philips, Loewe) is not known for the terminal.

## What Remains Open

The chapter therefore ends with more questions than answers (list below). What is certain: ICE/V and ICE 1 had an electronic passenger information system with monitors; for the prototype, Bildschirmtext is mentioned; the series had a terminal with cached Bahn Btx pages; an onboard Btx server with radio or satellite access is not known.

## People and Places

| Name / Place | Role | Source |
|---|---|---|
| Bundesbahn-Zentralamt München | Lead in the development of the InterCityExperimental[^2] | [^2] |
| Bundesbahn-Zentralamt Minden | Today DB Systemtechnik; location of the preserved ICE/V[^3] | DB fact sheet |
| Unisys | Intended supplier of the office hardware and software for ICE cars (plan 1988)[^7] | Computerwoche |
| Siemens, AEG, BBC | Electrical equipment of the ICE/V[^2] | [^2] |
| Tandem, Siemens PC-D 2 | Computers and terminals of the sales system Kurs '90[^16] | Computerwoche |
| Gikom (Bonn) | Pricing system ICE-PS '91[^9] | Computerwoche |
| Nixdorf (Paderborn) | Btx system package NBTX/XTAM (1984), Btx computer coupling with Pharmacia (1989)[^24][^25] | Computerwoche |
| Tele-Dataservice (Hamburg), IBM, Dornier, Siemens | Providers of inhouse Btx systems 1981-1984[^18][^19][^20][^21] | Computerwoche |

## Open Questions

1. Was there a trial operation with Bildschirmtext in the ICE/V from 1985 to 1988, and over what connection (radio, train storage, video signal)? Evidence so far is only one sentence of one account referring to Maier/Block (1991).[^5]
2. Which manufacturer built the aisle terminal of the 801.8 cars, and how were the cached pages updated? The sentence stands there without an individual reference in its immediate vicinity.[^1] A web page for ICE fans names car 9 (803) as the location instead; this could not be confirmed.[^23]
3. Was the Unisys plan of 1988 built or replaced by the conference compartment and terminal?[^7][^8]
4. Were the pages CEPT videotex (ETS 300 072) or a proprietary format? Open.
5. When was the terminal switched off? Only "during the modernization" is documented, without a year.[^10]
6. Bundesbahn Btx: start, provider computer and manufacturer of the *25800# program are not known; Kurs '90 covers only sales.[^13][^15]
7. Technical papers in Die Bundesbahn and ETR on passenger information and Btx: see `docs/wanted-documents.md`, section "Bahn und Inhouse-Btx".

## Sources

[^1]: Wikipedia (de), "ICE 1", Abschnitt zu den Erste-Klasse-Wagen der Baureihe 801.8, https://de.wikipedia.org/wiki/ICE_1, retrieved 2026-12-05. The sentence about the terminal has no individual reference there; the adjacent reference is Horst J. Obermayer, "Die Serienfahrzeuge des InterCityExpress", Eisenbahn-Journal special 1/91 (Merker), seen without page number.

[^2]: Wikipedia (de), "InterCityExperimental", https://de.wikipedia.org/wiki/InterCityExperimental, retrieved 2026-12-05 (sections on the development; cited there among others: Heinz Kurz, Eisenbahn-Kurier 403, April 2006; ETR 34 (1985), Heft 7/8, p. 618-620).

[^3]: Deutsche Bahn AG, Faktenblatt "Der Urahn der ICE-Flotte" (ICE/V bei der DB Systemtechnik in Minden), Stand April 2021, https://www.deutschebahn.com/resource/blob/7032798/f3a329d567484722f36885aace613271/Faktenblatt-ICE-V-data.pdf, retrieved 2026-12-05.

[^4]: Deutsche Bahn AG, "Der Vorläufer", Medienpaket 30 Jahre ICE, https://www.deutschebahn.com/de/presse/suche_Medienpakete/30-Jahre-ICE/Der-Vorlaeufer, retrieved 2026-12-05.

[^5]: Wikipedia (de), "InterCityExperimental", Abschnitt zur Innenausstattung (Fahrgastinformationssystem), https://de.wikipedia.org/wiki/InterCityExperimental, retrieved 2026-12-05; reference there: Matthias Maier, Rüdiger Block, "ICE. InterCity Experimental. InterCity Express", Eisenbahn-Kurier Special 21 (Hochgeschwindigkeitsverkehr), 1991, p. 58-67 (primary source not read).

[^6]: Wikipedia (de), "InterCityExperimental", Abschnitt zur Übernahme in die Serie, retrieved 2026-12-05 (references there among others Riechers, Krische).

[^7]: (sch), "Neue Lösung auf der Basis von Tandem-Rechnern und Siemens-PCs: Bahn will offenen Rechner-Verbund schaffen", Computerwoche Nr. 46, 11.11.1988, Frankfurt, https://www.computerwoche.de/article/2795845/bahn-will-offenen-rechner-verbund-schaffen.html, retrieved 2026-12-05.

[^8]: Wikipedia (de), "ICE 1", Abschnitt Servicewagen (Baureihe 803) mit Konferenzabteil, https://de.wikipedia.org/wiki/ICE_1, retrieved 2026-12-05.

[^9]: "Gikom-Software bucht Tickets für den ICE", Computerwoche, 2.8.1991 (Bonn, pi), https://computerwoche.de/article/2844367/gikom-software-bucht-tickets-fuer-den-ice.html, retrieved 2026-12-05.

[^10]: Wikipedia (de), "ICE 1", Abschnitt Modernisierung, https://de.wikipedia.org/wiki/ICE_1, retrieved 2026-12-05.

[^11]: Siemens AG, Europäische Patentanmeldung EP 1 035 532 A1, "Vorrichtung zur Anzeige von Informationsdaten", Anmeldetag 28.2.2000, Priorität DE 19910612 vom 10.3.1999, Absatz [0002], https://data.epo.org/publication-server/rest/v1.2/patents/EP1035532NWA1/document.pdf, retrieved 2026-12-05.

[^12]: Wikipedia (de), "ICE 1", Abschnitt Telefon im Zug (C-Netz, Funkfeststationen, Eurosignal), https://de.wikipedia.org/wiki/ICE_1, retrieved 2026-12-05 (references there, among them "Telefonieren im ICE mit Telekarten", Die Deutsche Bahn Nr. 11, 1993, p. 940 f.).

[^13]: Corpus of the GitHub project bildschirmtext/bildschirmtext, page hist/12/25800/a (page number *25800#; also hist/10 and hist/11), checked locally 2026-12-05 under `.cache/corpus/bildschirmtext/data/hist/12/25800/`; the page text was read from the CEPT file. Date of capture not documented. Project: https://github.com/bildschirmtext/bildschirmtext

[^14]: "Bildschirmtext BTX im Überblick", Atari Inside 6/1995, https://www.stcarchiv.de/index.php/atari-inside/1995/06/btx, retrieved 2026-12-05.

[^15]: Wikipedia (de), "Kurs 90", https://de.wikipedia.org/wiki/Kurs_90, retrieved 2026-12-05 (references there among others Fritz Timm, "KURS '90", Die Bundesbahn 10/1988, p. 913-916; Timm in ETR 36, Nr. 9, p. 593-598; Handelsblatt 16.12.1987, p. 17).

[^16]: "Bundesbahn fährt mit Tandem auf Kurs 90", Computerwoche, 18.12.1987, https://www.computerwoche.de/article/2815295/bundesbahn-faehrt-mit-tandem-auf-kurs-90.html, retrieved 2026-12-05.

[^17]: TRID (Transportation Research Board), Eintrag 218268, "BTX (INTERACTIVE VIEWDATA) AS A SYSTEM FOR COMMUNICATION BETWEEN CUSTOMERS AND TRANSPORT ENTERPRISES", https://trid.trb.org/View/218268; only the title (and the German title) was readable in a search engine preview, the page itself was not retrievable.

[^18]: "Kopplung zwischen eigenem Rechner und DBP-Service: IBM-Mini/1 sorgt für Btx-Total", Computerwoche, 30.10.1981 (Stuttgart), https://www.computerwoche.de/article/2884214/ibm-mini-1-sorgt-fuer-btx-total.html, retrieved 2026-12-05.

[^19]: "Rechenzentrum hilft bei ersten Gehversuchen: Btx-Rechnerverbund 'outhouse or inhouse'", Computerwoche, 10.12.1982, https://www.computerwoche.de/article/2872279/btx-rechnerverbund-outhouse-or-inhouse.html, retrieved 2026-12-05.

[^20]: "Dornier bringt eigene Btx-Zentrale", Computerwoche, 16.9.1983, https://www.computerwoche.de/article/2855053/dornier-bringt-eigene-btx-zentrale.html, retrieved 2026-12-05.

[^21]: "Für alle Rechner unter BS2000: Siemens-Btx-Software mit neuen Protokollen", Computerwoche, 19.4.1984, https://www.computerwoche.de/article/2831860/siemens-btx-software-mit-neuen-protokollen.html, retrieved 2026-12-05.

[^22]: lobid.org (hbz-Verbunddaten), "Bildschirmtext-Inhouse-Systeme. Nutzungsmöglichkeiten u. Wirtschaftlichkeit", Sachon, Bad Wörishofen 1985, 135 pp., ISBN 3-923493-21-5, hbz HT002133793, OCLC 74684445, https://lobid.org/resources/990007955330206441, retrieved 2026-12-05.

[^23]: ICE-Fansite, "ICE 1 - das Fahrgastinformationssystem", https://www.ice-fansite.com/index.php/ice-baureihen/ice-1/23-ice-1-das-fahrgastinformationssystem; seen only as a search hit with a content summary, page not reachable when retrieved; statements unverified.

[^24]: "Online '84: Reges Interesse und abwartende Haltung schließen sich nicht aus: Btx-Akzeptanz Abfallprodukt des PC-Einsatzes", Computerwoche, 24.2.1984, https://www.computerwoche.de/a/btx-akzeptanz-abfallprodukt-des-pc-einsatzes,1172854, retrieved 2026-12.

[^25]: "Nixdorf macht Btx Beine", Computerwoche, 30.6.1989, https://www.computerwoche.de/article/2772623/nixdorf-macht-btx-beine.html, retrieved 2026-12.

---

[Back to overview](README.md)
