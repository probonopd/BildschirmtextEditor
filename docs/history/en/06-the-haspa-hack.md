# Chapter 6: The Haspa Hack (November 1984)

*A donation page for 9.97 DM, a cassette relay in a pocket computer, and a hack that shaped the public image of Btx.*

## A club from Berlin and Hamburg

The Chaos Computer Club was founded on September 12, 1981, in West Berlin, at the table of Kommune I in the offices of the taz newspaper. Its founders were Wau Holland and Klaus Schleisiek; the club developed mainly in Hamburg, where both lived.[^1] Herwart "Wau" Holland died in 2001 at the age of 49.[^2] In early 1984 the first issue of the "Datenschleuder" appeared, the "scientific journal for data travelers".[^1] As a registered page provider, the club was itself present on Btx and ran a "donation page".[^3]

## The warnings

In October 1984 the CCC wrote to data protection authorities and to the Bundespost (the German federal post office); in early November Wau Holland spoke about the system's weaknesses at the data protection conference Datenschutz-Fachtagung (Dafta).[^4] The Dafta was the eighth conference of its kind and took place in Cologne (Köln).[^3][^5] The Post, writes Detlef Borchers in heise online in 2024, did not react to these warnings.[^4]

## What happened that night

The story of the hack can be told in three parts, even though the reports differ in details.[^4][^2][^3]

*The hole.* A Btx page held 1,626 characters, but the character counter counted imprecisely, and excess text was not deleted. Remnants from memory stayed on the screen, among them the password of the Hamburger Sparkasse.[^3] Technically it was a data overflow that sent parts of the main memory of an access computer of the Series/1 type to a user's terminal; an analysis of the memory dump supposedly yielded the ID and plain-text password of a Haspa access.[^1] Computerwoche called it "bit salad" that also made the IDs of other users visible.[^5]

*The action.* With this Haspa ID, a CCC member logged in and called up the paid page of the club itself again and again, which cost 9.97 DM per call. Counting the calls, heise arrives at 13,504 retrievals and a virtual amount of 134,634.88 DM; dpa in 2014 at 13,510 retrievals and roughly 135,000 DM.[^4][^2] Die Zeit likewise named roughly 135,000 marks, which had been returned to the bank, and described how a home computer called up the page about every three seconds; according to Die Zeit the action ran from Saturday 6 p.m. to Sunday 1 p.m.,[^3] whereas heise dates it to the night of November 16 to 17.[^4] According to heise's account, Steffen Wernéry and Wau Holland used a 31-line BASIC program running on an Olivetti M10 pocket computer that operated the keys via the motor relay of the cassette recorder.[^4] According to dpa, Holland described the sound of this automation as "Klack-Klack".[^2]

*The effect.* On November 19, 1984, the CCC sent out its first press release; in the English version it is titled "Bank robbery" and demands a ban on financial transactions via Btx.[^4] The ZDF "heute journal" brought the story to television.[^1] At a demonstration that Computerwoche places in Hamburg, the hackers showed how the page overflow revealed other users' data; the Hamburg data protection commissioner was present, and a spokesman for the Hamburger Sparkasse declared that nobody had broken into the computer or into a customer account, but that they were horrified that the system was less secure than the Post claimed.[^5]

The sum varies only little from source to source: 135,000 marks in 1984,[^5] just under 134,000 D-Mark in 2013,[^9] 134,634.88 DM by the counted retrievals.[^4] Another figure is 134,694.70 DM.[^10]

## What those involved said

Not everyone saw a hack. Eric Danke, at the time project manager at the Bundespost, holds that the CCC never hacked Btx; a password had merely been spied out at an information event of the Haspa.[^2][^4] In 2014 Computerwoche quoted Wernéry as saying that they had been at war with the Post; unauthorized modems were a criminal offense at the time.[^2] A data protection expert, Reinhard Vossbein of the GDD, said that anyone who got into Btx in the next two to three years "deserves to be punished for stupidity".[^5] The Post tried to plug the overflow with a stopgap rule: a page was to contain one character fewer, but the flaw remained.[^5] According to a later interrogation note cited by heise, there was no "hacker paragraph" at the time under which the action could have been prosecuted.[^4]

Vossbein estimated that it would take two to three years to fix the weaknesses of Btx thoroughly. Ulrich Kranz of SCS in Essen criticized users who kept the default passwords from manufacturer brochures and called Datex-P "the medium for the advanced hacker".[^5]

## Hamburg places

The club, the savings bank and the demonstration came from Hamburg; Computerwoche mentions only the city.[^5] A photo on Wikimedia Commons shows the "former headquarters of the HASPA" (building of 1906/07) at Adolphsplatz.[^6] The coordinates of the savings bank are recorded in the places list (places.md).[^7]

## Aftermath

The hack made the CCC famous in a single night; the experts, however, argued about whether it was a hack at all.[^2] In 1988 Wernéry was arrested in Paris over access to a NASA network and spent a week in custody.[^2] On November 30, 1984, Die Zeit wrote that with only about 19,000 subscribers Btx was far from the Ministry's 150,000, and interpreted the CCC coup as a liberating blow that briefly delivered us from the rule of machines.[^3] In 1992 Danke complained that the states had in effect expropriated Telekom with regard to Btx (Chapter 9).[^8]

## People and places

| Name / Place | Role | Chapter |
|---|---|---|
| Herwart "Wau" Holland | CCC co-founder, program and Dafta talk[^1][^4] | 6 |
| Steffen Wernéry | CCC, action during the night[^4] | 6 |
| Klaus Schleisiek | CCC co-founder[^1] | 6 |
| Reinhard Vossbein | GDD board member, quoted in Die Zeit and Computerwoche[^5] | 6 |
| Detlef Borchers | Author of the heise retrospective[^4] | 6 |
| Hamburg (Haspa, CCC) | Location of the savings bank and the club[^1][^5] | 6 |
| Köln | Dafta, 8th data protection conference[^3] | 6 |
| Berlin (taz) | Founding place of the CCC[^1] | 6 |
| Ulrich Kranz | SCS, Essen, called Datex-P "the medium for the advanced hacker"[^5] | 6 |

## Sources

[^1]: Wikipedia (de), "Chaos Computer Club", https://de.wikipedia.org/wiki/Chaos_Computer_Club (cited there among others: ZDF heute journal on the Btx hack), retrieved 2026-12.

[^2]: dpa, "Wie die Illusion sicherer Netze zerstört wurde" (title per URL; 30 years of the Btx hack), Computerwoche, 14.11.2014, https://www.computerwoche.de/article/2785660/wie-die-illusion-sicherer-netze-zerstoert-wurde.html, retrieved 2026-12.

[^3]: Thomas von Randow, "Ein Schlag gegen das System: Ein Computerclub deckt Sicherheitslücken im Btx-Programm der Post auf", Die Zeit Nr. 49, 30.11.1984; English translation "Btx System (1984)" in: German History in Documents and Images / GHI, https://germanhistory-intersections.org/en/knowledge-and-education/ghis:document-22, retrieved 2026-12.

[^4]: Detlef Borchers, "40 years ago: the Btx hack celebrates a happy birthday", heise online, 18.11.2024, https://heise.de/-10040281 (machine-translated version of the German original), retrieved 2026-12.

[^5]: Report on the 8th Dafta in Köln (title per URL: "dafta mit lifetest hacker knacken btx system"), Computerwoche, 23.11.1984, https://www.computerwoche.de/article/2843663/dafta-mit-lifetest-hacker-knacken-btx-system.html, retrieved 2026-12.

[^6]: Wikimedia Commons, metadata via MediaWiki API query (https://commons.wikimedia.org/w/api.php?action=query&prop=imageinfo&iiprop=extmetadata ...); retrieved 2026-12.

[^7]: Wikipedia (de), coordinates via MediaWiki API query (https://de.wikipedia.org/w/api.php?action=query&prop=coordinates ...) for Hamburger Sparkasse, Hildesheim, Kronach, Neuss; retrieved 2026-12.

[^8]: Article on the Datex-J launch (headline as retrieved: "Zum Datex-J-Start erhebt die Telekom eine Nutzungsgebühr"; URL title: "Comeback für Btx im Datex-J mit überarbeiteter Konzeption"), Computerwoche, 20.11.1992, https://www.computerwoche.de/article/2828641/comeback-fuer-btx-im-datex-j-mit-ueberarbeiteter-konzeption.html, retrieved 2026-12.

[^9]: "Pixel-Grafiken und tröpfelnde Daten: Btx startete vor 30 Jahren", Computerwoche, 27.8.2013, https://www.computerwoche.de/article/2742137/btx-startete-vor-30-jahren.html, accessed 2026-12.

[^10]: "Bildschirmtext (BTX)", Fernmeldeclub, https://www.fernmeldeclub.de/btx.html, accessed 2026-12.

---

[Back to overview](README.md)
