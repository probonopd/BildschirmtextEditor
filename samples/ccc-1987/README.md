# Chaos Computer Club, February 1987

`ccc-1987.btl` is a real BTL file: the pages of the Chaos Computer Club's Btx offering
(*655321#) as delivered to the Btx center. Its file header gives 20 February 1987,
23:59:53, and holds the InfoTool licence number "ITS30674" and the string "InfoCept03".
BTL files are the page libraries of InfoTool, Btx software of InfoTeSys ("Das große Buch zu
BTX", pp. 376-377).

Source: Hans Hübner's retrotex (https://code.netzhansa.com/hanshuebner/retrotex), file
`btl/ccc.btl`, added in commit 353cdda (24 November 2024) and removed two days later; used
with his permission. The content is treated as public domain in this project.
sha256 `51f77660f1d2ed36c94b9baedcf7052b2e7872ea7aca6f6d747ae5d534adef87`.

The file has 255 records. 239 of them are pages of provider 655321; the editor leaves out
the few pages of other numbers (0a, 1a, 3a, 4a, 5a, 99a, 65532a, 655322a, 655329a and two
pages 008870...) and imports dialog and message pages as pictures only. Some choices lead to
pages the file does not contain: it was an update, not the whole offering.

The editor does not ship it as an offering: the reference corpus already serves the CCC pages
as *655321#, converted from another source without the decoder definitions.
`tests/unit/btl.test.js` reads this file and checks the reader and writer of
`core/io/btl.js` against it; `docs/btl-format.md` collects what is known about the format.
