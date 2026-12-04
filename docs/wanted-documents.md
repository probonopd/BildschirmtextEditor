# Wanted documents: Btx / CEPT videotex / Viewdata sources that are (mostly) offline

Compiled 2026-12-04. Rule: only identifiers seen in a catalog record are listed. "not found" = looked for, not seen.
Status values: "offline only (no online copy found)", "partly online", "unverified existence".

Catalog access reality (see Appendix): lobid.org (hbz union catalog data, includes OCLC numbers and holdings call numbers) and
the Deutsche Digitale Bibliothek (carries DNB and Bundesarchiv records) were readable. KVK, K10plus (kxp.k10plus.de), ZDB,
portal.dnb.de, WorldCat, Bundesarchiv invenio and National Archives Discovery blocked automated access (Anubis bot wall or
HTTP 403). Therefore PPN (K10plus), BVB IDs, ZDB IDs (except where lobid showed them), DNB IDNs (except where noted) are mostly
"not found". Someone with a browser should run the KVK searches in the Appendix to add them.

Already known and excluded: ETSI ETS 300 072-076, ITU-T T.101 (1988) + Annex C scan, the four pagetable.com books, bildschirmtext GitHub docs.

---

## 1. Official Bundespost / FTZ documents (highest value for decoder accuracy)

Note: no Btx-specific "FTZ 1 TR nnn" number was found in any catalog or scan collection (osmocom FTZ scans cover ISDN and
DATEX-P only; FTZ 1 TR 18 mentions Btx only as a service in terminal configuration). Do not cite an FTZ number for the Btx
terminal specification until seen. The hbz serial records for "FTZ-Richtlinie" exist (below) and are the entry point.

1. **Functional specification for Btx-Terminals** - Fernmeldetechnisches Zentralamt (FTZ), Darmstadt, 1987. Loose pages ("Getr. Zaehl.", graphic illustrations). hbz TT003720178, OCLC 1075213770. Why: the Bundespost's own English terminal spec, the best candidate for exact decoder behavior beyond ETS 300 072. Holdings: not shown in record. Status: offline only (no online copy found).
2. **Function specification for Bildschirmtext terminals** - FTZ Darmstadt, 1990 (later edition, same family). hbz TT003723831, OCLC 1073869456. Why: compare 1987 vs 1990 for decoder changes. Status: offline only.
3. **Bildschirmtext Benutzer-Handbuch fuer Anbieter** - Deutsche Bundespost Telekom, 1989, 264 S., ill. hbz TT003720179, OCLC 1075731085. Why: page-design rules, editing, page types as the Post documented them. Status: offline only.
4. **BILDSCHIRMTEXT (Handbuch fuer Anbieter)** - FTZ Darmstadt / Dt. Bundespost, 1984, 152 S. plus appendices A1-A5, 29 S. hbz HT002732568, OCLC 1067492930. Why: earliest provider handbook; pre-1986 behavior. Status: offline only.
5. **Bildschirmtext.- Handbuch fuer Anbieter (157 AB 3)** - FTZ working aid, 1986, file in Bundesarchiv, Bestand B 123 (Fernmeldetechnisches Zentralamt), Signatur **BArch B 123/236**. Record: https://www.deutsche-digitale-bibliothek.de/item/VUOBVFKUKMLDNBNFC4IFEELVBLIYWHAN . Why: the 1986 edition (Arbeitsbehelf AB). Status: offline only (digitization not indicated); request via Bundesarchiv.
6. **Bildschirmtext-Rechnerverbund Protokoll-Handbuch** - FTZ Darmstadt, 1989, X + 199 S. hbz TT003720177, OCLC 1074108266. Why: external computer protocol (EHKP) exact definitions; also Btx wire behavior. Status: offline only.
7. **Bildschirmtext Bulk-Updating** - FTZ Darmstadt, 1989, 113 S. hbz TT003720176, OCLC 1074217251. Why: page upload formats for the editor's server export. Status: offline only.
8. **Bildschirmtext (BTX) Feldversuch** - FTZ file, 1982-1983, **BArch B 123/395** (Marktforschung und Prognosen). https://www.deutsche-digitale-bibliothek.de/item/Q22ZBD57TBSTBYEVKGUNWNT4OMF3IBZK . Why: history. Status: offline only.
9. **FTZ-Richtlinie** (serial, two series seen: hbz HT012121948 "R", OCLC 1367303976, 1980-; hbz HT012121949 "D", OCLC 1367275840, 1976-). Why: locate the Btx-relevant numbers in a library with holdings. Status: unverified existence of a Btx number.
10. **Bildschirmtext** (issuer Deutsche Bundespost; Deutsche Postreklame; Mueller adress + Neue Medienges. Ulm), 1984-1989. hbz HT006918992, OCLC 231044135. Why: probably the official Btx information series/Anbieterverzeichnis; check content. Status: unverified content.
11. **ABC Bildschirmtext: d. offizielle Anbieter- u. Schlagwoerterverz.** - Deutsche Postreklame GmbH, 1986 (DNB record via DDB: https://www.deutsche-digitale-bibliothek.de/item/VX4R36AZAM4RK4WD33ZR5MPN7SSZNQUW ). Why: real page-number/provider inventory 1986. Status: offline only.
12. **Staatsvertrag der Laender ueber Bildschirmtext vom 18. Maerz 1983** - Bavarian GVBl. 1983, Nr. 18, S. 537 ff.: partly online (https://www.verkuendung-bayern.de/files/gvbl/1983/18/gvbl-1983-18.pdf ); 1991 consolidated version online (bravors.brandenburg.de, revosax.sachsen.de). Status: online, no action. Archive files on it: DDB item QHTM6SN5WADIRFCVBZL6EGR3VWCDMQT6.
13. **Bundestag Drucksache 10/2857** (10. Wahlperiode, 08.02.1985), "Bildschirmtext und Datenschutz (II)", Antwort der Bundesregierung auf Kleine Anfrage Drs. 10/2752 (Reetz/GRUENE). Status: ONLINE https://dserver.bundestag.de/btd/10/028/1002857.pdf (no action). Note: more Btx Drucksachen likely online; search dip.bundestag.de.

Journal articles (ZPF, Fernmelde-Ingenieur, NTZ, Unterrichtsblaetter): article-level records with volume/page were not obtained. Seen: "Zeitschrift fuer das Post- und Fernmeldewesen" volumes 1980, 1982, 1983, 1985-1988 held in a library whose catalog is in hbz Alma (publisher Keller, Starnberg / Bonn; records 991015047339706476 [1980], 991015047429706476 [1982], 991015047479706476 [1983], 991015047579706476 [1985], 991015047619706476 [1986], 991015047649706476 [1987], 991015047689706476 [1988]; records come from USB Koeln). ZDB-ID/ISSN not seen. Status: unverified existence of Btx articles; worth a search in ZDB for holdings and an issue-level search by librarians.

## 2. CEPT / CCITT originals

1. **CCITT Red Book Vol. VII, Fascicle VII.3 "Endgeraete und Protokolle fuer Telematikdienste"** (German edition "CCITT-Rotbuch VII,3"), UIT, Geneva, 1984. hbz HT002203711. Why: T.100 (amended 1984) and the videotex recommendations in the 1984 text, before T.101. Status: unverified online (ITU history library likely has English PDFs; check search.itu.int/history).
2. **CCITT Plenary Assembly, 8th, Malaga-Torremolinos 1984, Red Book, 8,2,5** (Geneva 1985, IX + 110 p.). hbz HT002277385. Why: may be a related red-book fascicle; verify content. Status: unverified content.
3. **CCITT Blue Book Vol. 7, Fasc. 7.6**, Melbourne 1988, Geneva 1989, VII + 478 p., ISBN 9261036414. hbz HT003525989 / HT003533483. Note: Fasc. VII.5 (terminal equipment and protocols for telematic services, 1988) is online at ITU; 7.6 is a different fascicle. Status: partly online.
4. **CEPT T/CD 06-01 (1981 original and the T/CD 06-01, T/TE 06-01 revisions)**: no catalog record found; only ETSI successor (ETS 300 072) known. The 1981 Cannes text and CEPT working group papers (CD/SE) are not in any catalog I could read. Status: unverified existence of a library copy; ask ETSI library, Museumsstiftung Post und Telekommunikation archive, BNetzA/BMPT legacy files.

## 3. Field trials and policy (history, plus page-design findings)

1. **Wissenschaftliche Begleituntersuchung Feldversuch Bildschirmtext Duesseldorf/Neuss, Bd. 1-10** - Wiss. Beraterkreis (chair Renate Mayntz), Land Nordrhein-Westfalen and Bundespost, Duesseldorf, 1983-1984. Series hbz HT002212641 (OCLC 1070250176) and HT002212639 (OCLC 1106803789). Volumes seen: Bd. 1 Abschlussbericht, 118 S., hbz HT004879814 (OCLC 312044550); Bd. 5 Bochumer Untersuchung / Ergebnisbericht der Gruppendiskussionen, 119 S., TT000835507; Bd. 7 Datenschutz, Datensicherung, Verbraucherschutz, 186 S., TT000835508; Bd. 8 Anbieter- und Angebotsstruktur, 250 S., TT000835509 (1982); Bd. 9 Suchverhalten und Suchstrategien, 82 S., TT000835510 (1983); Bd. 10 Dokumentation, 106 S., HT004879815 (OCLC 1070354948); Bd. 10 Gesetze und Gesetzesmaterialien, TT001543516 (OCLC 310862295). Also BT000045333. Why: how users and providers really used pages, search behavior. Status: offline only. Bd. 1 is also published as **Bildschirmtextbericht (Kurzfassung)**, 64 S., hbz HT007520921, OCLC 1067809757.
2. **GETAS: Wissenschaftliche Begleitforschung Btx-Feldversuch Duesseldorf-Neuss**, Zwischenberichte, Bremen, 1982: 3rd "Btx als Vertriebsweg" (38 + 22 S., DNB, TOC https://d-nb.info/944474322/04 ); 4th "Btx als Unterhaltungsmedium" (26 + 15 S., DNB); Schlussbericht, Standardteile, Schwerpunktthemen (119 S., Dec. 1982, with Socialdata Muenchen, hbz HT021742647, OCLC 1598150317); further Berichtsbaende HT021742442 (OCLC 1598055435), HT021742474 (OCLC 1598164942), Methodenbericht HT021742430 (OCLC 1598195274). DDB: https://www.deutsche-digitale-bibliothek.de/item/DPTMMBUU34PLINJI32DYLJ5VEF27F5VB . Status: offline only.
3. **Bochumer Untersuchung zum Feldversuch Bildschirmtext Duesseldorf/Neuss**, Helmut Kromrey, Ruhr-Universitaet Bochum, Projektgruppe Bildschirmtext, Bochum, 2nd ed. 1984. hbz HT003153654 (1983, 119 S., OCLC 1070029256), TT001450772 (OCLC 310912572), HT002716725 (OCLC 1070287481). Status: offline only.
4. **Wissenschaftliche Begleituntersuchung zur Bildschirmtexterprobung in Berlin**, Juergen Seetzen, Heinrich-Hertz-Institut fuer Nachrichtentechnik, Berlin. hbz HT004581609, ISBN 3923613105, OCLC 74653741. Status: offline only. Related: **Bildschirmtext: Technik und Handhabung**, Dieter Nastoll, Christian Sutter, HHI Berlin 1983, IV + 138 S., ISBN 3923613164, hbz HT004799168 (OCLC 74705279). Why: Berlin trial; HHI built early decoders. Status: offline only.
5. **Akzeptanz und Nutzen sowie Wirkungen von Bildschirmtext. Die Begleituntersuchungen zu den Bildschirmtext-Feldversuchen in Kurzfassung**, Klaus Brepohl, Hans-Walter Rother, Btx-A.V., Berlin, 1984, 79 S., ISBN 3800713683, hbz HT002447618, OCLC 605090922. EconBiz record exists (10004771763). Status: offline only.
6. **Datenschutz, Datensicherung und Verbraucherschutz bei Bildschirmtext**, IZT (Henning Dunckelmann), Berlin 1982, 322 S., hbz TT000736218, OCLC 1069106110. **Datenschutzprobleme des Bildschirmtextsystems**, Hans-Ullrich Gallwas, ca. 1983, II + 91 S., hbz HT021750301. **Auswirkungen des Einsatzes von Bildschirmtext auf Leistung, Wirtschaftlichkeit, Organisation und Arbeitsplaetze**, Fraunhofer-ISI (Rainer Bierhals), Karlsruhe 1982, 232 S., hbz HT002277325. **Suchverhalten und Suchstrategien bei Bildschirmtext**, Immer/Mochmann/Scheuch, Koeln 1983, hbz TT000736217. Status: offline only. Also online and not needed: bioeg.de BZgA survey PDF 010039, pedocs Issing et al. 1982.
7. **Telekommunikationsbericht**, Kommission fuer den Ausbau des technischen Kommunikationssystems (KtK), Bonn-Bad Godesberg: Heger, 1976, IX + 159 S., hbz HT000669020 / TT001643489 (OCLC 310427963); Anlagebaende incl. Bd. 4 "Neue Telekommunikationsformen in bestehenden Netzen" (XIV + 244 S., TT001643493, OCLC 310427979). Status: partly online (volumes as PDFs at https://opsec.eu/books/ktk/band4-neue-dienste.pdf and siblings; not an official host).
8. **Bildschirmtext und Informationsangebot ... im Btx-Feldversuch**, Uwe Munzinger, 1985 (EconBiz 10004620382). Status: unverified details.

## 4. Manufacturer / terminal documentation

1. **CEPT-Bildschirmtext und Editieren mit MUPID**, Werner Ainhirn, Wolf-Dietrich Fellner, Bibliographisches Institut, Mannheim, 1985, 411 S., ISBN 3411031042, hbz HT002658554 / TT001098799, OCLC 46094498. Why: CEPT profile 1/2 behavior as implemented by MUPID, and editing practice. Status: offline only. **Mupid im oesterreichischen Bildschirmtext (BTX)**, Anton F. Gatnar, Guenter Schwabe, Signum, 1984, 99 S., ISBN 3854360193, hbz HT011115489, OCLC 74594832. Status: offline only. Original MUPID manuals: hobbyists report paper manuals (github.com/realraum/mupid) and an ISDS TU Graz archive; no catalog record. Status: unverified.
2. **Bildschirmtext: Die 2. Generation mit dem CEPT-Standard**, Online-GmbH, 1984, ISBN 389077010X, hbz HT003053295, OCLC 1072459259. Why: CEPT-introduction guide, probably with decoder comparisons. Status: offline only.
3. **Was Bildschirmtext ist, was er mit Ihnen zu tun hat und mit der IBM**, IBM Deutschland, Stuttgart, 1984, 146 S., hbz HT016476174, OCLC 258469734. Why: IBM side of Ulm central. Status: offline only.
4. **Systemtechnische Alternativen des Btx-Rechnerverbunds und aktuelles Marktangebot**, Rainer Wehrhahn, VDE-Verlag, 1985, 96 S., ISBN 380071440X, hbz HT003477684, OCLC 636004499. Status: offline only.
5. **Hochintegrierte Schaltungen fuer Teletext (Videotext) und Viewdata (Bildschirmtext)**, Ralph von Vignau, Guenther Staecker, FIZ Karlsruhe, 1982, 70 S. (DDB 7D72DVSNFYEATDU3OMINCSD56EJZ6DHM). Why: decoder chip details. Status: offline only.
6. Loewe, Grundig, SEL, Siemens, Blaupunkt manuals: no catalog record found. Evidence of the devices exists (Museum fuer Kommunikation objects, e.g. Loewe MultiTel T inventory E-2016-0033 on museum-digital; Google Arts and Culture exhibit "Bildschirmtext. Das Netz vor dem Internet" including Loewe MCT 26 and modem DBT-03). Status: unverified existence of manuals; ask the Museumsstiftung (sammlung.mfk-berlin@mspt.de was listed as contact).

## 5. UK Viewdata / Prestel

1. **The Viewdata Revolution**, Sam Fedida, Rex Malik, Associated Business Press, London, 1979 (record HT000114630) / 1980 (HT004445397), 186 S., ISBN 0852272146, OCLC 784763917 / 1070310683. Why: origin, intent, design rationale. Status: offline only.
2. **Videotex: the new television/telephone information services**, Roger Woolfe, Heyden, London, 1980, XIII + 170 S., ISBN 0855014938 (DNB). Status: offline only.
3. **Viewdata in action**, Rex Winsbury (ed.), McGraw-Hill, 1981, 237 S., ISBN 0070845484, hbz HT004494547, OCLC 905067550. **Viewdata systems**, R. J. Firth, NCC, Manchester, 1982, 114 S., ISBN 0850123704, HT002975536. **Prestel in the library context**, Anna Sheldon (ed.), British Library, 1982, ISBN 0712330097, HT013856173. Status: offline only.
4. **Proceedings Viewdata 81, Viewdata 82 (3rd World Conference, London, Online Publ., 1982, XXII + 436 S., ISBN 0903796902, HT002778374), Videotex, viewdata, teletext (1980, XXVII + 623 S., HT000417647), Videotex '84 International (Amsterdam, Online, 1984, XII + 418 S., ISBN 0863530206, TOC https://d-nb.info/1016288476/04)**. Why: technical papers and decoder standards debate. Status: offline only.
5. **The National Archives (Kew), as seen in search results (record pages returned HTTP 403, not opened):** FV 32/36 "Viewdata (videotext system): Prestel, Post Office viewdata information service" 1980-1981; FV 32/38 Department of Industry in-house system, usage and evaluation reports 1981-1984; HO 377/341 "Viewdata project: technical review" 1980. Status: unverified until the Discovery records are opened.
6. **BT Archives**: 1979 Prestel brochure ref TCB 411/P501 (via Computer History Museum credit). No catalog of IP editing manuals found. Science Museum record for Deccafax VP1 mentions a 1979 Prestel User Manual (access limits noted). Partly online: Prestel Customer Handbook (1987) on archive.org; Acorn Prestel manuals on chrisacorns.computinghistory.org.uk (no action).

## 6. German books and magazines for page authors (1980-1995)

Not online known (offline only unless stated):
1. **Business-Btx**, Hans-Peter Foerster, Markt & Technik, 1987/1988, 179 S., ISBN 3890903878, hbz HT004078754, OCLC 74862690.
2. **Bildschirmtext (Technik, Nutzung, Marktchancen)**, Erik P. Rupp, Oldenbourg, 1980 (ISBN 3486241311, TT001088320) and 2nd ed. 1984 (ISBN 348624132X, 86 S., DNB; HT004065453).
3. **Bildschirmtext: Medium d. Information u. Kommunikation**, Klaus Buettner, Elektra, Neubiberg, 1985, 207 S., ISBN 3922238483 (DNB).
4. **BTX**, Gerhard Reinhold, Markt & Technik, 1991, 226 S. + 2 disks, ISBN 3877910211, hbz HT003897816 (OCLC 75197984). **Btx fuer PC-Anwender**, Gertrud Luepken, WRS, 1992, ISBN 3809208906. **Der Zugang zu Datex-J/Btx**, Klaus Loeffelmann, Tewi, 1994, ISBN 3893623485. **Der Dataware-Btx-Decoder fuer Windows**, Rossipaul, 1993, ISBN 3876862175. **Das BTX-Handbuch**, Daniel Sillescu, Mainz 1990, 127 S., ISBN 3924499837. Why: late decoder behavior (KIT/Datex-J era). The disks might hold sample pages.
5. **Btx-A.V. Schriftenreihe**: serial hbz HT012049813, ISSN 0175-5501, ZDB 48183-X, DNB 010422749, OCLC 1367307985 (VDE-Verlag 1983-1985). Items: Start in eine bunte und vielfaeltige Btx-Zukunft (192 S., ISBN 3800713438, HT002403141, OCLC 720690782); Bildschirmtext macht Schule, L. J. Issing (ed.), 128 S., ISBN 3800714442, HT005541732; Das ist Bildschirmtext (Entscheidungshilfen), Berlin 1984, 48 S., HT005309803, OCLC 1067997278; Rechtsnormen fuer Bildschirmtext und Rechtsprobleme fuer Anwender, Berlin 1982, HT013857530.
6. **Btx-Praxis** (journal), Verlag Neue Mediengesellschaft Ulm, 1982-1992, hbz HT002185847, ISSN 0723-7618, ZDB 841653-9, DNB 014532638, OCLC 613328711. Holdings: call numbers XG6109-1982/83 to XG6109-1991/92 (Alma records 991013665049706476 [1982/83], ...079706476 [1984], ...119706476 [1985], ...179706476 [1986], ...209706476 [1987], ...249706476 [1988], ...289706476 [1989/90], ...329706476 [1991/92]); holding library not named in the record. Why: running practice, page examples. Status: offline only.
7. **BTX-IN, Berlin** (periodical), AS + Medien-Verl., 1986, HT012436182, OCLC 311450200. Status: unverified content.
8. **Btx, eine neue Medien-Dimension**, DIHT, 1983, 121 S., TT001306282. **Bildschirmtext**, Albert Raasch (ed.), Narr, 1984, 111 S., ISBN 3878087578, HT002559108. **Btx in der Fotobranche**, Peter Walz, 1987, ISBN 3925526013, HT014027510. **Bildschirmtext im Handwerk**, Deutscher Betriebswirte-Verlag, 1986. **Btx-Rechtsprobleme**, Falk Peters, Fischer, Muenchen, 1985, 73 S., ISBN 3889270220 (DNB).
9. Magazine scans (ONLINE, no action): Happy Computer, 64'er, c't issues on archive.org contain Btx articles (e.g. 64'er 07/1985, HC 02/1985 p. 24, c't 05/1984).

## 7. Theses and histories

1. **Mit der Post in die Zukunft: Der Bildschirmtext in der Bundesrepublik Deutschland von 1977 bis 2001**, Hagen Schoenrich, Brill Schoeningh, Paderborn 2021, VIII + 348 S., ISBN 9783506760425 (hbz HT020689734); e-book ISBN 9783657760428 (OCLC 1260348326). Series Geschichte der technischen Kultur, Bd. 12. Status: print offline; e-book exists (open-access status not verified). Highest history value.
2. **Technikentwicklung zwischen Politik und Markt: Der Fall Bildschirmtext**, Volker Schneider, Campus, Frankfurt 1989, 293 S., ISBN 3593341948, hbz HT003428847, OCLC 230995920; online reproduction HT019571831 (MPIfG, handle 11858/00-001M-0000-002E-8C65-7). Status: partly online.
3. **Konzepte, Techniken und Perspektiven von Btx-(Videotex-)Systemen im Rahmen moderner Kommunikationstechnologie**, Stefan Jiranek, TU Berlin, Diss. 1991, [2] + VII + 230 S. (DNB). Status: offline only.
4. **Bildschirmtext**, Peter Hasenbein, Univ. Dortmund, Diplomarbeit 1984, hbz HT004070262 sibling HT004101170. **Bildschirmtext als journalistisches Arbeitsfeld**, K. D. Bochenek, S. M. Kob, Dortmund Diplomarbeit 1984, 350 Bl., HT004070262. **Bildschirmtext in Bibliotheken**, Bernd Burger, Koeln, Diplomarbeit 1983, HT009232091. **Hardware und Software fuer Bildschirmtext**, Detlev Vogt, Aachen 1985, TT003867287. Status: offline only.
5. **Akzeptanzforschung zu Bildschirmtext** (Diss. Muenchen 1985; Fischer, Btx-Reihe Bd. 10, 1986, 320 S.): seen only in a search summary; unverified existence.

---

## Highest priority to obtain (top 10)

1. FTZ "Functional specification for Btx-Terminals" 1987 (hbz TT003720178): official decoder behavior; decides editor accuracy disputes.
2. FTZ "Bildschirmtext-Rechnerverbund Protokoll-Handbuch" 1989 (TT003720177): wire/host protocol, server export.
3. Bundespost "Bildschirmtext Benutzer-Handbuch fuer Anbieter" 1989 (TT003720179) and 1984 "BILDSCHIRMTEXT (Handbuch fuer Anbieter)" (HT002732568): design conventions, page types, limits.
4. BArch B 123/236 "Handbuch fuer Anbieter (157 AB 3)" 1986: official middle edition; scan on request.
5. FTZ "Bildschirmtext Bulk-Updating" 1989 (TT003720176): upload format.
6. Ainhirn/Fellner "CEPT-Bildschirmtext und Editieren mit MUPID" 1985: CEPT-level practice and editor quirks, 411 pages.
7. CCITT Red Book VII.3 (1984) German/English: T.100 text before T.101.
8. Mayntz et al. Duesseldorf/Neuss Abschlussbericht and Berlin HHI report: user behavior and page-design findings, plus history.
9. Schoenrich 2021 and Schneider 1989: people, institutions, decisions (history project backbone).
10. Fedida/Malik "The Viewdata Revolution" and Woolfe "Videotex" 1980: origins and design rationale of the mosaic/attribute model.

## How to access

- Fernleihe: order via the user's public/university library (gateway e.g. K10plus-ZACK, hbz, BVB). FTZ and Btx-A.V. grey literature is often reference-only; request a scan or on-site reading. Quote hbz ID, OCLC number or ISBN from this list.
- DNB (Frankfurt, Leipzig): reading room use; Hochschulschriften (Jiranek) and Btx-A.V. series are in the holdings (records seen). Free orders of scans through DNB "Digitalisierung auf Anfrage" are possible.
- Bundesarchiv: B 123 (FTZ) files B 123/236, B 123/395; also B 145/16901 and /16902 (Btx im BPA), B 405/212 (Btx-Einfuehrung), B 136/38706 (Btx in der Bibliothek) seen in search snippets. Order via invenio with the Signatur or a Benutzungsantrag; copies cost a fee.
- Museumsstiftung Post und Telekommunikation (Frankfurt archive ca. 1,400 m, Berlin ca. 900 m): write to the collection contact; ask for FTZ/Btx documents and device manuals (Loewe, Grundig, DBT-03). Object database: sammlungen.museumsstiftung.de.
- BT Archives (archives@bt.com) and The National Archives (Kew): request FV 32/36, FV 32/38, HO 377/341; Prestel IP manuals, TCB 411/P501 brochure.
- ITU history library: search.itu.int/history for CCITT Red/Blue Books (some PDFs found: 4.260.43.en.1043/1045).
- Antiquarian (ZVAB, booklooker, eBay): not searchable by tools here; use ISBNs above.

## Appendix: searches run (repeatable)

- lobid.org (hbz union data, JSON): `https://lobid.org/resources/search?q=<query>&format=json&size=15` with queries: Bildschirmtext Feldversuch; Btx Anbieter OR Bildschirmtext Richtlinien; Bildschirmtext Fernmeldetechnisches Zentralamt; Btx Bundespost Richtlinie OR Handbuch OR Systembeschreibung; Viewdata OR Prestel; Fedida Viewdata revolution; Bildschirmtext Schneider Technikentwicklung; Mit der Post in die Zukunft Bildschirmtext Schoenrich; CEPT Videotex OR Btx Endgeraet OR Decoder; Mupid OR Btx-Terminal OR Btx-Decoder; Bildschirmtext Begleitforschung Berlin; Bildschirmtext Dissertation OR Diplomarbeit; Bildschirmtext Technik OR Systemtechnik OR Rechnerverbund OR Leitzentrale; Bildschirmtext Loewe OR Siemens OR Grundig OR IBM OR Commodore; Telekommunikationsbericht KtK; CCITT Red Book OR Blue Book Volume VII; Zeitschrift fuer das Post- und Fernmeldewesen etc.
- Deutsche Digitale Bibliothek (DNB and Bundesarchiv data): searchresults?query= Bildschirmtext; Bildschirmtext Anbieter; Btx-Feldversuch; Viewdata; Videotex (multi-word queries are AND and often return nothing).
- Blocked or unreadable here: portal.dnb.de (Anubis), kxp.k10plus.de / K10plus (Anubis), zdb-katalog.de (Anubis), KVK (kvk.bibliothek.kit.edu; not obtainable by fetch, KIT catalog pages katalog.bibliothek.kit.edu/bib/54449 etc. were only search hits), WorldCat (not run), BVB gateway-bayern, SWB, HeBIS, KOBV (not run), Bundesarchiv invenio (not reachable), National Archives Discovery (HTTP 403). PPN, BVB, HeBIS, DNB IDN and ZDB IDs are therefore "not found" except those printed above. Suggested KVK queries for a browser: title words "Bildschirmtext Handbuch Anbieter", "Functional specification Btx-Terminals", "Bildschirmtext-Rechnerverbund Protokoll-Handbuch", "Bulk-Updating Bildschirmtext", "CEPT-Bildschirmtext Editieren MUPID", "Viewdata revolution"; ZDB: "Zeitschrift fuer das Post- und Fernmeldewesen", "Fernmelde-Ingenieur", "Nachrichtentechnische Zeitschrift", "Unterrichtsblaetter der Deutschen Bundespost", "Btx-Praxis".
