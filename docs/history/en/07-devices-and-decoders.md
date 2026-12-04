# Chapter 7: Devices and Decoders

*From the Kronach television company Loewe via the Post's sealed connection box to the C64 module: hardware was the bottleneck of Bildschirmtext.*

## The way into the living room: TV, decoder, modem

Anyone who wanted to use Btx in 1983 needed three things: a television as the screen, a decoder that turns the data stream into pictures, and a modem that connects it to the telephone line. The Bundespost required that Btx be operated only with its own modem, and this modem was tied to a fixed hardware ID.[^1] The modem was called DBT-03; it worked at 1,200 bit/s in the receiving direction and 75 bit/s in the sending direction (V.23).[^1][^2] Seals showed whether someone had opened the device: a yellow seal marked an original device, a blue one an opened device, according to the description of a Wikimedia Commons photo of the modem.[^3] The "Große Buch zu Btx" (Big Book of Btx) explains everyday use: in the Post's connection box (modem DBT-03), the telephone number of the nearest exchange is already "burned in"; the subscriber only presses a key.[^4]

## Loewe, Kronach and the first CEPT decoder

The role of pioneer fell to one of the smaller companies in the industry: Loewe Opta of Kronach.[^5] Computerwoche of February 11, 1983, reported that before an online congress in Düsseldorf, Loewe had presented the first production-ready Btx decoder, which handled the new European CEPT standard and also received Prestel; price: 1,000 marks, a color television with built-in decoder 3,500 marks, a professional device with editing keyboard between 5,000 and 6,000 marks.[^6] The report named Philips Kommunikations Industrie as a partner; the first public showings were to be the Hannover Messe and the Berlin Funkausstellung.[^6] The add-on decoder Loewe DBT 01 with a Scart connector came to market at the IFA.[^7]

The assessment of the time: in September 1983 there was practically only one supplier of user devices, namely Loewe; from spring 1984 the others followed, after Valvo, a Philips subsidiary, developed the Europe-wide CEPT decoder in highly integrated technology.[^5] Computerwoche of September 16, 1983, reports that the FTZ in Darmstadt had granted two approvals for Loewe decoders (built-in and non-built-in decoder), and one for the "Jumbo" decoder from Blaupunkt of Hildesheim; a consumer decoder from Blaupunkt for about 3,000 marks had been announced but not yet approved.[^8] Schönrich names Loewe as one of the few exceptions among otherwise reserved consumer electronics manufacturers; a diverse device market emerged only from 1985.[^9]

## Design as art: MOSAIK 2

The design of pages also became a field of research. The program "MOSAIK 2", reachable at *199999#, was developed by Professor Manfred Eisenbeis of the media research group at the Hochschule für Gestaltung Offenbach on behalf of the Bundespost and in cooperation with the Fernmeldetechnisches Zentralamt in Darmstadt, and shows the design possibilities of the CEPT standard.[^10] In the 40-character format, CEPT allowed 32 simultaneously displayed colors from a palette of 4,096, as well as 94 freely definable graphic characters.[^7][^11]

## Second-wave hardware

The television as terminal remained the normal case until microcomputers spread. As hardware examples, the Museum für Kommunikation names the television receiver "MCT 26" from Loewe Opta (1984), the Siemens telephone "Bitel T 3210" (MultiTel) of 1986, which enabled Btx and telephony at the same time, and public Btx terminals from SEL, designed by the designer Luigi Colani and found mainly in banks; for the Commodore C 64 C there was an external decoder module from Siemens.[^12] Computerwoche, by contrast, writes that the "Multitel" terminal was not available until 1987; the sources contradict each other on the year.[^13]

Michael Steil later examined the module: it bears the sticker "Universal Btx Decoder", is a Siemens product with Commodore branding, and contains its own computer with a Motorola MC6803, 64 KB DRAM, 32 KB EPROM and a gate array, because the C64 itself could not display the resolution of 480 by 240 pixels with 32 out of 4,096 colors prescribed by the Post.[^2] The Post's approval requirement made software decoders impossible for a long time; they were allowed only from 1990, provided the picture could be printed.[^2] The German Wikipedia puts it more drastically: the Post did not approve CEPT decoders for home computers, while France's Minitel was widely adopted.[^1] From 1991 there were Btx decoders for Windows 3.0; according to Computerwoche, Telekom and 1&1 offered free plug-and-play sets.[^13] For the Amiga, a dedicated manual by Olaf Winkler appeared in 1991.[^14]

## Austria's answer: the MUPID

The Austrians built their own, more intelligent decoder, the MUPID (Chapter 8). Hermann Maurer writes that Germany kept it off the market for a year to give a simpler German decoder a chance.[^15]

## People and places

| Name / Place | Role | Chapter |
|---|---|---|
| Loewe Opta, Kronach | Pioneer of CEPT decoders[^6] | 5, 7 |
| Blaupunkt, Hildesheim | Manufacturer of the "Jumbo" decoder[^8] | 7 |
| Valvo (Philips subsidiary) | Developed the CEPT decoder chip Europe-wide[^5] | 7 |
| SEL / Luigi Colani | Public Btx terminals, 1986[^12] | 7 |
| Manfred Eisenbeis | Professor at HfG Offenbach, MOSAIK 2[^10] | 7 |
| Olaf Winkler | Author of "Amiga & BTX" (1991)[^14] | 7 |
| Michael Steil | Analysis of the Commodore/Siemens decoder module (2019)[^2] | 7, 10 |
| Offenbach (HfG) | Design research for CEPT[^10] | 7 |
| Hildesheim, Kronach | Manufacturer locations[^16] | 7 |

## Sources

[^1]: Wikipedia (de), "Bildschirmtext", https://de.wikipedia.org/wiki/Bildschirmtext (cited there among others: Der Spiegel Nr. 32/1980), retrieved 2026-12.

[^2]: Michael Steil, "Commodore Bildschirmtext II Decoder Cartridge", pagetable.com, 17.5.2019, https://www.pagetable.com/?p=1310, retrieved 2026-12.

[^3]: Wikimedia Commons, metadata via MediaWiki API query (https://commons.wikimedia.org/w/api.php?action=query&prop=imageinfo&iiprop=extmetadata ...); retrieved 2026-12.

[^4]: Jürgen Baums, "Das große Buch zu Btx", DATA BECKER, Düsseldorf 1987 (ISBN 3-89011-056-8; digitized: https://www.pagetable.com/docs/btx/books/Das%20grosse%20Buch%20zu%20BTX.pdf), p. 53.

[^5]: Klaus Peter Ziegler, "Bildschirmtext. Ihr Fernsehgerät wird zum Computer" (Ravensburger Freizeit-Taschenbücher 174), Otto Maier Verlag, Ravensburg 1984 (ISBN 3-473-43174-5; digitized: https://www.pagetable.com/docs/btx/books/Bildschirmtext.%20Ihr%20Fernsehgeraet%20wird%20zum%20Computer.pdf), p. 24.

[^6]: "Btx-Decoder für CEPT kostet tausend Mark", Computerwoche, 11.2.1983, https://www.computerwoche.de/article/2846314/btx-decoder-fuer-cept-kostet-tausend-mark.html, retrieved 2026-12.

[^7]: Klaus Peter Ziegler, "Bildschirmtext. Ihr Fernsehgerät wird zum Computer" (Ravensburger Freizeit-Taschenbücher 174), Otto Maier Verlag, Ravensburg 1984 (ISBN 3-473-43174-5; digitized: https://www.pagetable.com/docs/btx/books/Bildschirmtext.%20Ihr%20Fernsehgeraet%20wird%20zum%20Computer.pdf), p. 13.

[^8]: "Loewe behält die Nase vorn", Computerwoche, 16.9.1983, https://www.computerwoche.de/article/2855250/loewe-behaelt-die-nase-vorn.html, retrieved 2026-12.

[^9]: Hagen Schönrich, "Mit der Post in die Zukunft. Der Bildschirmtext in der Bundesrepublik Deutschland von 1977 bis 2001" (Geschichte der technischen Kultur 12, Paderborn 2021), summary of the dissertation, https://tu-dresden.de/gsw/phil/ige/tgwg/ressourcen/dateien/gh/Schoenrich-Bildschirmtext_Abstract.pdf, retrieved 2026-12.

[^10]: Jürgen Baums, "Das große Buch zu Btx", DATA BECKER, Düsseldorf 1987 (ISBN 3-89011-056-8; digitized: https://www.pagetable.com/docs/btx/books/Das%20grosse%20Buch%20zu%20BTX.pdf), p. 26.

[^11]: Jürgen Baums, "Das große Buch zu Btx", DATA BECKER, Düsseldorf 1987 (ISBN 3-89011-056-8; digitized: https://www.pagetable.com/docs/btx/books/Das%20grosse%20Buch%20zu%20BTX.pdf), p. 13.

[^12]: Museum für Kommunikation Nürnberg (Museumsstiftung Post und Telekommunikation), "Bildschirmtext, ein Videotex-System: Ein Netzwerk vor dem Internet" (Google Arts & Culture, curator Elke Schimanski), https://artsandculture.google.com/story/mwVROPu6jgAeLA, retrieved 2026-12.

[^13]: Jürgen Hill, "Btx: Als Content noch Geld kostete", Computerwoche, 7.1.2002, https://www.computerwoche.de/article/2640911/btx-als-content-noch-geld-kostete.html, retrieved 2026-12.

[^14]: Olaf Winkler, "Amiga & BTX. Bildschirmtext leichtgemacht", Markt&Technik Verlag, Haar bei München 1991 (ISBN 3-87791-182-X; digitized: https://www.pagetable.com/docs/btx/books/Amiga%20%26%20BTX.%20Bildschirmtext%20leichtgemacht.pdf), front matter.

[^15]: Hermann Maurer, "BTX und MUPID" (and section "Videotex" by Luca Thanei), Austria-Forum (AEIOU), https://austria-forum.org/af/AEIOU/BTX_und_MUPID, retrieved 2026-12.

[^16]: Wikipedia (de), coordinates via MediaWiki API query (https://de.wikipedia.org/w/api.php?action=query&prop=coordinates ...) for Hamburger Sparkasse, Hildesheim, Kronach, Neuss; retrieved 2026-12.

---

[Back to overview](README.md)
