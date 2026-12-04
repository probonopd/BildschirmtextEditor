# Chapter 10: The Revival

*A decoder from Erlangen, a server called neu-ulm.py and a talk at FOSDEM: how Bildschirmtext came back as a hobby and a subject of research.*

## Erlangen, 1992-1993: The decoder that survived

Perhaps the most beautiful link between the Btx era and today lies in a copyright line. The modern open-source project "btx_decoder" is based on the decoder logic of the BSD-licensed software "XCept 2.1" from 1995; the source code reads: "Copyright (c) 1992, 1993 Arno Augustin, Frank Hoering, University of Erlangen-Nuremberg, Germany."[^1] Two authors, whose roles the README that was read does not state, thus wrote a decoder for the CEPT data stream at the University of Erlangen-Nuremberg, in the years before the Datex-J launch (Chapter 9).[^1] Who the authors were and how XCept came about at the university is not answered by the sources read; the attribution to an institute is undocumented. Among other things, the license requires a mention of the University of Erlangen-Nuremberg in advertising material.[^1]

That such a decoder became possible had to do with politics: the Post allowed software decoders only in 1990, and only if the screen content could be printed out.[^2] In 1991 the first Btx decoders for Windows 3.0 appeared.[^3] The coordinates of Erlangen are in the list of places (places.md).[^4]

## Michael Steil and the GitHub project

The "bildschirmtext" project on GitHub aims to make the service from 1983 to 2001 available again. It contains server software for existing terminals, a collection of historical Btx pages, new content and tools for CEPT files; the maintainer is Michael Steil.[^5] The server `neu-ulm.py` is written in Python 3, delivers pages, handles navigation and input, manages users and logins and offers a messaging service; it is released under the MIT license.[^5] Most of the historical pages come from a dump of the Amiga BTX decoder; the project links software decoders for MS-DOS, Windows 3.x, classic Mac OS, Amiga and C64.[^5] The README names Philipp Maier (Bildschirmtrix), Norbert Kehrer (Javascript BTX Server), Anna Christina Naß (Retrotext) and Christian Berger (btx_modem) as related projects.[^5]

Steil's blog pagetable.com is devoted to the hardware: on May 17, 2019, he described the Commodore decoder module (Universal Btx Decoder, a Siemens product) with its MC6803 processor and its own video hardware gate array; the post links to the project and to CEPT documentation.[^2] The decoder from Erlangen reappears in modernized form: the btx_decoder README names Steil as the author of the modernization and of the macOS interface; there are frontends for macOS, iOS and SDL (Linux).[^1]

The server tries to match the architecture of the original: historical page dumps were broken down into their components (palette, include, text, and the Post's header and footer lines), which the server reassembles at runtime.[^5] The README's note that the dumps come from different eras and may therefore contain different Post code is a reminder of how much the system changed between 1980 and 2001.[^5]

## 36C3: Btx by telephone

In 2019, Btx was back on the program of the Chaos Communication Congress (36C3): in the Vintage Computing Assembly, Casandro (user name in the 36C3 wiki) offered Bildschirmtext. Visitors could connect a Btx terminal via the Eventphone network (number 0190), connect via TCP/IP on port 20000, or use the software decoder; the start page was *3603#, and the "Horsenburger Teletext Art Gallery" was at *2#.[^6] The CCC, which had made the service famous in 1984 with the Haspa hack (Chapter 6), had thereby symbolically come full circle.[^7]

## FOSDEM 2025: Hans Hübner

On Sunday, February 2, 2025, Hans Hübner spoke in the FOSDEM Retrocomputing track (room UB4.136, 1:25 to 1:45 p.m.) about "Bildschirmtext - Reenacting an ancient communication system using JavaScript and Common Lisp". He explained how the service was organized, how providers loaded content and how users accessed it, and presented his own re-creation: a Btx terminal emulator in JavaScript and a central service system in Common Lisp, partly based on preserved data files of the Chaos Computer Club.[^8] At the time of research, video and subtitles were available on the FOSDEM servers; the files were not viewed here, and only the announcement is cited.[^8]

## What remains

The revival rests on preserved originals: the historical pages in the GitHub project come largely from a dump of the Amiga BTX decoder,[^5] and the decoder logic from a program of 1992/93.[^1] Anyone looking for the history of Btx finds it where it began: with people who designed pages, built decoders and ran servers.

## People and places

| Name / Place | Role | Chapter |
|---|---|---|
| Arno Augustin, Frank Hoering | Authors of XCept (copyright 1992/1993, Univ. Erlangen-Nuremberg)[^1] | 10 |
| Michael Steil | Maintainer of "bildschirmtext", modernization of the decoder, pagetable.com[^5][^1] | 7, 10 |
| Philipp Maier, Norbert Kehrer, Anna Christina Naß, Christian Berger | Related projects[^5] | 10 |
| Casandro | Btx offering at 36C3 (2019)[^6] | 10 |
| Hans Hübner | FOSDEM talk 2/2/2025[^8] | 10 |
| Erlangen | Origin of the XCept decoder[^1] | 10 |

## Sources

[^1]: GitHub, bildschirmtext/btx_decoder (README), https://github.com/bildschirmtext/btx_decoder, abgerufen 2026-12.

[^2]: Michael Steil, "Commodore Bildschirmtext II Decoder Cartridge", pagetable.com, 17.5.2019, https://www.pagetable.com/?p=1310, abgerufen 2026-12.

[^3]: Jürgen Hill, "Btx: Als Content noch Geld kostete", Computerwoche, 7.1.2002, https://www.computerwoche.de/article/2640911/btx-als-content-noch-geld-kostete.html, abgerufen 2026-12.

[^4]: Wikipedia (en), Koordinaten per MediaWiki-API-Abfrage (https://en.wikipedia.org/w/api.php?action=query&prop=coordinates ...) zu Bonn, Darmstadt, Dollis Hill, Düsseldorf, Erlangen, Graz, Hamburg, Kronach, Neuss, Ulm, Berlin, Berlin Radio Tower, Messe Berlin, Martlesham Heath, Vienna, Hildesheim, Cologne, Frankfurt, Munich, Stuttgart, Offenbach am Main, Brussels, London, Neu-Ulm; abgerufen 2026-12.

[^5]: GitHub, bildschirmtext/bildschirmtext (README; Maintainer Michael Steil), https://github.com/bildschirmtext/bildschirmtext, abgerufen 2026-12.

[^6]: 36C3 Wiki, "Projects:Bildschirmtext" (archiviert, letzte Änderung 28.12.2019), https://events.ccc.de/congress/2019/wiki/index.php/Projects:Bildschirmtext, abgerufen 2026-12.

[^7]: Wikipedia (de), "Chaos Computer Club", https://de.wikipedia.org/wiki/Chaos_Computer_Club (dort zitiert u. a. ZDF heute journal zum Btx-Hack), abgerufen 2026-12.

[^8]: FOSDEM 2025, Retrocomputing-Track, "Bildschirmtext - Reeenacting an ancient communication system using Javascript and Common Lisp" (Hans Hübner, 2.2.2025, Raum UB4.136), https://archive.fosdem.org/2025/schedule/event/fosdem-2025-4783-bildschirmtext-reeenacting-an-ancient-communication-system-using-javascript-and-common-lisp/, abgerufen 2026-12.

---

[Back to overview](README.md)
