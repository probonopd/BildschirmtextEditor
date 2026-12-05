# Chapter 4: The Ulm Center

*A room as big as a gymnasium, a hierarchy of mainframes and a schedule that did not hold: the engine room of Bildschirmtext.*

## IBM Builds the Network

For the nationwide service the Post needed more than the English trial computers. In 1981 the US company IBM won the contract for network development, and the Bundespost decided to introduce Btx nationwide in autumn 1983.[^1] According to a contemporary guidebook, the concept of the German network comes from IBM and is based on a "hierarchy of computers and databases".[^2] The German specification was developed by a small British company, Systems Designers Ltd, on behalf of IBM Deutschland, following the Prestel specifications.[^3] IBM received the order for the implementation on November 26, 1981.[^20]

## Ulm on the Danube

At the center of this hierarchy stood the Btx control center (Leitzentrale) in Ulm on the Danube. According to Klaus Peter Ziegler in 1984, it needed a room in which one could comfortably set up a gymnasium; it was the control center of the service and kept all Btx pages in a central original database so that no page could get lost.[^4] The "Große Buch zu Btx" of 1987 describes it similarly: the Leitzentrale in Ulm manages the data holdings of all pages entered by the providers; around it, local switching centers are set up at about 50 places in the Federal Republic, through which the participants of a region access the data holdings over the ordinary telephone network.[^5]

In 1983 there were the Leitzentrale in Ulm and switching centers in Düsseldorf, Hamburg, Frankfurt am Main, Munich and Stuttgart; 150 switching centers had been planned.[^6] Ziegler names as locations of regional switching centers, "e.g.", Frankfurt, Hamburg, Stuttgart and Munich.[^7]

The Pressegesellschaft Ulm published the information sheet "Bildschirmtext aktuell". From April 1981 the Post wanted to raise the number of index pages (Leitseiten) from 1,000 to 1,500.[^16]

## Two Worlds in One Piece of Software

According to the "Große Buch zu Btx", the system software was divided into two parts: the handling of the participant functions, and a provider area with an editor in which providers could load and maintain their pages themselves.[^8] That was new for a postal product: the state provided not only lines but also the tool with which third parties built pages. The page inventory grew rapidly: the Post's statistics in February 1986 cited a good 778,000 Btx pages and around 4,000 providers.[^9] A provider who wanted to work with its own computer connected through the nearest Datex-P node; the participant noticed nothing of this.[^8]

## Three Computers per City

Each regional switching center consisted of three different mainframes: the participant computer, the database computer and the interconnection computer (Verbundrechner). The "Teleleser" (the user's terminal) was connected via the participant computer; there, a large share of the pages lay as a duplicate of the Ulm original database, so that only in exceptional cases did a page have to be fetched from Ulm.[^7] For external providers with their own computer, such as banks, mail-order companies or travel companies, the connection ran over the Datex-P network; they delivered pages dynamically.[^8][^6] Bank and mail-order applications, for example, later ran by this route.[^6]

The network concept of 1981 envisaged a nationwide network of Btx centers linked to one another by Datex-P. Households reach their local center through the local telephone network and the dial-up telephone network as an inexpensive feeder network, and computers of information providers can be attached to the public Btx system as external computers, already during the field trial.[^17][^18]

## Delay, Stopgap, Interim Operation

In spring 1983 it became apparent that the schedule was wobbling. On April 1, 1983, Computerwoche reported that IBM Deutschland had applied, for security reasons, for a postponement of the Btx start; at the same time the columnist defended IBM: if Btx failed in the market, that was not IBM's fault.[^10] Looking back, Ziegler wrote in 1984: the Bundespost and IBM had not finished commissioning the new centers in 1983 as promised, and the nationwide introduction at the 1983 Funkausstellung (radio and television exhibition) had "almost fallen into the water".[^11]

The Post helped itself with an "interim solution" on the old trial computers. With it, the new CEPT standard (high-resolution graphics) could at least be realized in limited form; from five large German cities the center could be reached at the local rate, thanks to leased lines to the Berlin center; and by May 1984 a further 5,000 connections in the Federal territory were admitted on top of the existing 5,000 connections of the field trial.[^12] Only in 1984 would the "real nationwide premiere" come, then without barriers; as early as 1985 practically all Germans were to be able to dial into Btx with a local call, and those without a device were to use public Btx devices, such as already stood at airports or town halls at the time.[^2] How fragile this was, the Funkausstellung itself showed: according to Computerwoche of September 16, 1983, display errors at the IFA were due to the missing line protocol of the interim solution, not to a lack of quality in the decoders.[^13]

The FAZ wrote in spring 1983 that the Bundespost was disappointed with IBM; a Computerwoche columnist considered this a rumor and thought that Btx project leader Eric Danke must know that complex large contracts rarely run smoothly.[^19]

## A Name Lives On

The modern open-source project "bildschirmtext" calls its server `neu-ulm.py`; it tries to reproduce the original architecture.[^14]

## People and Places

| Name / Place | Role | Chapter |
|---|---|---|
| Ulm/Donau | Btx Leitzentrale with original database[^4] | 4 |
| Düsseldorf, Hamburg, Frankfurt, Munich, Stuttgart | Switching centers 1983[^6] | 4 |
| IBM Deutschland | Development of the network, contract awarded 1981[^1] | 4 |
| Systems Designers Ltd | British company, specification on behalf of IBM Deutschland (according to one account)[^3] | 4 |
| Klaus Peter Ziegler | Author of the Ravensburg Btx paperback, 1984[^15] | 4 |
| Pressegesellschaft Ulm | Publisher of the information sheet "Bildschirmtext aktuell"[^16] | 4 |
| Dieter Lazak | Siemens, described the network concept in 1981[^17] | 3, 4 |

## Sources

[^1]: Museum für Kommunikation Nürnberg (Museumsstiftung Post und Telekommunikation), "Bildschirmtext, ein Videotex-System: Ein Netzwerk vor dem Internet" (Google Arts & Culture, curator Elke Schimanski), https://artsandculture.google.com/story/mwVROPu6jgAeLA, accessed 2026-12.

[^2]: Klaus Peter Ziegler, "Bildschirmtext. Ihr Fernsehgerät wird zum Computer" (Ravensburger Freizeit-Taschenbücher 174), Otto Maier Verlag, Ravensburg 1984 (ISBN 3-473-43174-5; digitized copy: https://www.pagetable.com/docs/btx/books/Bildschirmtext.%20Ihr%20Fernsehgeraet%20wird%20zum%20Computer.pdf), p. 24.

[^3]: Wikipedia (en), "Bildschirmtext", https://en.wikipedia.org/wiki/Bildschirmtext (cited there among others: ETSI ETS 300 072 and Der Spiegel of 13.3.1983), accessed 2026-12.

[^4]: Ziegler, Bildschirmtext (1984), p. 24 f.

[^5]: Jürgen Baums, "Das große Buch zu Btx", DATA BECKER, Düsseldorf 1987 (ISBN 3-89011-056-8; digitized copy: https://www.pagetable.com/docs/btx/books/Das%20grosse%20Buch%20zu%20BTX.pdf), p. 16.

[^6]: Wikipedia (de), "Bildschirmtext", https://de.wikipedia.org/wiki/Bildschirmtext (cited there among others: Der Spiegel No. 32/1980), accessed 2026-12.

[^7]: Ziegler, Bildschirmtext (1984), p. 25.

[^8]: Baums, Das große Buch zu Btx (1987), p. 16 f.

[^9]: Martin Milwich und Albert Ruff, "Bildschirmtext erfolgreich einsetzen. Einsatzmöglichkeiten in Klein- und Mittelbetrieben", Kiehl Verlag, Ludwigshafen 1986 (ISBN 3-470-56741-3; digitized copy: https://www.pagetable.com/docs/btx/books/Bildschirmtext%20erfolgreich%20einsetzen.pdf), p. 14.

[^10]: Column on IBM and the Bundespost (title according to the URL: "btx aufschibm"), Computerwoche, 1.4.1983, https://www.computerwoche.de/article/2847561/btx-aufschibm.html, accessed 2026-12.

[^11]: Ziegler, Bildschirmtext (1984), p. 23.

[^12]: Ibid., p. 23 f.

[^13]: "Loewe behält die Nase vorn", Computerwoche, 16.9.1983, https://www.computerwoche.de/article/2855250/loewe-behaelt-die-nase-vorn.html, accessed 2026-12.

[^14]: GitHub, bildschirmtext/bildschirmtext (README; maintainer Michael Steil), https://github.com/bildschirmtext/bildschirmtext, accessed 2026-12.

[^15]: Ziegler, Bildschirmtext (1984).

[^16]: "Leitlinien vom Top-Management selbst gesetzt: BTX bricht unaufhaltsam durch", Computerwoche, 3.4.1981, https://www.computerwoche.de/article/2876674/btx-bricht-unaufhaltsam-durch.html, accessed 2026-12.

[^17]: Dieter Lazak, "Bildschirmtext - die neue Dimension der Datenfernverarbeitung" (Teil I), Computerwoche, 20.3.1981, https://www.computerwoche.de/article/2875635/bildschirmtext-die-neue-dimension-der-datenfernverarbeitung.html, accessed 2026-12.

[^18]: Dieter Lazak, "Bildschirmtext - die neue Dimension der Datenfernverarbeitung" (Teil II), Computerwoche, 27.3.1981, https://www.computerwoche.de/article/2876032/bildschirmtext-die-neue-dimension-der-datenfernverarbeitung-teil-ii.html, accessed 2026-12.

[^19]: "Danke, Danke!", Computerwoche, 1.4.1983, https://www.computerwoche.de/article/2847563/danke-danke.html, accessed 2026-12.

[^20]: "Bildschirmtext (BTX)", Fernmeldeclub, https://www.fernmeldeclub.de/btx.html, accessed 2026-12.

---

[Back to overview](README.md)
