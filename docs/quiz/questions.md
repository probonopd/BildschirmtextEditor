# Btx Quiz: Questions

This file is the source of the Btx quiz on page *1985#. `tools/docs-to-btx/quiz-site.mjs` turns it
into Btx pages; the German version is `fragen.md`.

The format is deliberately simple:

- A group starts with `# Group: Title`. The title appears in the menu of the home page and in the
  page header (at most 24 characters).
- A question starts with `## Question: Short topic`. The topic appears in the contents page but
  does not give the answer away (at most 24 characters).
- Below it come the question text as a paragraph, then three or four answers as a list. The right
  answer is marked `[x]`, every other one `[ ]`; exactly one is right.
- Then comes the explanation as a paragraph. It appears on the "Correct!" page and on the "Wrong"
  page. A reference such as `[^k1]` at the end names the source.
- The source is a footnote `[^k1]: ...` in short form (author, title, year, page), written the way
  the history chapter already names the same source (`docs/history/en`). Labels are unique in the
  whole file.
- On a Btx page every single digit from 0 to 4 counts as a key. The question text and the answers
  therefore contain only numbers of several digits or number words ("two"), never a single digit.

# Group: The technology

## Question: The grid

How many cells make up the screen of a Btx page?

- [ ] 32 columns and 16 rows
- [ ] 80 columns and 25 rows
- [x] 40 columns and 24 rows
- [ ] 64 columns and 48 rows

The decoder works with a grid of 40 columns and 24 rows; every cell holds a character together with its attributes. The server writes the first and the last row itself: the provider name at the top, the input line at the bottom.

## Question: Serial attributes

How do serial attributes differ from parallel ones?

- [ ] They apply only to the first row of the page
- [ ] They need an extra byte per character
- [x] The control character itself occupies a cell

A serial attribute character sits in the text as in teletext: it occupies a cell that stays as a gap and takes effect from there to the right. Parallel attributes occupy no cell; they apply to all characters written afterwards.

## Question: The color palette

How many colors does a Btx page show at once, and how many can it choose from?

- [x] 32 colors from a palette of 4,096
- [ ] 8 colors from a palette of 64
- [ ] 16 colors from a palette of 256
- [ ] 256 colors from 16 million

The color palette has 32 entries, each one of 4,096 possible colors (four bits each for red, green and blue). A color control character picks an entry through one of the four color tables of eight colors each.[^k1]

[^k1]: Ziegler, Bildschirmtext (1984), p. 13

## Question: Colors of your own

How many palette entries may a page redefine itself?

- [ ] All 32
- [ ] Only the first eight
- [x] Entries 16 to 31, so 16 colors
- [ ] None, the colors are fixed

The first 16 entries are fixed: the eight basic colors, their half tones, gray and transparent. A page can redefine entries 16 to 31; by default they repeat the first eight colors.

## Question: Characters of your own

What can a page do with DRCS, the redefinable characters?

- [ ] Store pages in the decoder permanently
- [x] Load characters of its own and write them like text
- [ ] Encrypt the telephone connection
- [ ] Switch the television to another format

DRCS stands for "dynamically redefinable character set". A set holds up to 94 characters; Btx pages used them for logos, typefaces and pictures made of many small colored tiles.

## Question: Block mosaics

How is a block mosaic character built?

- [ ] Four quadrants in two rows
- [ ] Eight fields in one row
- [x] Six fields in two columns and three rows
- [ ] Sixteen dots in four by four

Every cell is divided into two columns and three rows: six small blocks that are each on or off. That makes 64 combinations; the blocks are called sextants.

## Question: Choosing a page

How did you select a page on the decoder?

- [ ] Type the page number between hash and star
- [ ] Type the page name and press Return
- [x] Type the page number between star and hash
- [ ] Dial the number on the telephone dial

You typed star, the page number and hash, for example *30000#. Star and hash are keys of the decoder; they send the control characters INI and TER and belong to no page.[^k2]

[^k2]: Wikipedia (de), "Bildschirmtext"

## Question: The hash key

What does the # key do on its own, without a number before it?

- [ ] It switches the decoder off
- [ ] It confirms a payment
- [x] It turns to the next follow-up page
- [ ] It redials the telephone number

The last letter of a page number names the follow-up page: a, b, c and so on. A single # jumps to the next one; *# goes back one page.

## Question: The data stream

What did the server send over the line for a page?

- [ ] A finished picture of 480 by 240 dots
- [x] A short stream of characters and control characters
- [ ] A fax image of the page
- [ ] A sequence of television pictures

A bitmap of 480 by 240 dots would have taken minutes at 1,200 baud. What was sent was a few hundred bytes: text and control characters that the decoder obeyed one after the other like a small interpreter.

# Group: The history

## Question: A lab moves

Where did the research center of the British Post Office move in 1975?

- [ ] To Dollis Hill in London
- [x] To Martlesham Heath in Suffolk
- [ ] To Darmstadt in Hesse
- [ ] To Cambridge

The Post Office research laboratory moved from Dollis Hill in northwest London to the flat heath of Martlesham Heath in Suffolk. The place is called Adastral Park today.[^g1][^g2]

[^g1]: Wikipedia (en), "Post Office Research Station"

[^g2]: Wikipedia (en), "Adastral Park"

## Question: The idea

What was the basic idea of Viewdata, the British model of Btx?

- [ ] Broadcast pages by radio to every television
- [ ] Replace the telephone network with radio
- [ ] Retrieve programs from video cassettes
- [x] Fetch pages on demand over the telephone line to the television

Sam Fedida of the British Post Office wanted to fetch data from a mainframe over the ordinary telephone line to a modified television. Teletext, by contrast, is broadcast and free to receive.[^g3][^g4]

[^g3]: "A Short History of Prestel"

[^g4]: Wikipedia (en), "Prestel"

## Question: The demonstration

Who first presented Btx to the public in practice at the Berlin radio show in 1977?

- [ ] Christian Schwarz-Schilling
- [x] Kurt Gscheidle
- [ ] Eric Danke
- [ ] Sam Fedida

Postal minister Kurt Gscheidle presented Bildschirmtext at the International Radio Show in 1977. The response was overwhelming: 98 percent of the trade fair visitors surveyed wanted to use the system later.[^g5]

[^g5]: Schönrich, Mit der Post in die Zukunft (2021)

## Question: The FTZ

In which city was the Fernmeldetechnisches Zentralamt of the Bundespost, which tested new services?

- [ ] In Bonn
- [ ] In Ulm
- [ ] In Hamburg
- [x] In Darmstadt

The FTZ tested and approved telecommunications equipment and tried out new services of the Post. From 1980 to 1983 the Btx trial operation ran here.[^g6]

[^g6]: Wikipedia (de), "Fernmeldetechnisches Zentralamt"

[^g7]: Hill, Btx: Als Content noch Geld kostete (2002)

## Question: The field trial

Where did the field trial that tested Btx on a small scale run from 1980?

- [ ] In Hamburg and Munich
- [x] In West Berlin and the Düsseldorf/Neuss area
- [ ] In Darmstadt and Bonn
- [ ] In Ulm and Stuttgart

In both regions 2,000 private people each were allowed to take part. North Rhine-Westphalia and Berlin passed laws of their own for it. [^g8][^g9]

[^g8]: Ziegler, Bildschirmtext (1984), p. 43

[^g9]: Deutscher Bundestag, Drucksache 9/404

## Question: The center

Where was the Btx control center that kept all pages in an original database?

- [ ] In Düsseldorf
- [ ] In Darmstadt
- [x] In Ulm on the Danube
- [ ] In Bonn

About 50 local switching centers surrounded the control center (Leitzentrale). It needed a room big enough for a gymnasium and kept all pages centrally, so that none could get lost.[^g10][^g11]

[^g10]: Baums, Das große Buch zu Btx (1987), p. 16

[^g11]: Ziegler, Bildschirmtext (1984), p. 24 f.

## Question: The launch

When did postal minister Schwarz-Schilling open Bildschirmtext with a symbolic push of a button?

- [ ] In May 1980 in Düsseldorf
- [x] At the start of September 1983 at the radio show in Berlin
- [ ] In November 1984 in Hamburg
- [ ] In January 1993 with Datex-J

He pressed the start button at the International Radio Show in Berlin. Nationwide, the service at first ran only as a transitional operation on the old trial computers.[^g12][^g13]

[^g12]: Museum für Kommunikation Nürnberg

[^g13]: Ziegler, Bildschirmtext (1984), p. 23 f.

## Question: The Haspa hack

What did each call of the CCC's donation page cost?

- [ ] 0.97 DM
- [x] 9.97 DM
- [ ] 99.70 DM
- [ ] 1.97 DM

In November 1984 a CCC member used the ID of the Hamburger Sparkasse to call the page of the club itself about 13,500 times: roughly 135,000 DM, which was given back to the bank.[^g14][^g15]

[^g14]: Borchers, 40 years ago (2024)

[^g15]: Randow, Ein Schlag gegen das System (1984)

## Question: Datex-J

In January 1993 the revised Btx got a new name: Datex-J. What does the J stand for?

- [ ] Jugend (youth)
- [ ] Justiz (justice)
- [x] Jedermann (everyone)
- [ ] Jahresgebühr (annual fee)

Datex-J was the "Datendienst für Jedermann" (data service for everyone) and billed by the minute; critics called it "Datex-Jammer". On top of the telephone charges came 6 pfennigs per minute.[^g7][^g16]

[^g16]: Computerwoche, 20.11.1992

## Question: The end

When did T-Online shut down classic Btx?

- [ ] In the middle of 1985
- [ ] In 1995, when T-Online started
- [ ] Never, it still runs today
- [x] At the turn of the year 2001/2002

Almost all providers had moved their content to the Internet. Many banks still ran their offerings on the old Btx technology until May 2007.[^g7][^g17]

[^g17]: dpa, Pixel-Grafiken und tröpfelnde Daten: BTX startete vor 30 Jahren

# Group: The devices

## Question: The modem

What was the modem called that the Bundespost prescribed for Btx?

- [ ] MCT 26
- [x] DBT-03
- [ ] MUPID
- [ ] Bitel T 3210

The Post prescribed its own modem, which was bound to a fixed hardware ID. In the connection box the telephone number of the nearest switching center was already burned in.[^d1][^d2]

[^d1]: Wikipedia (de), "Bildschirmtext"

[^d2]: Baums, Das große Buch zu Btx (1987), p. 53

## Question: The speed

At what speed did the DBT-03 modem transmit?

- [ ] 300 bit/s in both directions
- [ ] 75 bit/s to the user, 1,200 bit/s to the computer
- [ ] 9,600 bit/s in both directions
- [x] 1,200 bit/s to the user, 75 bit/s to the computer

Pages arrived at the user at 1,200 bit/s (V.23); the input went back at only 75 bit/s. That was enough because a page consists of only a few hundred bytes.[^d1]

## Question: The first decoder

Which company from Kronach presented the first production-ready CEPT decoder in 1983?

- [ ] Blaupunkt
- [ ] Siemens
- [x] Loewe Opta
- [ ] Valvo

Loewe showed the decoder in February 1983 before an online congress in Düsseldorf. It handled the new European CEPT standard and cost 1,000 marks; a color television with a built-in decoder cost 3,500 marks.[^d3]

[^d3]: Computerwoche, 11.2.1983

## Question: The home computer

Why did the Commodore 64 need a decoder module of its own for Btx?

- [ ] It had no connector for a television
- [ ] It did not understand the star and hash keys
- [x] It could not show 480 by 240 dots with 32 of 4,096 colors
- [ ] It was too slow for the telephone network

The Siemens module contains a computer of its own with a Motorola MC6803, 64 KB of DRAM and 32 KB of EPROM. The Post long refused to approve software decoders; they were allowed only from 1990, and only if the picture could be printed.[^d4]

[^d4]: Steil, Commodore Bildschirmtext II Decoder Cartridge

## Question: Public devices

Who designed the public Btx terminals made by SEL, which stood mostly in banks?

- [ ] Dieter Rams
- [ ] Hartmut Esslinger
- [ ] Otl Aicher
- [x] Luigi Colani

The designer Luigi Colani designed the terminals. Another device of the time was the Siemens telephone Bitel T 3210 of 1986, with which one could use Btx and telephony at the same time.[^d5]

[^d5]: Museum für Kommunikation Nürnberg
