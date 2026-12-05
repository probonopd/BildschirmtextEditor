# CEPT Videotex presentation layer data syntax - reference for decoder, renderer, encoder

Target: German Bildschirmtext (Btx), CEPT Profile 1. Primary source: [T101C] (ITU-T T.101 Annex C
"Data Syntax II" = CEPT T/CD 06-01). Secondary: [T101] main body and the community byte list [CB]. [ETS072]
(Nov 1990; = CEPT T/TE 06-01 Issue 6, Oct 1988; formerly T/CD 06-01) HAS BEEN CONSULTED, together with the
draft amendment [ETS072A1] (May 1996).
Main finding: ETS Annex A is the same document as T.101 Annex C (same Part/clause numbering, same tables,
same wording). "ETS agrees" below therefore means "identical clause"; the real differences are collected in
section 7.1 (items marked ETS) and the new sections 3.2.1, 4.9 and 7.3.

## Sources

All documents are public; locations inside them are cited by printed page and clause as in the original.
`sh tools/fetch-specs.sh` downloads them for local work (they are not part of this repository).

- [T101C] CCITT (ITU-T) Recommendation T.101, Annex C, "Data Syntax II for international interactive videotex
  service" (= CEPT T/CD 06-01), in: CCITT Blue Book, Annex to Fascicle VII.5, Annex II, Melbourne 1988
  (document COM VIII-131-E), International Telecommunication Union, Geneva. Scan from the ITU Library and
  Archives: https://search.itu.int/history/HistoryDigitalCollectionDocLibrary/4.260.43.en.1045.pdf
  "AC" = this Annex; "PDF p." = page of that PDF file (1-based), "P1 p." = printed page of Part 1.
- [T101] ITU-T (CCITT) Recommendation T.101 (11/1988), "International interworking for videotex services"
  (Malaga-Torremolinos 1984; amended at Melbourne 1988), Blue Book Fascicle VII.5, reedition by ITU.
  https://www.itu.int/rec/T-REC-T.101-198811-S
- [ETS072] ETSI ETS 300 072, "Terminal Equipment (TE); Videotex presentation layer protocol; Videotex
  presentation layer data syntax", First edition, November 1990, European Telecommunications Standards
  Institute, Sophia Antipolis. "ETS" = its Annex A (Data Syntax), cited as "ETS P<part> <clause> p.<printed page>".
  https://www.etsi.org/deliver/etsi_i_ets/300001_300099/300072/01_60/ets_300072e01p.pdf
- [ETS072A1] ETSI, "Amendment A1 to ETS 300 072", draft prA1, May 1996 (reference RE/TE-01040).
  https://www.etsi.org/deliver/etsi_i_ets/300001_300099/300072/01_40_47/ets_300072e01p_a1o.pdf
- [ETS076] ETSI ETS 300 076, "Terminal Equipment (TE); Videotex; Terminal Facility Identifier (TFI)",
  Third edition, December 1994 (Part 10 of the data syntax).
  https://www.etsi.org/deliver/etsi_i_ets/300001_300099/300076/03_60/ets_300076e03p.pdf
- [CB] Peter Marschat, "CEPT-Codes für BTX" (community byte list of the alphamosaic C0 commands), in the
  bildschirmtext project, doc/CEPT-Codes für BTX.md.
  https://github.com/bildschirmtext/bildschirmtext/blob/master/doc/CEPT-Codes%20f%C3%BCr%20BTX.md

---------------------------------------------------------------------------------------------------

Conventions
- "AC P1 3.3" = Annex C, Part 1, section 3.3. Parts: 0 General, 1 Alphamosaic, 2 Geometric,
  3 Photographic, 4 DRCS, 5 Color, 6 Format, 7 Transparent, 8 Reset, 9 Telesoftware (empty),
  10 TFI, 11 Timing, App.1 Conformance, App.2 Profiles.
- Column/row notation "c/r" = column c (b7..b5), row r (b4..b1): byte = c*16 + r. 4/1 = 0x41.
- PDF page = printed page + 4 for Part 0/1 (Table 5 printed p.81 = PDF p.85), see the table list at the end of section 8.
- "ETS P1 3.2 (p.75)" = ETS 300 072 Annex A, Part 1, clause 3.2, printed page 75 (Part 4, 5, 6, 8, 11 pages are
  per-part; Table 8 = p.81, Tables 9-13 = pp.82-86).
  "ETS AnnB" = Annex B (Conformance, Issue 5 May 1988), "ETS AnnC" = Annex C (Profiles, Issue 6 Oct 1988).
- (U) = still unknown or uncertain after consulting both Annex C and ETS 300 072 (not specified in either, or
  figure unreadable); (derived) = deduced by us from the text, not stated.
- Both scans are images with machine-read text; every table below was checked against the page image unless marked (U).
- US = 0x1F (1/15), ESC = 0x1B, CSI = 0x9B (8-bit) or ESC 0x5B (7-bit).

---------------------------------------------------------------------------------------------------

## 1. Scope and profiles

### 1.1 What Annex C is
- Annex C is one of three T.101 data syntaxes (DS I, II, III). DS II is identified in the "complete
  code" environment by `ESC 2/5 4/4` (DS I: 4/3, DS III: 4/1); `ESC 2/5 4/0` ends it. (T.101 main 6.x, lines 224-232)
- T.101 7.2.3: the content attribute "Profile" of DS II takes values 0 (unspecified) or 81..92.
- Annex C note on the title page: "corresponds to CEPT T/CD 06-01 presentation layer data syntax".
- ETS Foreword: T/CD 06-01 = T/TE 06-01 = ETS 300 072; companion parts are separate ETSs: Part 2 geometric =
  ETS 300 073 (T/TE 06-02), Part 7 transparent = ETS 300 074 (06-03), Part 9 processable data = ETS 300 075 (06-04;
  the ETS contents page says 06-06), Part 10 TFI = ETS 300 076 (06-05). ETS 300 072 itself contains only
  Parts 0, 1, 3, 4, 5, 6, 8, 11 (Parts 2, 7, 9, 10 are "Refer to ..."), plus Annex B (conformance) and Annex C (profiles).
- Profile switching (ETS AnnC 5, p.4): `ESC 2/5 4/4 <profile> 4/0`; alphamosaic profile 6/0 = P1, 6/1 = P2, 6/2 = P3,
  6/3 = P4; geometric 6/8, 6/9; ASCII 7/14 (TFI). Recognized only inside an alphamosaic VPDE; exactly one alphamosaic
  or ASCII profile per command; it stays default until another selection or ISO 2022 termination; after switching
  nothing may be assumed about screen contents. (6/0-6/3 are the PROFILE identifiers; section 3.9.5 uses the same codes in the TFI reply.)
- ETS prA1 (May 1996, draft, additions only): Part 0 1.2.2 gets two display structures (theoretical layers
  WITHOUT a separate geometric layer entry, or "time dependent display order" = one layer, last received VPDE wins);
  references to T.101 Annex C / T.52 for Arabic, Hebrew, Chinese, Cyrillic sets; new Part 1 3.3.3 bidirectional
  Latin/Arabic controls; new Profile 5 (parallel attributes + extended FEs + Chinese). None of this is Btx.

### 1.2 Data structure (AC P0 1.1.1)
- Stream = Videotex Presentation Data Elements (VPDE) = VPCE + data. A VPCE is `US X`.
- Default state: the stream is alphamosaic data. `US` followed by a byte of columns 4-7 is the
  alphamosaic VPCE - this is exactly the **APA** command (`US row col`). A VPDE ends at the next US.
- VPCE assignment (AC P0 1.1.1):

| VPCE | Meaning |
|---|---|
| US 2/0, US 2/1 | Terminal Facility Identifier (TFI) (Part 10) |
| US 2/3 | Define DRCS (Part 4) |
| US 2/6 | Define COLOR (Part 5) |
| US 2/13 | Define FORMAT (Part 6) |
| US 2/14 | Timing control / WAIT (Part 11) |
| US 2/15 | RESET / service break (Part 8) |
| US 4/0..7/15 | Alphamosaic data (APA, see 3.1) |
| US 3/0 | reserved (geometric per "Montpellier" version) |
| US 3/1 | geometric 3D; US 3/2 geometric 2D |
| US 3/4 | photographic pixel data; US 3/5 photographic table data |
| US 3/11 | sound (confirmed, ETS P0 1.1.1 p.3) |
| US 3/12 | private use |
| US 3/14 | telesoftware (Part 9 is empty, "for further study") |
| US 3/15 | transparent data (Part 7) |

- Default values: a field equal to its default should be omitted; if sent, the terminal's behavior is not guaranteed (AC P0 1.1.2 = ETS P0 1.1.2, p.3).
- VPCE table = ETS P0 1.1.1 (p.3): identical. US 3/12 private use, US 3/0 reserved (Montpellier geometric).
- Display structure (ETS P0 1.2.2, p.5): same 5 layers as AC; A1 revises it (see 1.1).

### 1.3 Profiles (AC App.2 section A, PDF pp. 363-365)
ETS AnnC 1-4 (pp.2-4) agree with the table below, with the corrections noted after it.

| Profile | Coding | Attribute mode | Content |
|---|---|---|---|
| **1** (first horizon) | **8-bit** | serial AND parallel | Parts 0, 1 (8-bit), 4 (except 4.2.2), 5, 6, 8, 10 of App.1 conformance |
| 2 | 7-bit | parallel only | simple alnum + some G2 (2/3 2/4 2/6 2/12-2/15 3/0 3/1 4/1 4/2 4/3 4/8 4/11 6/10 7/10), simple mosaics, all format effectors, parallel attributes, implicit scrolling of whole screen, 24x40 |
| 3 | 7-bit | serial only | simple alnum, simple mosaics, simple FEs (APB APF APD APR APU CS APH), serial attributes without Stop Conceal |
| 4 | 7-bit | serial only | as 3 but all (extended) format effectors |

Profile membership per ETS AnnC 1 (p.2): Profile 1 = "first horizon", 8-bit, satisfies ONLY Annex B Parts 0, 1 (8 bit), 4 (except 4.2.2),
5, 6, 8, 10. Parts 7 (transparent), 9 (processable data) and 11 (timing) are NOT listed for Profile 1, although Annex B 11 says
"all timing control shall be executed" for any service that uses it (correction to the earlier table, which listed P7 and P11 as Profile 1).
Profile 2 (ETS AnnC 2): ETS requires 1.1.1 AND 1.1.2 (whole alphanumeric repertoire, with a fall-back presentation, preferably an
approximation, for glyphs that cannot be shown) - not the G2 subset in the T.101 App.2 text quoted above; also 1.2.1, 1.3 (all FEs),
1.4.1, 1.4.6.1 (implicit scrolling of the whole screen), 1.5-1.7, 1.8 Greek if capable, 6.2.1. Notes: background colors, lining and box need a space
(parallel on 7 bit), double height/size cannot be used on adjacent rows. Profile 3: 1.1.1, 1.2.1, 1.3.1, 1.4.2 (no STC), 1.5-1.8, 6.2.1;
serial attributes "usually require a space". Profile 4 = 3 with all FEs (1.3).
Profile 1 requirements (AC App.1 = ETS Annex B, Issue 5 May 1988, pp.1-8; every row below agrees with ETS AnnB, clause in brackets):

| Area | Required in Profile 1 |
|---|---|
| Part 0 | recognize all VPCEs (AnnB P0) |
| P1 1.1 (AnnB 1.1.1, 1.1.2) | G0 table 8 except 2/3, 2/4, 4/0, 5/11-5/14, 6/0, 7/11-7/14 (national positions, fall-back chars allowed); all G2 alnum (1.1.2: all 405 repertoire characters recognized and presented); Greek primary set only for terminals with Greek capability |
| P1 1.2 (1.2.1, 1.2.2) | all block mosaics, smoothed mosaics, line drawing, misc chars |
| P1 1.3 (1.3.1, 1.3.2) | all format effectors (RPT, APA, CAN, SP, DEL, HMS, RMS, APB/APF/APD/APU/APR/APH/CS) |
| P1 1.4.1 (and 1.4.2 "simultaneously", ETS Fig 1b) | parallel: fg, bg colors, lining, NSZ/DBH/DBW/DBS, flash/steady, conceal/stop conceal, invert, box |
| P1 1.4.2 | serial: alpha+mosaic fg, NBD/BBD, lining, **NSZ and DBH only**, flash/steady, conceal/stop conceal, box |
| P1 1.4.3 | extended: flash states (FSH STD IVF RIF), rates (FF1-3, ICF, DCF), marking (fall-back: normal flash / non-marking; the fall-back for flash states AND rates is Normal Flash) |
| P1 1.4.4 | full row: fg, bg, lining, normal size, normal flash, steady, invert, window, conceal, protecting (fall-back: non-protecting) |
| P1 1.4.5 | full screen: **background color only** |
| P1 1.4.6 (1.4.6.1, 1.4.6.2) | implicit scrolling; extended: ONE scrolling area, implicit and explicit scrolling |
| P1 1.5 | all device controls recognized; Cursor On/Off executed |
| P1 1.6-1.9 | 7 or 8 bit coding; character set invocation (3.1.2/3.1.3); designation of the 4 fixed sets (3.4.3) and, for Greek-capable terminals, the Greek set (3.4.4); invocation of 4 color tables (3.5.6) |
| P4 (4.1-4.5) | designation of ONE DRCS set; default ICS; SDC type 2 for 12x10, 12x12, 6x10, 6x12, 6x5, 6x6; basic (1 bit) and color (4 and 16 colors; 4 transitional); direct coding only; one set of 94 basic DRCS characters |
| P5 (5.1-5.2.4) | color map of 32 colors; 4 fixed CLUTs; 2 DCLUTs (one for 4-color, one for 16-color DRCS); RGB loading only; only colors 16-31 of one color map (ICT 2/0 2/0) redefinable; SUR 4 for color map, SUR 5 for the 4-color DCLUT |
| P6 (6.1, 6.2.1, 6.2.2) | all codings recognized; 24x40 and 20x40 executed; wraparound ON/OFF executed |
| P7 | NOT in the Profile 1 list (ETS AnnC 1); defined in ETS 300 074 (T/TE 06-03); AC App.1 says "fully executed" |
| P8 | all resets recognized, those for implemented displays executed (AnnB Part 8) |
| P10 | all TFI sequences executed (defined in ETS 300 076) |
| P11 | NOT in the Profile 1 list (ETS AnnC 1); AnnB Part 11: "all timing control shall be executed" |
| Geometric, photo, telesoftware | not part of the Profile 1 conformance list ("for further study" / recognize only) |

Note: 8x10, 4x10, 4x5 DRCS matrices (AC P4 4.2.2 = AnnB 4.2.2, "8 dot type matrices") are excluded from Profile 1; they are an optional alternative
only if the terminal can translate to/from 12x10-type matrices. 4-color DRCS is "acceptable for a transitional period" (AnnB 4.3.2). Annex B 5.2.4 (Reset) is empty in the ETS.
Annex B definitions: RECOGNIZE = determine the syntactic form, not necessarily the semantics; EXECUTE = process so that the information of this and following sequences can be displayed; PRESENT = display the information (and, for controls, the information affected).
**Mandatory for Btx (Profile 1), in short**: 8-bit codes; both C1 sets and both attribute modes (parallel complete; serial subset NSZ and DBH only, no invert, no DBW/DBS);
all four fixed sets + L set; all FEs; full-row attributes (fg, bg, lined, NSZ, normal flash, steady, invert, window, conceal, protect (fall-back non-protecting)); full-screen background only; CT1-CT4;
extended flash and marking (fall-back normal flash / non-marking); one scroll area with implicit + explicit scrolling; CON/COF executed, other device controls recognized;
24x40 and 20x40, wraparound on/off; one DRCS set of 94 characters (basic 1 bit; color 4 and 16 colors; direct coding; SDC type 2 for 12x10 12x12 6x10 6x12 6x5 6x6; default ICS);
color map 32 / 4 CLUTs / 2 DCLUTs, RGB loading, colors 16-31 and the 4-color DCLUT redefinable (SUR 4 and 5); all resets recognized; TFI executed.
Out of scope for this reference: geometric (Part 2) and photographic (Part 3) displays.

---------------------------------------------------------------------------------------------------

## 2. Code structure

### 2.1 Code tables
- (ETS P1 3.0 p.70, 3.7.1 p.93: base is ISO 646 / ISO 2022 / ISO 6937; only 1 set in use in 7-bit, 2 in 8-bit.)
- 7-bit environment: 128 positions. C0 = columns 0-1, GL = columns 2-7 (0x20-0x7F). C1 control functions are reached as `ESC Fe` with Fe = 4/0..5/15 (AC P1 3.3).
- 8-bit environment: C0 = 0x00-0x1F, GL = 0x20-0x7F, C1 = 0x80-0x9F, GR = 0xA0-0xFF.
- Default 8-bit invocation: G0 -> GL, G2 -> GR (AC P1 3.1.4, P8 3.2). Positions GR 10/1..15/14 are used (3.8.1; 3.1.4 says "columns 10-14", 3.1.3/P8 say "10-15": inconsistent, treat 0xA1-0xFE as defined, 0xA0 and 0xFF as not defined). ETS has the same three statements (P1 3.1.4 p.74: "columns 10-14"; 3.8.1 p.95: 10/1-15/14). Resolved from the ETS Table 9 image (p-103): positions 2/0 and 7/15 are shaded/empty, so A0 and FF are NOT characters (ETS P1 3.8.1).
- Positions 2/0 (SPACE) and 7/15 (DEL) of GL are not part of the 94-sets: 2/0 = SP, 7/15 = DEL always control-like (3.4.1: "2/0 is SPACE and 7/15 is DELETE").
- Sets: 5 fixed sets (G0 Table 8, G2 Table 9, L Table 10, G1 Table 11, G3 Table 12) + DRCS (AC P1 3.0).
  In the 7-bit environment only one set is "in use" in columns 2-7; in 8-bit two (GL, GR) (3.0).

### 2.2 C0 primary control set (AC P1 Table 5, PDF p.85, verified on image; ETS P1 3.2 Table 5 p.76, identical; notes: 1/15 also US, empty = reserved, shaded = reserved for G sets)
| Hex | c/r | Name | Function |
|---|---|---|---|
| 00 | 0/0 | NUL | no-op |
| 08 | 0/8 | APB | active position back |
| 09 | 0/9 | APF | active position forward |
| 0A | 0/10 | APD | active position down |
| 0B | 0/11 | APU | active position up |
| 0C | 0/12 | CS | clear screen |
| 0D | 0/13 | APR | active position return (to column 1 of same row) |
| 0E | 0/14 | SO / LS1 | invoke G1 into GL |
| 0F | 0/15 | SI / LS0 | invoke G0 into GL |
| 11 | 1/1 | CON | cursor on |
| 12 | 1/2 | RPT | repeat, followed by 1 parameter byte |
| 14 | 1/4 | COF | cursor off |
| 18 | 1/8 | CAN | cancel (blank to end of row) |
| 19 | 1/9 | SS2 | single shift G2 |
| 1B | 1/11 | ESC | escape |
| 1D | 1/13 | SS3 | single shift G3 |
| 1E | 1/14 | APH | active position home |
| 1F | 1/15 | APA / US | APA (parameters follow), also the Unit Separator |

All other C0 positions (0/1-0/7, 1/0, 1/3, 1/5-1/7, 1/10, 1/12) are "reserved for future standardization, shall not be used" (Table 5 note 2).
CB lists 00-07, 10, 13 (INI, "*"), 15-17, 1A, 1C (TER, "#") as Btx protocol/key codes; Annex C does not define them (see section 7).

### 2.3 C1 supplementary control sets (AC P1 3.3, Tables 6 and 7, PDF pp. 87, 88, verified on image; ETS P1 3.3, 3.3.1, 3.3.2 pp.77-79, identical; 7-bit = ESC Fe, Fe 4/0-5/15, 8-bit 8/0-9/15)
Two alternative C1 sets; exactly one is invoked at any time; it determines the attribute mode.
- Serial C1 set: designated by `ESC 2/2 4/0` (hex `1B 22 40`) -> "serial mode".
- Parallel C1 set: designated by `ESC 2/2 4/1` (hex `1B 22 41`) -> "parallel mode".
- Switching the C1 set switches the mode; parallel attributes keep their values while serial mode is active but have no effect (AC P1 1.2.2).
- 8-bit byte = 0x80 + (Fe - 0x40); 7-bit = ESC Fe.

| 8-bit | 7-bit (ESC +) | Serial set (Table 6) | Parallel set (Table 7) |
|---|---|---|---|
| 80 | 40 | ANK (ABK) alpha black | BKF black foreground |
| 81 | 41 | ANR alpha red | RDF red fg |
| 82 | 42 | ANG alpha green | GRF green fg |
| 83 | 43 | ANY alpha yellow | YLF yellow fg |
| 84 | 44 | ANB alpha blue | BLF blue fg |
| 85 | 45 | ANM alpha magenta | MGF magenta fg |
| 86 | 46 | ANC alpha cyan | CNF cyan fg |
| 87 | 47 | ANW alpha white | WHF white fg |
| 88 | 48 | FSH flash | FSH flash |
| 89 | 49 | STD steady | STD steady |
| 8A | 4A | EBX end box | EBX end box |
| 8B | 4B | SBX start box | SBX start box |
| 8C | 4C | NSZ normal size | NSZ normal size |
| 8D | 4D | DBH double height | DBH double height |
| 8E | 4E | DBW double width | DBW double width |
| 8F | 4F | DBS double size | DBS double size |
| 90 | 50 | MBK mosaic black | BKB black background |
| 91 | 51 | MSR mosaic red | RDB red bg |
| 92 | 52 | MSG mosaic green | GRB green bg |
| 93 | 53 | MSY mosaic yellow | YLB yellow bg |
| 94 | 54 | MSB mosaic blue | BLB blue bg |
| 95 | 55 | MSM mosaic magenta | MGB magenta bg |
| 96 | 56 | MSC mosaic cyan | CNB cyan bg |
| 97 | 57 | MSW mosaic white | WHB white bg |
| 98 | 58 | CDY conceal display | CDY conceal display |
| 99 | 59 | SPL stop lining | SPL stop lining |
| 9A | 5A | STL start lining | STL start lining |
| 9B | 5B | CSI | CSI |
| 9C | 5C | BBD black background (OCR "BBO") | NPO normal polarity |
| 9D | 5D | NBD new background | IPO inverted polarity |
| 9E | 5E | HMS hold mosaic | TRB transparent background |
| 9F | 5F | RMS release mosaic | STC stop conceal |

Color index of the 8 color controls = low 3 bits (0 black, 1 red, 2 green, 3 yellow, 4 blue, 5 magenta, 6 cyan, 7 white), index into the currently invoked CLUT (AC P5 2.0).
Serial set has no invert; no transparent background control (use NBD/BBD; full-row TRB via full-row attribute). Serial STOP CONCEAL needs `CSI 4/2` (3.5.1).
Mnemonics resolved with ETS P1 2.3.1(b) (p.53): serial 4/0 is spelled "ABK ALPHA BLACK" in the repertory text and ANR/ANG/ANY/ANB/ANM/ANC/ANW for the others (ABK is the ETS spelling; ANK appears nowhere in the ETS text, so use ABK/ANK as synonyms); "BBO" = BBD (ETS P1 2.3.2(b) p.57 and Table 6).
ETS P1 2.3 (p.51): serial controls occupy one cell, which is "generally displayed as a SPACE"; "combinations of control functions may be applied at one character location" (several markers can sit on one cell). See 3.2.1 for the set-at question.

### 2.4 Graphic set designation (AC P1 3.4.3, 3.7, 3.8)
Designation `ESC I F`; I selects target G-register, F selects the set:

| Target | I | | Set | F |
|---|---|---|---|---|
| G0 | 2/8 (0x28) | | G0 primary (Table 8) | 4/0 (0x40) |
| G1 | 2/9 (0x29) | | G1 mosaic 2nd supp. (Table 11) | 6/3 (0x63) |
| G2 | 2/10 (0x2A) | | G2 supplementary (Table 9) | 6/2 (0x62) |
| G3 | 2/11 (0x2B) | | G3 mosaic 3rd supp. (Table 12) | 6/4 (0x64) |

Greek primary set (ETS P1 3.4.4 p.87, Table 13 p.86; optional, Annex B 1.1.1/1.8): `ESC 2/8 2/1 4/0` into G0, `ESC 2/9 2/1 4/0` G1, `ESC 2/10 2/1 4/0` G2, `ESC 2/11 2/1 4/0` G3. Not needed for Btx.
ETS P1 3.4.3 (p.87) lists the same 16 sequences as above ("the default position is shown in brackets"). Any set can be designated to any register (16 combinations, e.g. `1B 28 63` = G1 mosaic into G0). The L set (Table 10) is not designatable; it is invoked only by serial C1 5/0-5/7.
Defaults (AC P1 1.5.6, 3.1.4): G0 = primary, G1 = mosaic (Table 11), G2 = supplementary (Table 9), G3 = Table 12.
Note: the Annex lists the designation sequences with the targets "to (GO)" etc. in OCR-degraded form; the I values 2/8..2/11 and F values are from 3.4.3 plus CB (identical).

DRCS designation (AC P4 5.0): `ESC I F` with I = 2/(k+i), k = 8 (first repertory) or 12 (second repertory), i = 0..3 for G0..G3; F = the ISO 2375 final byte if registered, else the two bytes `2/0 Fx` (Fx in 4/0-7/14 as given in the ICS of the header). Example: `1B 28 20 40` = DRCS (non-registered, F=4/0, first repertory) into G0 (matches CB). Second repertory into G0: `1B 2C 20 40` (derived from the rule, ETS P4 5.0 p.15 "k: 8 or 12"; not used in practice).

### 2.5 Invocation (shifts) (AC P1 3.1.2, 3.1.3, 3.7.2, 3.8.2; ETS P1 3.1.2-3.1.3 pp.72-73, 3.7.2 p.93, 3.8.2 p.95, Figures 2 and 3, identical)
| Name | Bytes | Effect | 7-bit | 8-bit |
|---|---|---|---|---|
| SI / LS0 | 0F | G0 -> GL (cols 2-7) | yes | yes |
| SO / LS1 | 0E | G1 -> GL | yes | yes |
| LS2 | ESC 6E (6/14) | G2 -> GL | yes | yes |
| LS3 | ESC 6F (6/15) | G3 -> GL | yes | yes |
| LS1R | ESC 7E (7/14) | G1 -> GR (cols 10-15) | - | yes |
| LS2R | ESC 7D (7/13) | G2 -> GR | - | yes |
| LS3R | ESC 7C (7/12) | G3 -> GR | - | yes |
| SS2 | 19 (1/9) | next ONE character from G2 | yes | yes |
| SS3 | 1D (1/13) | next ONE character from G3 | yes | yes |

- Default state: G0 in GL; (8-bit) G2 in GR. There is no LS0R: GR can only hold G1, G2 or G3.
- The single shift takes the next graphic byte from GL position and looks it up in G2/G3. Diacritic composition: `SS2 4/x letter` in 7-bit, or `0xC0|x letter` in 8-bit with G2 in GR (see 4.3).
- L set: activated by serial C1 5/0-5/7 (MBK-MSW). Deactivated by any of: serial C1 4/0-4/7 (ANK-ANW), invocation of the parallel C1 set, "entering new line" (start of each row), invocation of any G set into columns 2-7 (AC P1 3.1.2, 3.1.3 note; 2.3.1(b)). It shifts back to "the previously invoked G set".

---------------------------------------------------------------------------------------------------

## 3. Control functions in detail

### 3.1 Format effectors / cursor (AC P1 2.2, 3.2.1; ETS P1 2.2 pp.49-50, 3.2.1 p.75, identical wording)

| Code | Behavior |
|---|---|
| APB 08 | col-1; at column 1 -> last column of previous row; at (row 1, col 1) -> last position of last row of the defined display area. With implicit scrolling in a scroll area: APB on first position of the area scrolls down (2.3.12(a)). |
| APF 09 | col+1; at last column -> column 1 of next row; at last position of last row -> (1,1). Scrolls up in a scroll area at its last position. |
| APD 0A | row+1, same column; on last row -> first row. APD on lowest row of a scrolling area scrolls up. |
| APU 0B | row-1; on first row -> last row. APU on uppermost row of scroll area scrolls down. |
| APR 0D | column 1 of the same row. |
| APH 1E | (1,1). Resets parallel attributes (Table 2). |
| CS 0C | active position to (1,1); ALL positions filled with SPACE; defaults restored for defined-display-area bg/fg, parallel attributes, markers, color table (CT1), scrolling area. NOT reset: full-screen background, device controls (Table 2, PDF p.29). |
| CAN 18 | fill from the active position to END of row inclusive with SPACE; active position returns to where it was; deletes all serial markers to the right of (and at?) the active position up to row end (Table 2 note 2). |
| SP 20 | writes a space (copies the background; with invert copies the foreground color); advance one position (wraps like APF). |
| DEL 7F | mosaic mode: advances one position, vacated cell obliterated with the foreground color (a solid block), attributes remain. Alphanumeric mode: advances and displays the DELETE graphic character in the cell (glyph resolved: SM34 "delete", a small filled SQUARE, ETS P1 2.1.1 p.35, image p-055; coded "Gx 7/15", i.e. 7/15 in any G set; Table 8 shows 7/15 empty/shaded). Wraps like SP. |
| RPT 12 n | repeat the immediately preceding **complete graphic character (including SPACE and DEL)** n times. n = low 6 bits of the parameter byte, which is from columns 4-7 (4/0..7/15). The character itself is not counted: 4/1 = 1 extra copy, 7/15 = 63 (CB agrees: 41..7F = 1..63). 4/0 = 0 copies (derived). Not applicable to control characters. A composed (diacritic+letter) character as "preceding complete graphic character" is (U; ETS P1 3.2.1 p.75 has the same text, "does not apply to control characters"). |
| APA 1F r c | see below |

**APA** (AC P1 3.2.1): `US` followed by row byte then column byte, each 4/0-7/14, value = 6 low bits (b6 is the MSB of the 6 useful bits? text says "6 useful bits (bit 6 being the most significant)" i.e. value = byte - 0x40). 1-based: `1F 41 41` = top-left. Row 0 / col 0 (4/0) is "for private use". Default range 1..24 x 1..40, so row byte 0x41-0x58, column 0x41-0x68 (CB agrees). If the format exceeds 63 rows or 63 columns, the row (or column) parameter is two bytes with 12 useful bits, MSB first; then APA has 4 bytes (`1F 40 41 40 41` = (1,1)). The first character received afterward is displayed at the addressed location. APA addressing is relative to the defined display area and independent of scrolling; it may cross scroll-area borders (2.3.11). APA resets parallel attributes (Table 2; 2.2 "except ... CS, APA, APH").

Position wrap (ETS P1 2.2 p.49: APF/SP/DEL on the last position of the frame -> first position, APB on (1,1) -> last position of last row, APD/APU wrap to the other end): always wraps (wraparound ON by default, Part 6; no scroll if no scrolling area is defined? implicit scrolling is "active" by default (Table 3; ETS P1 1.5.2 p.14), "No defined scrolling area" - so the whole screen wraps around; scroll only inside a defined scrolling area). Resolved by reading ETS P1 2.3.12 (p.65): scrolling acts on "the selected part of the screen", i.e. a CSA-defined area; with none defined nothing scrolls and the 2.2 wrap rules apply (derived; no sentence says this explicitly).
Overall rule for the 'last position' of the frame: APF/SP/DEL/char write at (24,40) -> (1,1) (2.2).
Wraparound OFF (Part 6 VC 7/1): behavior at the border not specified in Annex C nor ETS P1 1.1.1 ("wraparound controls ... govern what happens when the active position attempts to move off the defined display area") or P6 (U); service break forces wraparound inactive (P8 3.3, ETS P8 3.3 p.4).

### 3.2 Attribute model (AC P1 1.2, 2.3)
(ETS P1 1.2.1 p.4, identical.) Terminal model: three memories (character, attribute, marker) + registers for full row/screen background: number of rows + 2 (top and bottom segment above/below the defined display area) (1.2.1).

Four attribute classes (2.3):
1. Full screen: affect all positions (except full-screen bg which affects the full-screen background layer).
2. Full row: affect all positions of the addressed row (full-row bg: that row of the full-screen background layer).
3. Serial: `ESC 2/2 4/0` set; "apply between markers on a row": from the position where received to the end of the row or until a contradictory marker.
4. Parallel: property of the active position; travel with the cursor across rows; apply to characters subsequently written (including spaces inserted by control commands); reset by CS, APA, APH.

#### Serial controls (1.2.2, 2.3 header)
- ETS P1 1.2.2 (p.4) first sentence, not stressed in the earlier text: "Both the parallel and serial modes set only SERIAL attributes in the terminal memory" - i.e. the stored model is always attribute memory + markers; parallel mode merely writes the markers for you (see ETS App.B below, 3.2.1).
- **Each serial control occupies one character cell**: "causes the active position to be advanced one character width forwards; the position thus vacated is to be generally displayed as a SPACE" (2.3). Wrapping/scrolling rules of APF apply when the control is at the last column.
- The control is not a character: it writes a marker (attribute flag) into the marker memory and the attribute takes effect immediately **from the control's own cell** ("from the position of the active position at the time they are received", 1.3 Serial attributes) = "set-at". Hence the occupied cell itself shows the new background (e.g. `NBD`, `BBD`), the new lining/size effect on a space (U for lining on the space), etc. The attribute then applies to the right until a contradictory or complementary marker or end of row (1.2.2).
- Writing a graphic character in serial mode does not modify attributes (1.2.2).
- Markers are per row; no serial attribute continues onto the next row (the L set also ends at each new row, 3.1.2). Defaults at row start come from the row/full-screen attributes (Table 3: fg white, bg transparent, normal size, steady, not lined, not inverted, unboxed, unconcealed, unmarked, unprotected).
- A full row attribute (other than background) overwrites the defined attributes on all positions of the row and deletes all contradictory or complementary markers; a full screen attribute does the same for all rows but does not delete markers (1.2.2).
- Table 2: full row attribute controls reset "the related attribute in the row" (markers); CAN resets markers right of the active position up to end of row.
- Serial "contradictory" marker pairs: ANx/MBK-MSW (fg color, also L-set state), FSH/STD, SBX/EBX, NSZ/DBH/DBW/DBS (one SIZE terminates another, 1.4), CDY/STC, STL/SPL, NBD/BBD, PMS/PMC/PMI, MMS/MMT. CT1-4 are locking, "reset by contradictory control or CS" and do not alter existing attributes (2.3.13).
- HOLD MOSAIC (HMS 5/14 serial) / RELEASE (RMS 5/15) (2.2): "when the mosaic graphics set is activated this function causes the last received mosaic graphic character to be displayed in its previously defined rendition when a serial attribute control function is transmitted". So with HMS active, the cell occupied by a serial control shows the last mosaic character (shape) instead of a space, instead of a visible gap in a mosaic picture. ETS P1 2.2 (p.50) has the identical, only text; ETS P1 2.3 (p.51) only adds the sentence "The control HOLD MOSAICS may modify this display" about the serial-control cell. Which colors the held cell uses (new vs previous attributes), whether the held char survives a switch to alpha, and whether it resets at row start: still (U), neither document says. Recommended (teletext-like, U): shape = last mosaic char written in the same row in L/G1 mosaic mode, color = attributes of the held cell as set-at by the new control, hold cleared by RMS, row start, or CS.

#### Parallel controls
- Do not occupy a cell and do not move the cursor. They change the "current parallel attribute record". The attribute record is applied to each character written (including SP/DEL and the space written by RPT). A change of attributes between adjacent written cells creates/moves a marker; markers inside an overwritten span are deleted (1.2.2). Effectively: after a parallel write, the cell carries its own explicit attributes.
- Parallel attributes remain with the cursor when it moves between rows, except CS, APA, APH which reset them to defaults (1.2.2, Table 2).
- Parallel mode attributes do not interact with serial markers beyond overwriting, so a decoder can implement parallel as "per-cell explicit attributes at write time" and serial as "marker list per row".
- A later (in time) parallel control applies to all characters the cursor writes while parallel mode is active "irrespective of how their attributes had been previously set"; a later serial control propagates right of the cursor until a contradictory marker (1.2.2).
- Mode interaction when the C1 set is switched mid-row: parallel values are retained but inactive in serial mode (1.2.2).

#### Layering and the effect of attributes (1.2.3, 1.2.4, Table 1, PDF p.23)
- Defined-display-area character layer (foreground = c, background = b) sits above the full-screen background layer (a). Transparent in c or b shows layer a; transparent in a shows the video/geometric/photographic content below.
- Character background attribute (incl. transparent) affects only layer b. Full-screen/full-row background color affects only layer a.
- Invert (full screen, full row, parallel; no serial control) acts symmetrically on fg and bg of layer b/c. Truth table (Table 1; values are what is displayed; "T" = transparent, then layer a shows):

| fg attr | bg attr | NORMAL: fg shows / bg shows | INVERT: fg shows / bg shows |
|---|---|---|---|
| color c | color b | c / b | b / c |
| color c | T | c / a | a / c |
| T | color b | a / b | b / a |
| T | T | a / a | a / a |

- All other attributes (flash, conceal, lined...) act only on the foreground of the character layer, except SIZE which also enlarges the background (1.2.4).
- Window/Box (SBX/EBX, 1.3.8, 2.3.8): makes the full-screen background of those positions transparent (video shown); fg/bg colors unchanged (CB: "Farbe des Zeichenvordergrunds und -hintergrunds bleibt erhalten").
- Marked (MMS/MMT): marks for terminal-side later actions (copy/transfer); no display effect (CB agrees).
- Protected (PMS/PMC/PMI): positions protected against alteration/erasure of characters AND attributes; may only be overwritten by a specific code or by CS (which deletes characters and protection); protected positions may scroll away; protected characters must not be obscured by enlarged characters (1.3.10). Exactly which code overwrites protected cells is (U). Service break makes the protected-area attribute inactive (P8 3.3).

#### Full screen / full row attribute coding (AC P1 3.5.2, PDF p.97)
- `ESC 2/3 2/0 Fe` = full screen (hex `1B 23 20 Fe`); `ESC 2/3 2/1 Fe` = full row (hex `1B 23 21 Fe`).
- Fe is always the byte from the **parallel** C1 set (Table 7) (regardless of the invoked C1 set), 7-bit form: 4/0-5/15. Example Fe = 4/1 is red foreground.
- Fe usage (AC P1 2.3 and CB, checked): 

| Fe | Meaning | Screen | Row |
|---|---|---|---|
| 4/0-4/7 | foreground color 0-7 | allowed by 2.3.1(a), BUT AC P1.4.5 requires only BACKGROUND for full screen in Profile 1 | yes |
| 5/0-5/7 | background color 0-7 | full-screen background layer | row bg layer (including the margins left/right of the row, CB) |
| 5/14 | TRB transparent background | transparent full-screen bg (video visible) | transparent row bg |
| 4/8 4/9 | FSH / STD flash on / steady | yes | yes |
| 4/12 | NSZ normal size (the only full size control) | yes | yes |
| 5/8 | CDY conceal | yes | yes |
| 5/15 | STC stop conceal = "reveal" and resets positions to non-concealed | yes | yes |
| 5/9 5/10 | SPL / STL lining off / on | yes | yes |
| 5/12 5/13 | NPO / IPO normal / inverted polarity | yes | yes |
| 4/10 4/11 | EBX / SBX window | yes | yes |

- Marking, protecting: `CSI 3/0 5/x` full screen, `CSI 3/1 5/x` full row (3.5.3, 3.5.4).
- STC full-screen/row has no separate "non-concealed" control: stop-conceal means reveal and resets (2.3.6).

### 3.2.1 Serial vs parallel, set-at vs set-after (resolved with ETS P1 1.1.1, 1.2.2, 2.3 and App. B)
Evidence: (a) MARKERS definition (ETS P1 1.1.1 p.2): markers "are flags in a memory ... associated with the LEADING EDGE of the character position"; (b) SERIAL ATTRIBUTES (p.2) apply "from the position of the active position at the time they are received"; (c) ETS App. B Example 2 (p.B-2, image p-123): `CS, ESC 2/2 Fs (serial set), ESC 4/1 (red), APB, A..G, ESC 4/2 (green), H..K` shows A (the character written over the red control's own cell) red, the green control as a gap in column 8, and the marker arrows at the left edge of column 1 and at column 8.
Conclusion: **for every serial attribute the new value is in force in the control's own cell (set-at); there is no set-after attribute in this standard** (unlike teletext, where fg/size are set-after). So with NBD/BBD the control's own cell already has the new background; a character later written over a control cell shows with the marker's attribute (markers are not erased by writing characters in serial mode, 1.2.2).
| Item | Rule |
|---|---|
| Serial fg ANx / MBx | set-at; MBx also enters the L set from the control cell on (shown character in that cell: a space, or the held mosaic with HMS (U)) |
| Serial bg NBD (bg := current fg) / BBD (bg := CLUT entry 0) | set-at (own cell shows new bg) |
| Serial size NSZ / DBH, flash, lining, conceal, box, mark, protect | set-at; a size control makes the origin cell's attributes govern the whole enlarged character (1.4) |
| Marker scope | to the end of the row or next contradictory marker; markers are per row |
| Parallel controls | do not occupy a cell; change the cursor-bound attribute record; each written char (incl. SP, DEL, RPT copies) copies it into the attribute memory |
| Parallel write over a span | markers inside the overwritten span are deleted; markers are created or moved wherever the attribute changes between adjacent cells (1.2.2). App. B Ex.2 steps 2/5: yellow parallel text L..Q written over cols 4-9 deleted the old green marker at col 8 and left green starting at col 10 (the cell after the span), i.e. the attribute that was in force right of the span is re-established by a marker at the span end |
| Full-row attribute | overwrites that attribute on all positions of the row and deletes all contradictory/complementary markers (App. B Ex.2 last line: row red -> all red) |
| Full-screen attribute | same for all rows but does NOT delete markers (1.2.2) |
| Mode switch | parallel attribute values stay locked to the cursor while serial is active and have no effect; effect returns when parallel is re-invoked (1.2.2) |
| Time dependency (App. B Ex.1, p.B-1) | CS, full-screen blue bg, (character bg transparent) A-D, parallel yellow bg, E-G: A-D show full-screen blue through the transparent bg; EFG have a yellow char bg. Changing the full-screen bg later changes only the ABCD area (blue->green), EFG stay on yellow |
Open: ETS App. B Ex.2 step 3 (`APR, ESC 2/2 Fs, ESC 4/4` blue serial sent at col 1 over the existing "A") still displays "A", whereas P1 2.3 says the control cell is "generally displayed as a SPACE". Probably schematic (the figure is about markers); a decoder should follow 2.3 (control cell = space, or held mosaic) (U).

### 3.3 Size attribute rules (AC P1 1.3.4, 1.4; ETS P1 1.3.4 p.8 and 1.4 p.12, identical)
| State | Cells covered |
|---|---|
| Normal | the active position |
| Double height | active position + corresponding position of the ADJACENT row |
| Double width | active position + next position on the same row |
| Double size | active position + next on same row + corresponding two on the adjacent row |

- **Parallel mode**: the enlarged character occupies the current row and the row immediately ABOVE; the "origin" (for subsequent attribute modification) is the upper position. DBH and DBS are inactive on the TOP row of the defined display area. Writing a double-height char on the top row of a scrolling area scrolls down.
- **Serial mode**: double-height extends DOWNWARD; origin is the upper position. DBH and DBS are inactive on the BOTTOM row of the defined display area. A double-height serial control on the bottom row of a scrolling area causes a scroll up.
- Double width extends to the right; origin = left cell. Double width/size are inactive in the LAST column.
- The whole enlarged character is displayed with the attributes that apply to its origin position.
- "Alternate characters on the row are displayed" (ETS P1 1.4 p.12, identical): resolved - a double-width/double-size character covers two cells, so along the row only every second cell holds a character origin; the cursor advances two columns per written character (same paragraph). "Parts of enlarged characters are not displayed": the DBW/DBS controls are inactive on the last column, so a half character never occurs.
- Writing a double width or double size character advances the cursor by two columns, in both modes; APB/APF/etc. and the spacing of serial controls still move by one.
- One SIZE attribute terminates the effect of any other.
- Attributes set at positions obscured by an enlarged character do not take effect if they would violate the rules above. Retention of obscured characters and overwriting of parts of enlarged characters is "for further study" (ETS P1 1.4 NOTE, p.12) (U).
- Profile 1 serial mode supports only NSZ and DBH (App.1 1.4.2); DBW/DBS only parallel.
- In T.101 IDS terms: parallel-mode DS II double-height is "Double-Height-Up" semantics, serial is "Double-Height-Down" (T.101 main A.3.9.3.4/5): in DS II both exist.

### 3.4 Color attributes (ETS P1 2.3.1, 2.3.2, 2.3.13 pp.52-58, 67; 3.5.6 p.90; identical)
- Foreground (serial): ANx (4/0-4/7) set fg and leave/exit L set; MBx/MSx (5/0-5/7) set fg and enter the L set. Parallel: BKF..WHF 4/0-4/7.
- Background (serial): NBD (5/13): background := current foreground color (fg unchanged); BBD (5/12): background := color index 0 of the invoked CLUT (black, not transparent). Parallel: BKB..WHB 5/0-5/7 and TRB 5/14 (transparent).
- Colors are indexes 0-7 into the invoked CLUT (CT1-CT4 select which of the 4 tables), which map to color map entries (section 5.2). Invoking a table changes nothing already set until that attribute is set again (2.3.13). (Implication for the decoder: store resolved color-map index in the attribute, not the table-relative index.) The CLUT is "invoked" at the time the color control is executed.
- Color table controls: `CT1..CT4 = CSI 3/0..3/3 4/0` (3.5.6), locking; reset by CS.

### 3.5 Flash (AC P1 1.3.5, 2.3.5, 3.5.7; ETS P1 1.3.5 p.9, 2.3.5 pp.60-61, 3.5.7 p.91, identical; DCF is present in the ETS text, so the OCR omission in Annex C is just OCR)
Coding: FSH 4/8 (88), STD 4/9 (89) as C1 (both modes) and full row/screen; the additional states via CSI (both modes):

| Sequence | Hex (8-bit) | Name | Effect |
|---|---|---|---|
| (C1 4/8) | 88 | FSH | normal flash: alternate fg color / bg color, 50% on/off, ~1 Hz |
| (C1 4/9) | 89 | STD | steady; cancels any flash |
| CSI 3/0 4/1 | 9B 30 41 | IVF | inverted flash: same as FSH on the inverted phase of the clock |
| CSI 3/1 4/1 | 9B 31 41 | RIF | reduced intensity flash: alternate fg color with the equivalent color of another table: table1 <-> table2, table3 <-> table4 (index i of table j toggles with index i of table j xor 1, i.e. color map n <-> n xor 8) |
| CSI 3/2 4/1 | 9B 32 41 | FF1 | fast flash, 1st phase: 33% on, 2 Hz |
| CSI 3/3 4/1 | 9B 33 41 | FF2 | fast flash, 2nd phase |
| CSI 3/4 4/1 | 9B 34 41 | FF3 | fast flash, 3rd phase |
| CSI 3/5 4/1 | 9B 35 41 | ICF | increment flash: 3-phase fast flash whose phase increments for each successive character (enlarged chars count as one) -> apparent motion to the right |
| CSI 3/6 4/1 | 9B 36 41 | DCF | decrement flash: phase decrements, motion to the left |

- DCF is dropped by the OCR text of 3.5.7 but present in the printed page (PDF p.98) and in T.101 main A.3.x (CSI 3/6 4/1); CB agrees (9B 36 41).
- Applying any state control "defaults to the normal 50% 1 Hz rate" (2.3.5 note). State x rate = the "18 flash modes" of CB (3 states + steady, 3 phases, 2 move) (U on exact count).
- With INVERT the polarity of the flashing clock is also inverted (1.3.7).
- Phases (ETS P1 1.3.5 p.9): rates are "50% ON/OFF ratio at about 1 Hz" and "33% ON, 1st/2nd/3rd phase at about 2 Hz" (three phases = the on-third is the first, second or third third of the period). "ON" = the state defined by the flash state (normal: fg shows, off: bg shows; IVF: opposite phase; RIF: alternate color from the paired table). ICF/DCF: phase changes per character within a string of three adjacent characters (enlarged characters count once). Resolved: 1 Hz = 0.5 s on + 0.5 s off; 2 Hz fast flash = period 0.5 s, on for one third (derived). Exact tolerance and phase alignment of the three phases to a global clock (U). The flash controls as FULL SCREEN/ROW controls are only FSH and STD (2.3.5(a)); IVF/RIF/rates only serial/parallel.

### 3.6 Conceal, lining, invert (1.3.3, 1.3.6, 1.3.7; ETS P1 1.3.3 p.8, 1.3.6-1.3.7 p.10, 2.3.3, 2.3.6-2.3.7 pp.59, 62; identical)
- CDY/STC. Concealed characters are displayed as spaces until the user selects reveal. Serial STC = `CSI 4/2` (9B 42), parallel STC = 5/15 (9F), full-row/screen STC = Fe 5/15. At full-screen/row level STC means "reveal" and resets the positions to not concealed.
- LINED: alphanumeric characters get an underline "as part of the shape of the graphic character" (this is in the glyph cell, below the baseline; under double size it scales); mosaic, smoothed mosaic and line drawing characters are displayed in the **separated** font (2.1.2 below, 1.3.3). DRCS: lined has no effect on color DRCS (AC P4 6.0).
- Invert: foreground/background exchanged (also flash clock polarity). Parallel NPO/IPO, full row/screen only; no serial invert.

### 3.7 CSI sequences (AC P1 3.5, 3.6.2; ETS P1 3.5 pp.88-91, 3.6.2 p.92, identical, incl. 3.5.5 "F: 5/5 CSA, 5/6 DSA", and "the currently invoked C1 set indicates whether MARKED/PROTECTED are serial or parallel" 3.5.4)
General form: `CSI [params 3/0-3/15] Final`. All parameter digits are from column 3 (3/0..3/9 digits, 3/11 ';').
| Function | Sequence (hex 8-bit) | Notes |
|---|---|---|
| CT1..CT4 | 9B 30..33 40 | color table 1-4 |
| Flash IVF..DCF | 9B 30..36 41 | see 3.5 |
| STC (serial) | 9B 42 | no parameter |
| PMS protect start | 9B 30 50 / 31 50 / 32 50 | screen / row / serial-or-parallel (position) |
| PMC protect cancel | 9B 30 51 / 31 51 / 32 51 | |
| PMI protected idle | 9B 32 52 | serial or parallel only |
| MMS marked start | 9B 30 53 / 31 53 / 32 53 | |
| MMT marked stop (OCR "MKT") | 9B 30 54 / 31 54 / 32 54 | |
| CSA create scroll area | 9B <URH><URT><URU> 3B <LRH><LRT><LRU> 55 | upper row, lower row; leading zeros may be omitted; CB: `9B 3i 3j 3B 3k 3l 55` |
| DSA delete scroll area | same params, final 56 | "all or part of a scrolling area"; CB: `9B 31 3B 31 56` |
| SCU scroll up | 9B 30 60 | explicit, scrolls the designated area |
| SCD scroll down | 9B 31 60 | |
| AIS activate implicit scrolling | 9B 32 60 | |
| DIS deactivate implicit scrolling | 9B 33 60 | cursor may cross the scroll area border |

PMS/MMS "serial or parallel" interpretation (3/2) depends on the invoked C1 set (3.5.4).
The 7-bit form is `ESC 5B ...` (CSI = ESC 5/11); CB lists 9B for the 8-bit form.

#### Scrolling (AC P1 1.3.11, 2.3.11, 2.3.12; ETS P1 1.3.11 p.10, 2.3.11-2.3.12 pp.65-66, identical)
- A scrolling area is a block of full rows within the defined display area; part-row scrolling "for further study".
- Implicit scrolling (default active): scroll up when APF or a printed character/spacing control is on the last char position of the area's lowest row, or APD on its lowest row: row i content copied to i-1, top row of the area discarded, bottom row filled with SPACE (2/0) keeping the off-screen row-defined attributes (so it shows spaces in the row background color). Scroll down: APB on first position, or APU on the uppermost row: row i -> i+1, bottom row discarded, top row blanked.
- Explicit scroll: SCU / SCD (the active position does not move relative to the display area for SCD).
- Borders of a scroll area must not be crossed by an enlarged character. DIS lets the cursor cross borders; APA/APH always may.
- With no scroll area defined, "Implicit scrolling active, no defined scrolling area" is the default (Table 3); behavior outside any area at the screen end is wrap (see 3.1; resolved by ETS P1 2.2 p.49 + 2.3.12 "selected part of the screen", derived). The off-screen row-defined attributes stay when a row is blanked by scrolling (ETS 2.3.12: the new row shows spaces in the row-defined background color). Part-row scrolling "for further study" (ETS 1.3.11 p.11).
- Protection and scrolling: protected positions scroll with their content (ETS 1.3.10 p.10: "protection is always related to the particular information on the screen"); a protected character must not be obscured by an enlarged one. PMC (CSI ... 5/1) "cancels (removes) the PROTECTED attribute (allows overwriting)" (ETS 2.3.10 p.64) - this resolves "a specific code": protection is removed by PMC (or PMI "stops the application"), or everything by CS. What CAN/APA/RPT do to protected cells is still (U).

### 3.8 Device controls (AC P1 2.4, 3.6.2; ETS P1 2.4 pp.68-69, 3.6.2 p.92, identical; names RDW/RDS/RDT, HCW/HCS/HCT confirmed; "HCU" was OCR)
| Function | 7-bit | 8-bit/hex |
|---|---|---|
| CON / COF | 11 / 14 | same |
| RDW / RDS / RDT recording wait/start/stop | ESC 3/5, 3/6, 3/7 (1B 35/36/37) | same (ESC form) |
| HCW (OCR "HCU") / HCS / HCT hard copy | ESC 3/8, 3/9, 3/10 (1B 38/39/3A) | |
| DDO / DDF display device on/off | ESC 3/12, 3/13 (1B 3C/3D) | |
| ADO / ADF auxiliary on/off | ESC 3/14, 3/15 (1B 3E/3F) | |
| EBU empty buffer | ESC 3/11 (1B 3B) | |
Defaults (1.5.5): cursor off, recording stop, hard copy stop, auxiliary off, display on. DDF "data subsequently received is not displayed" (decoder must still parse).

### 3.9 US-introduced VPDEs

#### 3.9.1 FORMAT (Part 6): `US 2/13 [Y ...] ` (hex 1F 2D) (ETS P6 1.0-3.0 p.1; differs from Annex C in Y 4/6 and a screen-content sentence, see below)
| Y | Format |
|---|---|
| (omitted) / 4/1 | 40 columns x 24 rows (default) |
| 4/2 | 40 x 20 (Profile 1) |
| 4/3 | 80 x 24 |
| 4/4 | 80 x 20 |
| 4/5 | 48 x 20 |
| 4/6 | ETS ONLY: 40 columns x 25 rows ("numbered from 0 to 24"; Annex C: reserved) - not Profile 1, not Btx |
| 4/7-4/14 | reserved ("for further study") |
| 4/15 | explicit: `<CH><CT><CU> 3/11 <RH><RT><RU> 3/11` (columns, rows as 3-digit decimal from column 3, leading zeros omittable) |
- Optional last byte VC: 7/0 wraparound ON (default), 7/1 wraparound OFF. Full default = `US 2/13 4/1 7/0`.
- Examples (CB-confirmed): `1F 2D` = 24x40 on; `1F 2D 71` = 24x40 off; `1F 2D 42` = 20x40 on; `1F 2D 42 71` = 20x40 off. (Trailing VC alone: `1F 2D 71`.)
- ETS P6 1.0: when Define FORMAT is executed "no assumption can be made about the subsequent contents of the screen" (resolves the open point: treat the screen as undefined; a decoder should clear it). The trailing byte is called <WC> in the ETS (VC in Annex C): 7/0 wraparound ON, 7/1 OFF. Aspect-ratio change is "for further study". Data row/col counts > 63 need 2-byte APA parameters. Profile 1: 24x40 and 20x40 only.
- Display area aspect ratio 4:3 (AC P0 1.2.1). DRCS preferred cell 12x10 -> 480 x 240 dots for 40x24; 12x12 cell with 20 rows -> 480 x 240. The anamorphic dot aspect is implied (U, derived).

#### 3.9.2 RESET (Part 8): `US 2/15 <op> [param]` (hex 1F 2F) (ETS P8 1.0-3.3 pp.1-4, identical; "<operation>" from columns 2-4, "<parameter>" columns 4-7)
| Sequence | Hex | Name | Effect |
|---|---|---|---|
| US 2/15 4/1 | 1F 2F 41 | General Display Reset, serial C1 invoked | see section 6 |
| US 2/15 4/2 | 1F 2F 42 | General Display Reset, parallel C1 invoked | |
| US 2/15 4/3 | 1F 2F 43 | Reset control and graphic sets, serial C1 | restricted reset: sets only |
| US 2/15 4/4 | 1F 2F 44 | Reset control and graphic sets, parallel C1 | |
| US 2/15 4/0 RN | 1F 2F 40 RN | Service break to row X, serial C1 | RN = 4/1-7/15, 6 LS bits = row (1-based, 4/1 = row 1; 0x58 = row 24) |
| US 2/15 4/5 RN | 1F 2F 45 RN | Service break to row X, parallel C1 | (not in CB) |
| US 2/15 4/15 | 1F 2F 4F | Reset to previous state | only valid after a service break |

Row X beyond the display area: following data is displayed on the bottom row (P8 3.3).
Service break semantics (P8 3.3): until the next US (i.e. through the single VPDE after it), the terminal: stores the previous state (character sets, colors, attributes, active position, the color look up table remains active); terminates DRCS/color downloads; designates G0 = primary, G2 = supplementary (others unchanged) and invokes G0 (and G2 in GR for 8-bit); format unchanged but wraparound inactive; active position = column 1 of row X; only these C0 are valid: 7-bit APB APF APR CAN SS2 ESC (+ column 4/5 char) US, 8-bit APB APF APR CAN US; if serial C1 is invoked these C1 are invalid: 7-bit 5/0-5/7, 5/11, 5/14, 5/15 (i.e. mosaic colors, CSI, HMS, RMS), 8-bit 9/0-9/7, 9/11, 9/14, 9/15; protected-area attribute inactive; all other attributes unchanged. `1F 2F 4F` restores everything including the active position. If a service break arrives during a Timing WAIT it is executed immediately and the wait then continues.
Btx use: system messages on row 24 (CB 14). ETS P8 3.3 adds: "color look up table is active" and data following is alphamosaic; row outside the DDA -> bottom row. The ETS notes that this command "will be extended to reset other terminal display functions yet to be defined". The geometric reset (ws 0, window (0,0)-(1.0,0.75)) is in P8 3.1.

#### 3.9.3 Timing control (Part 11): `US 2/14 2/1 <period> 3/11` (hex 1F 2E 21 ... 3B)
- Period = decimal digits 3/0-3/9, most significant first, in 1/10 s, terminated by 3/11. Example 30 s: `1F 2E 21 33 30 30 3B`.
- Data received during the wait is buffered after being scanned for a General Display Reset (aborts the wait and discards the buffered data; reset executes immediately) or a Service Break (executed promptly; the wait continues; nothing deleted).
- The intro of Part 11 writes "US 2/4" (typo; 2/14 per Part 0 and the example); ETS P11 2.0 also cites "Part 8 para 3.3" for the General Display Reset, which is P8 3.1 (ETS typo). Period in 1/10 s, 3/0-3/9 digits, terminator 3/11 (ETS P11 2.0 p.1, identical).

#### 3.9.4 Transparent data (Part 7): `US 3/15 N data` (hex 1F 3F)
- N = 0: no byte count, mode ends only at the next VPCE (single US). N = 1-254: ends after N bytes (counted after stuffing removal), or at a new VPCE. N = 255 not defined.
- A natural 1F in the data is sent twice (byte stuffing). 8-bit data.
- Used for photographic/geometric; not needed for an alphamosaic page editor. Full definition is Part 7 = ETS 300 074 (ETS 300 072 only says "Refer to T/TE 06-03"); the text above is from Annex C and not re-verified.

#### 3.9.5 Terminal Facility Identifier (Part 10)
- Request profile: `US 2/0 4/0`. Terminal replies `US 2/0 <bytes from columns 4-7> ... 4/0`: profile code 6/0 = alphamosaic profile 1, 6/1 = P2, 6/2 = P3, 6/3 = P4; 6/8, 6/9 geometric; 7/15 = escape followed by capability bytes (`0 1 1 0 1 1 1 1`-style: b6 extension, bits for telesoftware, transparent mode, 80-column, chipcard (bit assignment (U): the TFI is Part 10 = ETS 300 076, not contained in ETS 300 072; see [ETS076])).
- Conformance reply uses part codes 4/1 (alphamosaic, P1), 4/2 geometric, 4/3 photo, 4/4 DRCS, 4/5 color, 4/6 format, 4/7 transparent, 4/8 reset, 4/9 telesoftware, 4/10 TFI, 4/11 timing, terminator 4/0. E.g. parts 1,4,5,6,8,10 = `US 2/0 4/1 4/4 4/5 4/6 4/8 4/10 4/0`.
- "Can you execute this VPDE": service sends `US 2/0 <header without US> US 2/1`; reply `US 2/0 2/0` = yes, `US 2/0 2/1` = no. Example 8x10 DRCS: `US 2/0 2/3 2/0 4/9 US 2/1`.
- No response -> assume the network's basic terminal.
- An editor does not emit TFI; a decoder must tolerate it (it is a request, never page content).

#### 3.9.6 DRCS (Part 4): `US 2/3 Y data` (hex 1F 23) (ETS P4 1.0-6.0 pp.1-15 identical to Annex C Part 4 in every clause below: header 2.0 p.3, ICS 2.1, SDC 2.2 pp.3-5, SCM 2.3, SSA 2.4, transfer 3.0 p.7, direct 4.1 pp.7-12, runlength 4.2 pp.12-14, designation 5.0 p.15, attributes 6.0 p.15)
Y = 2/0 -> header unit; Y = 2/1..7/14 -> pattern transfer unit starting at that character code.

**Header unit**: `US 2/3 2/0 <ICS> <SDC> <SCM> <SSA>`; the header is valid for all following pattern units until redefined or session end. Fields independent of earlier headers; omitted fields take defaults. SDC cannot be omitted (see below).

`<ICS>` = `2/k F` (+ `Fx` for non-registered):
| k (2/k) | Meaning |
|---|---|
| 2/0 | first repertory, do not delete existing set |
| 2/1 | second repertory, do not delete |
| 2/8 | first repertory, delete existing set first |
| 2/9 | second repertory, delete existing |
F = ISO 2375 registered final byte, else `2/0 Fx` with Fx in 4/0-7/14. Default ICS: `2/0 2/0 4/0` (non-registered set Fx=4/0, first repertory, keep existing). CB `1F 23 20 28 20 40 4p 4q` = delete existing, Fx = 4/0.

`<SDC>` select dot composition:
- Type 1 (column 3 bytes, extended): `<character cell> <blocking factor> <pixel characteristics>`; cell = `3/th 3/uh 3/11 3/tv 3/uv 3/11` (decimal pixels, e.g. "12;10;"); no default horizontal; default vertical 10. Blocking factor = same syntax in character cells (horizontal;vertical;), default `3/1 3/11 3/1 3/11` = 1x1. Pixel characteristics: for further study, default = 1 bit/dot. Header must contain at least `3/uh 3/11`.
- Type 2 (shorthand, columns 4 and 3): `4/p <blocking factor> 4/q`. Header must contain at least 4/p.

| p (4/p) | dot matrix w x h | | p | w x h |
|---|---|---|---|---|
| 0 | 16x24 | | 8 | 8x12 |
| 1 | 16x20 | | 9 | 8x10 |
| 2 | 16x12 | | 10 (4/A) | 6x12 |
| 3 | 16x10 | | 11 (4/B) | 6x10 |
| 4 | 12x24 | | 12 (4/C) | 6x5 |
| 5 | 12x20 | | 13 (4/D) | 4x10 |
| 6 | 12x12 | | 14 (4/E) | 4x5 |
| 7 | 12x10 | | 15 (4/F) | 6x6 |

| q (4/q) | Bits/dot |
|---|---|
| (omitted) / 4/1 | 1 bit: basic (2-color) DRCS; drawn in current fg on current bg |
| 4/2 | 2 bit, 4 colors; default DCLUT = colors 0-3 of the color map (black, red, green, yellow) |
| 4/3 | 3 bit, 8 colors; default DCLUT = 1st color palette (colors 0-7) |
| 4/4 | 4 bit, 16 colors; default DCLUT = color map 0-15, or 16-31 if the first 16 are not redefinable |
ETS P4 2.2.2 (p.5) reads "color DRCS is coded with q not equal to 1" (the OCR glyph is "not equal"), i.e. color DRCS has q >= 2 (bits/dot = q), as derived. CB: p in {6 12x12, 7 12x10, A 6x12, B 6x10, C 6x5, F 6x6}, q in {1,2,4} (confirmed).
Profile 1 in combination with the default color map: 16-color DRCS uses color map 16-31 (CB: "Farben der Tafeln 2 und 3" 0-based = CLUT3+CLUT4).

`<SCM>` = `<type> [<sub-type>]`, type = `5/t` (default 5/0), sub-type `5/st`: t=0 direct coding (no sub-type); t=1 runlength (sub-type default 5/0 = st 0). Others for further study. Profile 1: direct only.
`<SSA>` (column 6 bytes): for further study; default: LINED underlines basic DRCS, no effect on color DRCS.

**Pattern transfer unit**: `US 2/3 Y <pattern data>`: Y (2/1..7/14) = code of the first character (or character block) defined; subsequent character definitions get the next codes; data for codes after 7/14 is discarded. Interpreted per the last header. In 7-bit the defined code space is 94 characters (2/1-7/14).
A character block (blocking factor h x v) is defined as one big cell and occupies h x v consecutive code positions; when displayed the top-left cell is at the active position, and afterwards the cursor is after the top-right cell of the block (P4 5.0) [so blocks are written as a row of h codes, not as 2 rows (U)].

**Direct coding** (SCM 5/0), basic DRCS (AC P4 4.1.1): the dots are loaded six dots at a time, row by row from the top-left corner, in D bytes (columns 4-7; 6 LS bits; MSB = first dot; 1 = foreground). Characters are separated by `B1 = 3/0`. S-byte commands (column 2) and B-bytes (column 3):

| Byte | Name | Action |
|---|---|---|
| 2/0 | Sf | fill rest of character with 0 (remaining bits of last D byte are used as the first bits of the next row first) |
| 2/1..2/10 | R1..R10 | repeat the last complete row 1..10 times (2/11 unused) |
| 2/12 | S0 | a complete row of 0s |
| 2/13 | S1 | a complete row of 1s |
| 2/14 | Sr | fill rest of the character with the last complete row; leftover bits of the last D byte are discarded |
| 2/15 | Ss | fill rest with 1 (like Sf, with 1s) |
| 3/0 | B1 | start of pattern block for the new character (first/only block) |
| 3/1..3/3 | B2..B4 | start of 2nd..4th pattern block (color DRCS) |
| 4/0..7/15 | D bytes | 6 dots, value = low 6 bits |
Rules: rows are m dots wide; D bytes pack 6 dots across row boundaries (a row does not start at a byte boundary). After S0, S1, R1-R10 the leftover bits of the previous D byte are processed together with the next D byte (or Sf/Ss) as the start of the next row; if the rest of the character is wholly defined by such commands, leftover bits are discarded. A repeat cannot cross the border of a character block. If a repeat is the first byte after B1 it repeats an all-0 row. A B1 before a character is completely defined fills the rest with 0; excess bytes before the next B1 are ignored.
Color DRCS: the character is transmitted as 2/3/4 pattern blocks, each block = one bit-plane (B1 = least significant bit of each dot's color index, B2, B3, B4 = more significant). Identical consecutive planes are sent once, preceded by all B bytes they apply to. ETS P4 4.1.2 (p.11) examples (resolved, the Annex C example was garbled): 16 colors normal = `US 2/3 Y 3/0 <block1> 3/1 <block2> 3/2 <block3> 3/3 <block4> 3/0 ...` (next character); shorthand = `US 2/3 Y 3/0 3/1 3/2 <block> 3/3 2/0 3/0 ...` = planes 1-3 equal (one block shared by B1 B2 B3), plane 4 all 0 (B4 then Sf 2/0 = fill with 0), then 3/0 starts the next character; 4 colors = `US 2/3 Y 3/0 <block1> 3/1 <block2> 3/0 ...`. Figure 1 (p.10): a 12x10 character is 120 bits = 20 D bytes per plane, b6 first. The dot color index is looked up in the DCLUT (-> color map).
CB view of 2-color: block id 30; 4-color blocks 30,31; 16-color blocks 30-33 (consistent). Default DCLUTs resolved (ETS P4 2.2.2): 1 bit = fg/bg of the prevailing attributes; 4 colors = black, red, green, yellow (color map 0-3); 8 colors = "1st color palette" (color map 0-7); 16 colors = 1st and 2nd palettes (0-15) "or the 3rd and 4th palettes (16-31) if the 1st and 2nd are not redefinable" - so on Profile 1 (only 16-31 redefinable, 0-15 fixed) the 16-color default DCLUT is color map 16-31, which a page can redefine through the color map without loading a DCLUT (matches CB, "Tafeln 2 und 3" 0-based).

**Runlength coding** (SCM 5/1), AC P4 4.2: applies per character block, row by row, a run longer than the row continues on the next row (beyond the last row: ignored). Bytes from columns 4-7, 6 LS bits b6..b1.
- Basic, sub-type 0 (default): b6b5b4 = background run, b3b2b1 = foreground run; code 001=0, 010=1, 011=2, 100=3, 101=4, 110=5, 111=6; 000 = escape: the following byte's 6 bits give the run (1-63); if both runs are escape: second byte = background run, third = foreground run.
- Basic, sub-type 1 (SCM 5/1 5/1): b6 = 0 background run / 1 foreground run; b5-b1 = run 1-31.
- Color 16: b6-b3 color, b2b1 run (01=1, 10=2, 11=3, 00 = escape: next byte 6 bits = 1-63). 8-color: b6-b4 color, b3-b1 run 1-7 (000 escape). 4-color: b6b5 color, b4-b1 run 1-15 (0000 escape).
- Profile 1 does not require runlength (Profile 1 conformance 4.4: direct only).

Attributes on DRCS (4 P4 6.0): all attributes apply normally to DRCS; lined does not apply to color DRCS; background color applies under INVERT/FLASH for color DRCS.

#### 3.9.7 Color definition (Part 5): `US 2/6 Y ...` (hex 1F 26) (ETS P5 1.0-3.3.2 pp.1-6, identical; Figure 1 color extension scheme p.3; Figure 2 RGB packing p.6)
- Header: `US 2/6 2/0 <ICT> <SUR> <SCM>`; reset unit: `US 2/6 2/1` (resets ALL tables - color map, CLUTs, DCLUTs - to defaults); transfer unit: `US 2/6 3/t 3/u <data bytes 4/0-7/15>` (Y = first table entry, 1-2 decimal digits, leading zeros omittable; CB: `1F 26 32 37`; ETS P5 3.3: "<color data> bytes in the range 4/0 to 7/15"; data beyond the table end is discarded).
- `<ICT>` = `2/a I`: a = 0 color map, 1 CLUT, 2 DCLUT; I (2/0-7/15) = number of the unit. Default `2/0 2/0` = color map number 1.
- `<SUR>` = `3/c`: bits per unit, c = 1..9; default 3/4 (4 bits).
- `<SCM>` = `4/d`: 0 = entries in color map (i.e. load CLUT/DCLUT with color-map indexes), 1 = load color map using R,G,B; default 4/1. An optional extra byte 4/e may follow (U).
- Loading a CLUT/DCLUT (ICT a=1/2, SCM 4/0): the SUR least-significant bits of each data byte go to consecutive entries from address Y; data beyond the table is discarded. Profile 1 DCLUT for 4-color DRCS: header `1F 26 20 22 20 35 40` (ICT 2/2 2/0, SUR 3/5, SCM 4/0), then `1F 26 3i <byte>` per entry i (0..3): byte = `0 1 0 T1 T0 F2 F1 F0` (CB), i.e. 5 LS bits = color map index 0-31 (T = table 0-3, F = color within table).
- Loading the color map (ICT 2/0, SCM 4/1; the default): entries from address Y; each color = R,G,B with SUR bits each. Data bytes carry 6 bits: `R G B R G B` (b6..b1 for 2 bits of each component per byte, most significant first). SUR 4 = 2 bytes per color:
  byte 1: `01 R3 G3 B3 R2 G2 B2`, byte 2: `01 R1 G1 B1 R0 G0 B0` (CB layout matches). All 0 = zero intensity; all 1 = full; intermediate "equal brightness steps (eye corrected)". Consecutive byte pairs fill following entries automatically; the unit ends with any other code sequence. General rule (ETS P5 3.3.2): each data byte carries 2 bits per primary in the order RGBRGB (MSB first), "except for the last byte, which may contain only one relevant bit for each primary", so a color of SUR bits takes ceil(SUR/2) bytes, unused trailing bits ignored (SUR 5: 3 bytes, last byte only R0G0B0).
  Example (CB): color map entry 19 := R=F, G=D, B=0 -> `1F 26 20 1F 26 31 39 76 66`.
- Profile 1: only entries 16-31 are redefinable; 0-15 fixed. Reset: `1F 26 21`.

---------------------------------------------------------------------------------------------------

## 4. Character set tables

### 4.1 G0 primary set (Table 8, PDF p.90, verified on image; ETS P1 3.4.1 p.80, Table 8 p.81, re-verified on the ETS image: identical layout)
Standard ASCII layout, except the marked national positions ("not guaranteed in international communication, may be replaced by national application oriented variants", note 2):

| Pos | Char | | Pos | Char | | Pos | Char |
|---|---|---|---|---|---|---|---|
| 2/0 | SP | | 2/3 (n) | # | | 2/4 (n) | CURRENCY SIGN (U+00A4) - NOT dollar |
| 4/0 (n) | @ | | 5/11 (n) | [ | | 5/12 (n) | \ |
| 5/13 (n) | ] | | 5/14 (n) | ^ | | 5/15 (note 1) | _ LOW LINE or square (terminator #) |
| 6/0 (n) | ` | | 7/11 (n) | { | | 7/12 (n) | \| |
| 7/13 (n) | } | | 7/14 (n) | OVERLINE (U+203E) (not tilde) | | 7/15 | DEL |

All other positions as ASCII (2/1 !, 2/2 ", 2/5 %, 2/6 &, 2/7 ', 2/8-2/15 ( ) * + , - . /, 3/0-3/9 digits, 3/10 :, 3/11 ;, 3/12 <, 3/13 =, 3/14 >, 3/15 ?, 4/1-5/10 A-Z, 6/1-7/10 a-z). 5/15 may be displayed as low bar or square "to represent the terminator function required by existing videotex services" (note 1).
ETS check (resolved as far as the ETS goes): Table 8 note 2 (p.81) says exactly "may be replaced by national application oriented variants"; the ETS contains NO national variant table either (German values Ä Ö Ü ä ö ü ß § at the (n) positions are in neither Annex C nor ETS 300 072; (U) for the German assignment - needs the German Btx spec, not available here). The ETS identification table (P1 2.1.1 pp.34-36) names the Latin-1/ASCII meaning of each (n) position: 2/3 number sign SM01 (and also G2 2/6), 2/4 "general currency sign" SC01 (shown as the currency sign symbol in Table 8; $ is G2 2/4 SC03, pound G2 2/3 SC02), 4/0 commercial at SM05, 5/11-5/13 brackets SM06-SM08, 5/14 "arrowhead upwards" SM43 (the glyph is ^), 6/0 "upper reverse solidus" SM44 (the glyph is a grave accent mark), 7/11 { SM11, 7/12 "central vertical bar jointive" SM13 (|), 7/13 } SM14, 7/14 "upper bar" SM47 (overline), 5/15 "lower bar" SM48 (or square, note 1).
NEW discrepancy: in the ETS Table 8 image (p-102) the "@" at 4/0 carries NO note-2 mark, although AnnB 1.1.1 (and Annex C) list 4/0 among the positions that may be fall-back characters. Treat 4/0 as national-variant-capable (as the conformance text and Annex C table do).

### 4.2 G2 supplementary set (Table 9, PDF p.91, verified on image; ETS P1 Table 9 p.82, re-verified, identical)
`-` = reserved/unused (cross hatch). Diacritics in column 4 are non-spacing (4.3).

| c\r | 2 | 3 | 4 (diacritics) | 5 | 6 | 7 |
|---|---|---|---|---|---|---|
| 0 | - | DEGREE ° | DIAERESIS+ACUTE (Greek only, SD33) | HORIZONTAL BAR (U+2015) | OHM Omega (U+2126) | KRA ĸ |
| 1 | ¡ | ± | GRAVE | ¹ | Æ | æ |
| 2 | ¢ | ² | ACUTE | ® | Đ (D stroke) | đ |
| 3 | £ | ³ | CIRCUMFLEX | © | ª | ð (eth) |
| 4 | $ | × | TILDE | ™ | Ħ | ħ |
| 5 | ¥ | µ | MACRON | EIGHTH NOTE ♪ | - | ı (dotless i) |
| 6 | # | ¶ | BREVE | - | Ĳ | ĳ |
| 7 | § | · | DOT ABOVE | - | Ŀ | ŀ |
| 8 | ¤ | ÷ | DIAERESIS ¨ | - | Ł | ł |
| 9 | ‘ | ’ | - | - | Ø | ø |
| 10 | “ | ” | RING ˚ | - | Œ | œ |
| 11 | « | » | CEDILLA ¸ | - | º | ß |
| 12 | ← | ¼ | - | ⅛ | Þ | þ |
| 13 | ↑ | ½ | DOUBLE ACUTE | ⅜ | Ŧ | ŧ |
| 14 | → | ¾ | OGONEK ˛ | ⅝ | Ŋ | ŋ |
| 15 | ↓ | ¿ | CARON ˇ | ⅞ | ŉ | - |

Row 0 of column 2 (2/0) is not part of the set (reserved). Table 9 note 1: 4/8 is DIAERESIS, used for compatibility with other text services that distinguish umlaut and diaeresis (in this syntax umlaut = diaeresis for Latin letters).
Note: some graphic glyphs (¼ ½ ¾ ⅛ ...) are single characters; the text lists 335 alphanumeric characters in total (AC P1 2.1.1), mostly composed pairs.
Resolved with the ETS identification tables (P1 2.1.1 pp.31-36): 3/2 = superscript 2 (NS02), 3/3 = superscript 3 (NS03), 5/1 = superscript 1 (NS01), 5/0 = "central horizontal bar jointive" SM12 (a horizontal bar through mid-cell, touching both cell edges), 2/8 = general currency sign SC01 (OCR table garbled, image shows it at 2/8), 4/0 = diaeresis WITH ACUTE (SD33, used only with the Greek primary set, Table 9 note 3; the earlier table showed it as unused), 6/0 = OHM sign SM18, 7/0 = small kra LK61 (k Greenlandic), 7/15 and 2/0 reserved, 5/5 = musical symbol "eighth note" SM38, 5/6-5/11 reserved, 4/9 and 4/12 reserved. ETS 2.1.1 count: 405 alphanumeric characters (Annex C text reads 335; the ETS list includes the Greek alphabet and the A1 amendment deletes the count).

### 4.3 Characters with diacritical marks (AC P1 3.4.2; ETS P1 3.4.2 p.87, identical; ETS adds basic Greek letters 4/1-5/9, 6/1-7/9 as bases)
- A diacritic from G2 column 4 (4/0-4/15, ETS 300 072 3.4.2; defined: 40-48 4A 4B 4D-4F, 4/0 being the diaeresis with acute accent for Greek) is **non-spacing** and acts as a modifier on the immediately following character: 4/1-5/10 or 6/1-7/10 of the primary set (basic Latin letter) or SPACE.
- Encoding: 8-bit: `0xC0 | (c/r low) letter` with G2 in GR: e.g. acute = 4/2 -> GR byte C2; `C2 65` = e acute. 7-bit: `19 42 65` (SS2 acute, e). With G2 in GL (ESC 6E): `42 65` (but then letters are reached by SS... only if G0 is re-invoked, so 8-bit/SS2 forms are practical).
- The sequence occupies ONE cell: the diacritic does not advance the cursor, the letter does. Diacritic + SPACE yields the isolated accent character (ISO 6937 rule; Annex lists "or space").
- A combination not in the repertoire: display at least the base letter (note to 3.4.2). Identifier scheme `LA11` etc.: letter code (Latin letter + digit pair: 1x acute 11/12, grave 13/14, circumflex 15/16, diaeresis 17/18, tilde 19/20, caron 21/22, breve 23/24, double acute 25/26, ring 27/28, dot 29/30, macron 31/32, cedilla 41/42, ogonek 43/44, ligature 51/52, special form 61-64; odd = small, even = capital) (AC P1 App.A, Table 13).
- RPT of a composed character is (U) (not addressed by ETS 3.2.1 either).
- ETS 2.1.1 (pp.18-30) enumerates every legal combination by ID (LA11 = a acute ... LZ30), each as "G2 4/x + G0 letter" (e.g. LA11 = G2 4/2 + G0 6/1); anything not listed falls back to the base letter (3.4.2 NOTE). Diacritic + SPACE = the isolated mark (SD11..SD43 list p.36: acute 4/2, grave 4/1, circumflex 4/3, umlaut/diaeresis 4/8, tilde 4/4, caron 4/15, breve 4/6, double acute 4/13, ring 4/10, dot 4/7, macron 4/5, diaeresis+acute 4/0, cedilla 4/11, ogonek 4/14). Greek combos (GA11, GE11, GI17, GI33, GY17, GY33 ...) use the same marks with Greek bases.
- Mark geometry in the cell: not specified (font concern); the table positions of marks in Table 9 (low marks cedilla/ogonek at 4/11, 4/14 below baseline) are the only hint.
- Renderer: draw the base letter glyph and overlay the mark. Marks over capitals sit higher; the cell is 12x10 dots, accented capitals need the full cell height: font-level concern (U: exact glyph shapes unspecified).

### 4.4 G1 second supplementary mosaic set (Table 11, PDF p.93, verified on image) (default G1; ETS P1 Table 11 p.84, 2.1.2 pp.37-49, re-verified at 300 dpi)
**Block mosaics (contiguous font)**: positions 2/1-3/15 and 6/0-7/14, plus 5/15. Cell = 2 columns x 3 rows of sextants.

Bit-to-sextant mapping, derived from the table and verified on all four corners:
| byte bit | sextant |
|---|---|
| b1 (0x01) | top-left |
| b2 (0x02) | top-right |
| b3 (0x04) | middle-left |
| b4 (0x08) | middle-right |
| b5 (0x10: column 3 / 7 instead of 2 / 6) | bottom-left |
| b7 (0x40 set in the code: columns 6/7 instead of 2/3) | bottom-right |
(b6 is always 1 for mosaic codes.) Formula for codes 2/1-3/15 and 6/0-7/14: `TL=code&1, TR=code&2, ML=code&4, MR=code&8, BL=code&0x10, BR=code&0x40`. 2/0 = blank (SP), 7/15 = DEL (no glyph in G1). Examples: 2/1 = TL; 2/2 = TR; 2/4 = ML; 2/8 = MR; 3/0 = BL; 6/0 = BR; 7/0 = BL+BR; 3/15 = all but BR; 6/15 = all but BL; 7/14 = all but TL. 5/15 (G1) = solid block (MG63). Identifiers MG01-MG63 = G1 2/1..3/15 (MG01-MG31), 6/0..7/14 (MG32-MG62), 5/15 (MG63) (AC P1 2.1.2 repertory). Mapping read from Table 11 (PDF p.93), the same layout as teletext.
**Separated** font (used when LINED): "the separation space is on the LEFT and LOWER edge of the blocks"; the actual width of the separation is not defined (U) (T.101 main A.3.9.2: DS II offers only one size of separation).
**Smoothed mosaics** (SG01-SG28, ETS P1 2.1.2 p.42-44 identical numbering): positions 4/0-4/13 (SG01-SG14) and 5/13 down to 5/0 (SG15-SG28, i.e. SG15 = 5/13, SG28 = 5/0). Re-read at 300 dpi from the ETS Table 11 image; the table draws each glyph over the 2x3 sextant guide grid (white boxes = background). Coordinates: x 0..2 (cell width), y 0..3 downward (cell height), corners of the six sextants and, for the 8 "center type" shapes, the cell center (1,1.5). "Black" = foreground. Diagonals run exactly between the listed grid points (the drawing is a straight edge; the ETS gives no numeric geometry, so these are reading values, not specified numbers, but the vertex sets are unambiguous from the image):

| Pos | ID | Foreground polygon |
|---|---|---|
| 4/0 | SG01 | (0,2) (1,3) (0,3) |
| 4/1 | SG02 | (0,2) (2,3) (0,3) |
| 4/2 | SG03 | (0,1) (1,3) (0,3) |
| 4/3 | SG04 | (0,1) (2,3) (0,3) |
| 4/4 | SG05 | (0,0) (1,3) (0,3) |
| 4/5 | SG06 | (0,0) (2,3) (0,3) |
| 4/6 | SG07 | cell minus triangle (0,0) (1,0) (0,1) |
| 4/7 | SG08 | cell minus triangle (0,0) (2,0) (0,1) |
| 4/8 | SG09 | cell minus triangle (0,0) (1,0) (0,2) |
| 4/9 | SG10 | cell minus triangle (0,0) (2,0) (0,2) |
| 4/10 | SG11 | cell minus triangle (0,0) (1,0) (0,3) |
| 4/11 | SG12 | cell minus quadrilateral (0,0) (2,0) (2,1) (0,2) |
| 4/12 | SG13 | center type: cell minus triangle (0,0) (0,3) (1,1.5) (white notch at the left edge) |
| 4/13 | SG14 | center type: cell minus triangle (0,0) (2,0) (1,1.5) (white notch at the top edge) |
| 4/14 | SM45 | "left vertical bar jointive": a vertical bar on the left (the ETS ID list gives it as a mosaic-set misc character, not a smoothed one); drawn with the sextant guide only |
| 4/15 | DG32 | dot-pattern "shading" character, about 40 percent of the cell in foreground (ETS 2.1.2 p.37); the image shows a regular dot lattice, 3 dots per row alternating |
| 5/0-5/12 | SG28-SG16 | horizontal mirror (x -> 2-x) of 4/0-4/12 (5/0 = black triangle (2,2) (1,3) (2,3), ...) |
| 5/13 | SG15 | center type: cell minus triangle (0,3) (2,3) (1,1.5) (white notch at the bottom edge) - vertical flip of 4/13 |
| 5/14 | SM46 | "right vertical bar jointive" (mirror of 4/14) |
| 5/15 | MG63 | solid block |
Counts (ETS 3.4.1 p.80): G1 = 63 block mosaics + 28 smoothed + 2 line vertical bars + 1 shading = 94. Unused: 2/0 (SP), 7/15 (DEL; image shows an empty cell).
(4/14 and 5/14: the earlier (U) "grid of 3 rows" is resolved by the ETS names SM45/SM46, p.35 and the image: the glyph is a bar at the left/right of the cell; its exact width is not specified (U).)


### 4.5 L set (first supplementary mosaic set, Table 10, PDF p.92, verified; ETS P1 Table 10 p.83, re-verified)
- Columns 2, 3, 6, 7: same 63 block mosaics as G1 with the same bit mapping (2/0 blank; here 7/15 renders as the full block, G1 renders 7/15 empty: confirmed on the ETS images p-104 and p-105; ETS 3.4.1 item 3 p.80: "63 block mosaic characters and 32 text characters").
- Columns 4 and 5: identical to G0 columns 4 and 5 (@ A-Z [ \ ] ^ _ with the same national-variant notes, 5/15 low bar or square as note 1). Entering the L set gives uppercase text + mosaics without any designation; lower-case letters are not reachable in the L set (columns 6-7 are mosaics).
- Entry/exit: section 2.5.

### 4.6 G3 third supplementary mosaic set (Table 12, PDF p.94; ETS P1 Table 12 p.85, 2.1.2 pp.45-48)
Positions: 4/0-4/15 and 5/0-5/14 line-drawing/misc, 6/0-7/13 smoothed mosaics; everything else reserved (cross hatch): 2/x, 3/x, 5/15, 6/14, 6/15, 7/14, 7/15 (7/15 is plain blank in the image).
Glyph geometry re-read from the ETS image at 300 dpi (normalized cell: x and y 0..1, y downward, stroke widths approximate; the guide grid of 2 columns x 3 rows is part of the picture and not part of the glyph). "thin" = hairline stroke, "thick" = band about one third of the cell height.

| Pos | ID | Glyph |
|---|---|---|
| 4/0 | DG01 | thick horizontal bar across the full width, vertical extent about the middle sextant row (y 1/3..2/3) (guide shows top row split, bottom row merged) |
| 4/1 | DG02 | the same full-width middle band at the measured resolution (guide has the bottom row split); difference to DG01 not recoverable (U) |
| 4/2 | DG03 | thick bar, RIGHT half only (x 1/2..1, y 1/3..2/3) |
| 4/3 | DG04 | thick bar, LEFT half only (x 0..1/2, y 1/3..2/3) |
| 4/4 | DG05 | "<" : two thin diagonals meeting at the left edge middle (0,1/2), ending on the top and bottom edges near x about 0.6 |
| 4/5 | DG06 | ">" mirror of 4/4 (apex at (1,1/2)) |
| 4/6 | DG07 | "V" : thin diagonals from the top-left and top-right region meeting at bottom center (1/2,1) |
| 4/7 | DG08 | "^" : thin diagonals meeting at top center (1/2,0), ending at the bottom edge |
| 4/8 | DG09 | thin diagonal in the upper left corner, "/", from the left edge (y about 0.35) to the top edge (x about 0.4) |
| 4/9 | DG10 | thin diagonal in the upper right corner, "\", from the top edge (x about 0.55) to the right edge (y about 0.4) |
| 4/10 | DG11 | thin diagonal in the lower left corner, "\", from the left edge (y about 0.6) to the bottom edge (x about 0.4) |
| 4/11 | DG12 | thin diagonal in the lower right corner, "/", from the bottom edge (x about 0.6) to the right edge (y about 0.6) |
| 4/12 | DG13 | thick full-width middle band like 4/0 (guide shows both outer rows split into 2 cells); the earlier "plus thin vertical line (cross)" reading was wrong; exact difference to DG01/DG02 (U) |
| 4/13 | DG29 | small filled circle, centered |
| 4/14 | DG30 | large filled circle, almost filling the cell |
| 4/15 | DG31 | ring (circle with thick outline), same outer size as DG30 |
| 5/0 | DG14 | thin vertical line, centered (x 1/2, y 0..1) |
| 5/1 | DG15 | thin horizontal line, centered (y about 1/2, x 0..1) |
| 5/2 | DG16 | corner, line from the right edge to center, then down to the bottom edge ("down-right") |
| 5/3 | DG17 | corner, from the left edge to center, then down ("down-left") |
| 5/4 | DG18 | corner, from the top edge down to center, then right ("up-right") |
| 5/5 | DG19 | corner, from the top edge to center, then left ("up-left") |
| 5/6 | DG20 | tee: vertical full height with a branch to the right ("vertical + right") |
| 5/7 | DG21 | tee: vertical full height with a branch to the left |
| 5/8 | DG22 | tee: horizontal full width with a branch downward |
| 5/9 | DG23 | tee: horizontal full width with a branch upward |
| 5/10 | DG24 | cross: full vertical and full horizontal thin lines |
| 5/11 | DG25 | arrow pointing right: horizontal shaft with a filled head at the right ("jointive" arrows touch the cell edges) |
| 5/12 | DG26 | arrow pointing left |
| 5/13 | DG27 | arrow pointing up |
| 5/14 | DG28 | arrow pointing down |
| 6/0-6/13 | SG29-SG42 | smoothed mosaic = polarity complement of G1 4/0-4/13 (foreground = cell minus G1 polygon): 6/0-6/5 black cell with the white triangles (0,2)(1,3)(0,3), (0,2)(2,3)(0,3), (0,1)(1,3)(0,3), (0,1)(2,3)(0,3), (0,0)(1,3)(0,3), (0,0)(2,3)(0,3); 6/6-6/11 the small black triangles/quadrilateral in the top left that are the white ones of 4/6-4/11; 6/12 black notch at the left edge (0,0)(0,3)(1,1.5); 6/13 black triangle (0,0)(2,0)(1,1.5) at the top. Verified against the image: shapes match the complement rule for all 14 |
| 7/0-7/13 | SG43-SG56 | horizontal mirror of 6/0-6/12; 7/13 = black triangle (0,3)(2,3)(1,1.5) at the bottom |
Counts (AC P1 3.4.1, ETS 3.4.1 p.80): 28 smoothed + 24 line drawing (DG01-DG24 = 4/0-4/12 and 5/0-5/10) + 7 miscellaneous (5/11-5/14 arrows, 4/13, 4/14, 4/15 = DG25-DG31). ETS 2.1.2 (p.37): "48 smoothed (corner to corner) + 8 smoothed (corner to center) = 56 over G1+G3, 24 line drawing, 4 jointive arrows, 4 miscellaneous including one dot-pattern".
All line drawing glyphs are drawn separated when LINED is on (1.3.3); separation is on the LEFT and LOWER edge of the block (ETS 2.1.2 p.37; width not defined).
Remaining (U): stroke widths, circle radii, DG01/DG02/DG13 differences, exact end points of the diagonals (all graphic-design level; the standard gives no numbers).

### 4.7 DRCS set
Up to 94 characters (2/1-7/14), designated into G0-G3 like any set (2.4). See 3.9.6.

### 4.8 Cell size (from DRCS preferences, Profile 1)
Preferred matrix 12 x 10 dots per cell (40 columns x 24 rows = 480 x 240 dots); 12 x 12 for the 20-row format. Alphanumeric glyph bitmaps are not defined by Annex C ("the actual dimension of the separation space is not defined"). Display area aspect ratio 4:3.

### 4.9 Greek primary set (ETS only; Table 13, P1 p.86; optional, not Btx)
Same layout as Table 8 except columns 4-7: 4/1 A, 4/2 B, 4/3 Gamma, 4/4 Delta, 4/5 E, 4/6 Z, 4/7 H, 4/8 Theta, 4/9 I, 4/10 K, 4/11 Lambda, 4/12 M, 4/13 N, 4/14 Xi, 4/15 O, 5/0 Pi, 5/1 P, 5/2 reserved (note 1: terminals must read 5/2 as capital Sigma), 5/3 Sigma, 5/4 T, 5/5 Upsilon, 5/6 Phi, 5/7 Chi, 5/8 Psi, 5/9 Omega, 6/1-7/9 small letters alpha...omega with 7/2 final sigma, 3/x and 2/x as Table 8, 5/10 and 7/10 reserved (note 2), 5/11-5/15 and 7/11-7/14 as Table 8 (brackets, backslash, caret, lower bar, braces, bar, overline); 4/0 @, 6/0 reserved (note 2), 7/0 small pi. Designation `ESC 2/8 2/1 4/0` (section 2.4). Greek accents are made with G2 4/2 (acute) and 4/0 (diaeresis+acute), 4/8 (diaeresis).

---------------------------------------------------------------------------------------------------

## 5. Display model

### 5.1 Layers (AC P0 1.2.2, P1 1.2.3, 1.2.4; ETS P0 1.2.2 p.5, P1 1.2.3-1.2.4 pp.5-6, identical; prA1 revises P0 1.2.2, see 1.1)
Order of precedence, top to bottom:
1. Alphamosaic character foreground and background layer(s) (defined display area).
2. Geometric layer(s).
3. Photographic layer.
4. Full-screen background layer (partitioned into rows: row background registers; top and bottom segments outside the defined display area).
5. Any other video source (TV picture): shown wherever layer 4 is transparent.
The area outside the defined display area ("border area") shows layer 4 (top/bottom segment registers) (P1 1.2.1: registers = rows + 2). CB's 5-layer model agrees.

### 5.2 Color model (AC P1 1.3.12, 1.5.3, 1.5.4, Table 4 PDF p.32; AC P5; ETS P1 1.3.12 p.11, 1.5.3-1.5.4 p.14, Table 4 p.17, Part 5 pp.1-6, identical; values re-read from the ETS OCR: R/G/B 111111 = full, 011111 = half, 000000 = zero for every entry listed below)
- Color map: 32 entries; each entry has 3 components R,G,B with 6 binary digits in Table 4 (111111 = full, 011111 = half), transmitted at up to 4 bits per component by Define COLOR (section 3.9.7).
- CLUT1-CLUT4 each contain 8 entries; default CLUTn entry k -> color map entry 8*(n-1)+k (1.5.3).
- Default color map (Table 4):

| Entry | Color | R | G | B |
|---|---|---|---|---|
| 0 | black | 0 | 0 | 0 |
| 1 | red | 1 | 0 | 0 |
| 2 | green | 0 | 1 | 0 |
| 3 | yellow | 1 | 1 | 0 |
| 4 | blue | 0 | 0 | 1 |
| 5 | magenta | 1 | 0 | 1 |
| 6 | cyan | 0 | 1 | 1 |
| 7 | white | 1 | 1 | 1 |
| 8 | TRANSPARENT (reads "--"; "if defined as BLACK, as it is by default, it will be interpreted as TRANSPARENT") | | | |
| 9 | reduced-intensity red | 0.5 | 0 | 0 |
| 10 | reduced-intensity green | 0 | 0.5 | 0 |
| 11 | reduced-intensity yellow | 0.5 | 0.5 | 0 |
| 12 | reduced-intensity blue | 0 | 0 | 0.5 |
| 13 | reduced-intensity magenta | 0.5 | 0 | 0.5 |
| 14 | reduced-intensity cyan | 0 | 0.5 | 0.5 |
| 15 | gray | 0.5 | 0.5 | 0.5 |
| 16-23 | same as 0-7 (black..white at full intensity) | | | |
| 24-31 | same as 0-7 | | | |
(1 = 111111, 0.5 = 011111 in the 6-bit table, i.e. 31/63 of full scale). CLUT defaults resolved (ETS 1.5.3 p.14): CLUT1 = colors 0-7, CLUT2 = 8-15, CLUT3 = 16-23, CLUT4 = 24-31; entry order within a CLUT = black, red, green, yellow, blue, magenta, cyan, white (ETS P5 2.0 p.2). RGB for rendering (derived, 8-bit): full 255, half 127 (31/63 of 255 = 125; use 127 only if a perceptual mid is wanted); transparent = see-through. In Table 4 the OCR prints entry 28 B as "1112111" (OCR error for 111111). RIF pairs CLUT1<->CLUT2, CLUT3<->CLUT4 (ETS 1.3.5 p.9). Entries 16-31 are the redefinable ones in Profile 1 (RGB, 4 bits per component, 16 levels).
- Transparent (entry 8 = black of CLUT2 by default): "the underlying layer is seen". As foreground: layer below. As character background: full-screen background layer a. As full-screen/row background: video picture.
- Defaults (Table 3, PDF p.30): full-screen background black; defined display area background TRANSPARENT; foreground color white; CLUT1 active; normal size; unboxed; not concealed; steady; not lined; not inverted; unprotected; unmarked; implicit scrolling active; no scroll area.
- Hence a default page is white text on a transparent character background over a black full-screen layer; a "black background" as an explicit parallel color (BKB) is real black, not transparent.

### 5.3 Transparent/see-through and inversion
See Table 1 in 3.2. Window/box: layer 4 transparent where boxed.

### 5.4 Size/rows
See 3.3. Row 24 (bottom) in serial mode: DBH ignored. Column 40: DBW/DBS ignored. Row 1 in parallel mode: DBH/DBS ignored (it needs the row above).

### 5.5 Conceal / reveal (ETS P1 1.3.6 p.10, 2.3.6 p.62)
Concealed characters display as spaces until the user triggers reveal (terminal function, e.g. a key); full-screen/row STC (Fe 5/15) is "reveal" and resets positions to non-concealed (2.3.6). Whether reveal is a temporary view toggle (CB: "bis die REVEAL-Taste gedrückt wird") is terminal behavior; model it as a viewer flag, not as a state change of the page.

### 5.6 Polarity, underline, blink: see 3.5, 3.6.

---------------------------------------------------------------------------------------------------

## 6. Decoder state and reset semantics

### 6.1 State variables
Stream parser:
- Parser state: normal / after ESC (+intermediates) / after CSI (parameters) / after US (VPDE type) / in APA (row, col, 2 or 4 bytes) / in DRCS header or pattern unit / in COLOR unit / FORMAT / RESET / TIMING / TFI / transparent mode (counter N) / pending SS2, SS3 / pending RPT parameter / pending diacritic.
- 7-bit vs 8-bit environment; invoked C1 set (serial | parallel).
- G0..G3 designation (set id incl. DRCS and its repertory/final byte); GL invoked register (G0..G3), GR invoked register (G2 default, 8-bit); pending single shift; L-set flag (row scoped).
- Last written graphic character (for RPT) and its attribute/code set; hold-mosaic flag + held mosaic char.
Display:
- Format: rows, columns (24x40, 20x40, 24x80, 20x80, 20x48, custom), wraparound flag.
- Character memory [row][col]: character code + set id/or DRCS id/glyph ref (+ diacritic for composed chars) or mosaic code; for double size: the origin/continuation flag.
- Attribute memory [row][col]: fg color (color-map index, or transparent), bg color (idem), size state (and origin), flash state/rate, lined, conceal, invert, box, marked, protected.
- Marker memory [row][col]: per attribute class flag (fg/L-set, bg, size, flash, conceal, lined, invert(-), box, marked, protected, hold) so that serial contradictory markers can be found.
- Full-screen background register(s): rows+2 registers (row bg for each row plus above/below segments) + full-screen bg.
- Row attribute overrides (full-row set controls).
- Active position (row, col); cursor visible flag; current parallel attribute set (fg, bg, size, flash state/rate, lined, conceal, invert, box, marked, protected); "locked" color table (CT1-4) used for color controls.
- Color: color map [32] (R,G,B up to 4 bit; entry 8 transparent), CLUT [4][8] -> color map index, DCLUT 4-color [4], DCLUT 8-color [8], DCLUT 16-color [16] (defaults per 3.9.6 and Part 5), COLOR header state (ICT, SUR, SCM).
- DRCS store: by (repertory, final byte): matrix w x h, bits/dot, blocking factor, SCM, sub-type, SSA, glyph bitmaps [codes 2/1..7/14]; DRCS header state; pattern unit current code and state.
- Scrolling area (upper row, lower row | none), implicit scrolling flag.
- Device flags: recording, hard copy, display device, auxiliary device, cursor.
- Timing: wait period/timer + buffered data.
- Service break saved state (all of: sets, colors, attributes, active position) and the "inside service break" flag (until next US).
- Flash clock phase (renderer), reveal flag (viewer).

### 6.2 Reset matrix
| Event | Effect |
|---|---|
| Session start | everything default: Table 3 attributes, full-screen bg black, DDA bg transparent / fg white, parallel attributes default, markers cleared, CT1, scroll area none, implicit scrolling active, device controls default (cursor off, recording stop, hard copy stop, auxiliary off, display on), graphic sets default (G0 prim, G1 mosaic, G2 supp, G3 Table 12), 24x40, wraparound on |
| CS (0C) (ETS Table 2 p.13: DDA background and foreground, cursor parallel attributes, markers, color table and scrolling area; footnote 3 "default graphic character is SPACE") | screen cleared to SP; AP (1,1); DDA bg/fg, parallel attributes, markers, color table and scrolling area to defaults. Full-screen background and device controls NOT reset (Table 2). Graphic set designations not reset (not in Table 2). |
| APH (1E) | AP (1,1); parallel attributes reset |
| APA | AP set; parallel attributes reset |
| Full row attribute control | that attribute's markers deleted in that row |
| CAN (18) | row from AP to end blanked; markers right of AP deleted (and AP unchanged) |
| New row (cursor wraps/APR/APD etc.) | L set deactivated (3.1.2); serial attributes do not continue (markers are per row) |
| `US 2/15 4/1` / `4/2` General Display Reset | char sets reset as `US 2/15 4/3`/`4/4`; format = 24x40 (wraparound default on); alphamosaic screen filled with spaces; AP (1,1); ALL alphamosaic attributes to Part 1 1.5.2 defaults (includes full-screen bg black); geometric display reset (workstation reopened, window 0,0..1.0,0.75); photographic tables cleared; Timing WAIT terminated and its stored data deleted; following data is alphamosaic; C1 set serial (4/1) or parallel (4/2) |
| `US 2/15 4/3` / `4/4` Reset control and graphic sets | defaults G0..G3 designated; 7-bit: G0 in GL; 8-bit: G0 in GL and G2 in GR; data following = alphamosaic; C1 serial (4/3) or parallel (4/4). Screen and attributes untouched. |
| `US 2/15 4/0 RN` / `4/5 RN` Service break | see 3.9.2; temporary until next US |
| `US 2/15 4/15` | restores everything saved by the service break |
| `US 2/6 2/1` | color map, CLUTs, DCLUTs reset to defaults (not DRCS) |
| `US 2/3 2/0 ... ICS k=8/9` | deletes the existing DRCS of that identification before loading |
| Format `US 2/13 ...` | sets rows/columns/wraparound; "no assumption can be made about the subsequent contents of the screen" (ETS P6 1.0 p.1) |
ETS P8 3.1-3.2 (pp.2-3) list exactly the same actions as Annex C and do not mention DRCS memory or the color map/CLUTs/DCLUTs; so they are NOT reset by Part 8 (resolved by silence; only `US 2/6 2/1` resets the colors, ICS k=8/9 deletes DRCS). Table 2 (ETS p.13, image p-034, re-verified): session start resets full-screen bg + device controls + DDA bg/fg + parallel attributes + markers + color table + scrolling area; CS all of those except full-screen bg and device controls; APA and APH only parallel attributes; a full-row attribute the related markers in that row; CAN markers right of the AP.

---------------------------------------------------------------------------------------------------

## 7. Discrepancies between Annex C, ETS 300 072 and the community document (CB), and unverified items

### 7.1 Discrepancies / notes
| # | Topic | Annex C | CB (Marschat) | Resolution |
|---|---|---|---|---|
(ETS column: unless an item says "ETS", the ETS 300 072 clause is identical to Annex C.)
| 1 | INI / TER | 1/3 and 1/12 reserved, no function | 13 = INI ("*"), 1C = TER ("#") | CB is Btx terminal practice (keys / protocol); not display codes; decoder: ignore on display |
| 2 | Protocol chars | only NUL defined; 0/1-0/7, 1/0, 1/5-1/7, 1/10 reserved | 00-07, 10, 15-17, 1A "Protokollzeichen" | consistent in effect: ignore |
| 3 | Service break parallel form | `US 2/15 4/0 RN` serial and `US 2/15 4/5 RN` parallel | only `1F 2F 40 X` | accept both on decode; encode 4/0 |
| 4 | Wait | `US 2/14 2/1 <digits> 3/11` (Part 11) | Mupid-specific `9B 3i 3j 74` (wait t/10 s) and `9B 75` (wait for key) | CB codes are Mupid extensions; Annex C form is the standard; decoder should treat CSI with final 74/75 as Mupid (U) |
| 5 | Part 11 intro | writes "US 2/4" in the intro | | typo; US 2/14 in Part 0 and the example |
| 6 | Auto page request `9B 2i 73/72`, `1F 3D` key definition, `1F 3C`, `1F 3E` teleprograms | not in Annex C (US 3/12 private, 3/14 telesoftware, 3/13 unassigned) | Mupid-specific | out of scope; decoder skips unknown US blocks |
| 7 | Geometric VPCE | US 3/1 = geometric 3D, US 3/2 = geometric 2D, US 3/0 reserved (Montpellier) | `1F 30` = Grafik (C1), `1F 31` = Grafik (C2) | CB's numbering differs (older/Montpellier variant); out of scope |
| 8 | DCF | OCR of 3.5.7 omits DCF; PDF p.98 + T.101 main have `CSI 3/6 4/1` | 9B 36 41 | consistent; included |
| 9 | Abbreviations | MKT (2.3.9) vs MMT (3.5.3); HCW vs HCU; BBD vs "BBO"; ASK/ABK vs ANK | -- | ETS 2.3.9 p.63 and 3.5.3 p.89 both read MMT, 2.4.3 HCW: MKT/HCU were OCR; use MMT, HCW, BBD, ABK/ANK |
| 10 | RPT count | 6 LSB of parameter, char not counted (ETS P1 3.2.1 p.75 identical) | 41..7F = 1..63 | consistent; 4/0 = 0 (derived, 6 LSB = 0) |
| 11 | GR range | 3.1.4: columns 10-14; 3.1.3/P8: columns 10-15; 3.8.1: 10/1-15/14 (ETS identical) | A0-FF | A1-FE are characters; A0 and FF are not (Table 9 2/0 and 7/15 empty) |
| 12 | Full-screen attributes | 3.5.2 lists fg/bg/lining/size/flash/conceal/invert/box; App.1 1.4.5 only requires bg for Profile 1 | `1B 23 20 5i`, `5E` only | implement bg (and others best-effort) |
| 13 | Full-row protect | `CSI 3/1 5/0` (PMS), `5/1` PMC | `9B 31 50` / `9B 31 51` | consistent |
| 14 | Color table index naming | tables 1-4 (CT1..CT4 = 3/0..3/3) | tables 0-3 (`9B 3i 40`) | same codes, 0-based naming; "tafel 1 (halbton)" = CLUT2 |
| 15 | Color number base | color map 0-31 | colors "ab Nummer 16", CB says "Farbe 3 der Tafel 2 = Nr 19" (0-based table) | consistent; CB `1F 26 32 37` -> decimal 27 |
| 16 | DRCS hint | cell matrix 16x24..4x5 (16 sizes) | seven DRCS types, p in {6 7 A B C F}, q in {1 2 4}; "12 Punkten senkrecht beim 20x40-Format" | consistent subset (Profile 1) |
| 17 | `ESC 2/3 2/x Fe` for full-row/-screen | "Fe from the parallel C1 set" | `1B 23 20 5i`, `1B 23 21 4i/5i` | consistent |
| 18 | 8-bit default GR | G2 in GR | "Codes A0 bis FF = Standard-G2" | consistent |
| 19 | Reset on CS | CS does not reset full-screen background or device controls (Table 2) | "Im Grundzustand wird der Bildschirm gelöscht" refers to the reset sequences (US 2/15 4/1,4/2), which do reset the full-screen background | consistent: CS vs General Display Reset differ |
| 20 | Protected `9B 31 50` row | fine | | |
| 21 | ETS: Define FORMAT Y 4/6 | 4/6-4/14 reserved | not mentioned | ETS P6 2.0: 4/6 = 40 columns x 25 rows (rows numbered 0-24); 4/7-4/14 reserved. Not in Profile 1 (only 24x40, 20x40); decoder may accept, Btx never sends it |
| 22 | ETS: screen after FORMAT | silent | silent | ETS P6 1.0: "no assumption can be made about the subsequent contents of the screen" -> clear the screen |
| 23 | ETS: alphanumeric count | 335 characters (2.1.1) | "5 fixe Zeichensaetze" | ETS 2.1.1: 405 (includes the Greek letters, Table 13); prA1 drops the number. Latin repertoire unchanged |
| 24 | ETS: Greek primary set | not in the Annex C text read | | ETS Table 13, 3.4.4 `ESC 2/8 2/1 4/0` etc., 3.4.2 Greek diacritic composition, G2 4/0 diaeresis+acute (Greek only). Optional (Annex B 1.1.1, 1.8); not Btx |
| 25 | ETS: G2 4/0 | shown unused ("-") in the table of 4.2 | | ETS Table 9: 4/0 = diaeresis with accent (SD33), for Greek only (note 3). Fixed in 4.2 |
| 26 | ETS: G0 4/0 national marker | "@" listed as national position | | ETS Table 8 image shows no note-2 mark at 4/0, while AnnB 1.1.1 still excludes 4/0; keep it as national-variant-capable |
| 27 | ETS: Profile 1 membership | App.1 conformance lists Part 7 "fully executed" and Part 11 | | ETS AnnC 1: Profile 1 = Parts 0, 1, 4 (not 4.2.2), 5, 6, 8, 10 only. P7, P9, P11 are not Profile 1 requirements (AnnB P11 says "shall be executed" where used) |
| 28 | ETS: Profile 2 alnum | "some G2 chars" list | | ETS AnnC 2: 1.1.1 + 1.1.2 whole repertoire with fall-back presentation |
| 29 | ETS: profile switching | `ESC 2/5 4/4` DS II selector; 6/0-6/3 seen in TFI | | ETS AnnC 5: `ESC 2/5 4/4 <profile> 4/0`, 6/0-6/3 = alphamosaic profile 1-4, 6/8-6/9 geometric, 7/14 ASCII; screen undefined after switching |
| 30 | ETS: prA1 (1996 draft) | | | adds time-dependent single-layer display order, Profile 5 (Chinese), Arabic/Hebrew/Cyrillic/Chinese references, bidirectional controls, 3.4.5-3.4.8; "no deletions". Not Btx |
| 31 | ETS: serial control cell | 2.3: cell shown as a SPACE | CB: serial attributes "besetzen eine Zeichenposition" (consistent) | ETS App.B Ex.2 step 3 draws the old character unchanged at a control cell; probably schematic; follow 2.3 (U) |
| 32 | ETS: DEL glyph in alphanumeric mode | "glyph (U)" | | ETS SM34 (2.1.1 p.35): small filled square, "Gx 7/15"; resolved |
| 33 | ETS: Part 11 typos | "US 2/4" intro | | ETS P11 1.0 repeats "US 2/4" and 2.0 says "Part 8 para 3.3" for General Display Reset (is 3.1) |
| 34 | ETS: Part 9 reference | | | ETS contents says T/TE 06-06, Part 9 body and Foreword say 06-04 = ETS 300 075 |
| 35 | ETS: serial alpha black mnemonic | ANK/ASK/ABK | CB: ABK-style | ETS 2.3.1(b) text uses ABK; use ABK (alias ANK) |
| 36 | ETS: Table 4 OCR | | | entry 28 blue prints "1112111" in the OCR; image-consistent value 111111 |

### 7.2 Unverified / open items (status after consulting ETS 300 072)
Resolved by ETS or by the ETS page images (see the sections named):
1. Smoothed mosaic geometry (4.4) and G3 line drawing / smoothed glyphs (4.6): re-read at 300 dpi; only stroke widths and DG01/DG02/DG13 differences remain (U).
2. G0 national variants: ETS has none; (U) for the German assignment (not in Annex C or ETS; note in 4.1).
3. Hold mosaic: ETS text identical, still (U) (colors, reset points, alpha interaction).
4. Set-at vs set-after: resolved (3.2.1): all serial attributes are set-at; no set-after attribute exists.
5. Separated mosaic gap width: ETS "actual dimension not defined" (U). Underline row: part of the glyph, not defined (U). Flash timing: "about 1 Hz / 2 Hz", 50% and 33% (3.5). Origin cell of enlarged characters: 3.3 (origin = upper-left; parallel DBH extends up, serial down).
6. DEL glyph: small filled square (SM34). DEL in L set vs G1: Table 10 shows 7/15 solid block in the L set, empty in G1. 0xFF/0xA0: not characters.
7. Protected cells: overwritten after PMC/PMI or CS; CAN/APA/RPT behavior on protected cells (U).
8. Wraparound OFF at the border (U, ETS silent). Define FORMAT: screen contents undefined afterwards (resolved).
9. APB/APU without a scroll area: wrap (derived from 2.2 + 2.3.12).
10. Color DRCS plane examples: resolved (3.9.6, ETS P4 4.1.2 p.11); DCLUT defaults for 4/8/16 colors: resolved.
11. TFI capability bit assignment: not in ETS 300 072 (Part 10 = ETS 300 076, [ETS076]) (U here).
12. Second repertory / ISO 2375 registered DRCS finals: formula 2/(k+i), k = 8 or 12 (ETS P4 5.0); registered finals not listed (U).
13. Photographic/geometric content: out of scope (ETS 300 073, Part 3).
14. Serial control cell content: ETS App.B Ex.2 vs P1 2.3 (item 31 above) (U).
15. Behavior of ICF/DCF phase assignment across rows, and global flash clock alignment (U).
16. Parallel DBH on row 1 / serial DBH on row 24: controls inactive (resolved, 3.3); what happens to later characters then (written at normal size?) (U).

---------------------------------------------------------------------------------------------------

## 8. Appendix: source locations

PDF pages of [T101C] (1-based):
| Item | PDF page | Printed page |
|---|---|---|
| Table 1 (invert/transparent truth table) | 23 | P1 p.19 |
| Table 2 (default initiation) | 29 | P1 p.25 |
| Table 3 (default attributes) | 30 | P1 p.26 |
| Table 4 (default color map) | 32 | P1 p.28 |
| Format effector definitions | ~62 | P1 p.58 |
| Table 5 C0 | 85 | P1 p.81 |
| Table 6 serial C1 | 87 | P1 p.83 |
| Table 7 parallel C1 | 88 | P1 p.84 |
| Table 8 G0 | 90 | P1 p.86 |
| Table 9 G2 | 91 | P1 p.87 |
| Table 10 L set | 92 | P1 p.88 |
| Table 11 G1 | 93 | P1 p.89 |
| Table 12 G3 | 94 | P1 p.90 |
| 3.5 CSI controls (3.5.7 flash on pdf 98) | 96-99 | P1 pp.92-95 |
| Mosaic repertory ID tables MG/SG/DG | ~50-61 | P1 pp.46-57 |
| Part 4 DRCS | | Part 4 pp.317-330 |
| Part 5-8, 10, 11 | | pp.331-351 |
| App.1 conformance / App.2 profiles | | pp.352-362 |

[ETS072] (Part 1 printed page numbers):
| Item | printed page |
|---|---|
| Table 1 (invert truth table) | P1 p.7 |
| Table 2 / Table 3 (default initiation / attributes) | P1 pp.13-14 |
| Table 4 (default color map) | P1 p.17 |
| Alphanumeric repertoire / symbols | P1 pp.19-36 |
| Block, smoothed, line-drawing mosaic ID tables | P1 pp.38-49 |
| Tables 5, 6, 7 (C0, serial C1, parallel C1) | P1 pp.76-79 |
| Tables 8-13 (G0, G2, L, G1, G3, Greek) | P1 pp.81-86 |
| Appendix B examples | App.B pp.B-1, B-2 |
| Part 4 DRCS / Part 5 color / Part 6 / Part 8 / Part 11 | pp. per part |
| Annex B conformance, Annex C profiles | AnnB pp.1-8, AnnC pp.1-4 |
Amendment: [ETS072A1].
