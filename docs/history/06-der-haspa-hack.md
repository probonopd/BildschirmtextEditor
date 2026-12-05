# Kapitel 6: Der Haspa-Hack (November 1984)

*Eine Spendenseite für 9,97 DM, ein Kassettenrelais im Taschenrechner und ein Hack, der das Bild von Btx in der Öffentlichkeit prägte.*

## Ein Verein aus Berlin und Hamburg

Der Chaos Computer Club entstand am 12. September 1981 in West-Berlin, am Tisch der Kommune I in den Redaktionsräumen der taz. Gründer waren Wau Holland und Klaus Schleisiek; entwickelt hat sich der Club vor allem in Hamburg, wo beide wohnten.[^1] Herwart "Wau" Holland starb 2001 im Alter von 49 Jahren.[^2] Anfang 1984 erschien die erste Ausgabe der "Datenschleuder", des "wissenschaftlichen Fachblatts für Datenreisende".[^1] Der Club war als registrierter Seitenanbieter selbst im Btx vertreten und betrieb eine "Spendenseite".[^3]

## Die Warnungen

Im Oktober 1984 schrieb der CCC an Datenschutzbehörden und an die Bundespost, Anfang November sprach Wau Holland bei der Datenschutz-Fachtagung (Dafta) über die Schwächen des Systems.[^4] Die Dafta war die achte Tagung ihrer Art und fand in Köln statt.[^3][^5] Die Post, schreibt Detlef Borchers 2024 in heise online, habe auf diese Warnungen nicht reagiert.[^4]

## Was in der Nacht geschah

Die Geschichte des Hacks lässt sich in drei Teilen erzählen, auch wenn die Berichte im Einzelnen voneinander abweichen.[^4][^2][^3]

*Die Lücke.* Eine Btx-Seite fasste 1.626 Zeichen, doch der Zeichenzähler zählte ungenau, und überzähliger Text wurde nicht gelöscht. Auf dem Bildschirm blieben Reste aus dem Speicher stehen, darunter das Passwort der Hamburger Sparkasse.[^3] Technisch war es ein Datenüberlauf, der Teile des Hauptspeichers eines Zugangsrechners vom Typ Series/1 an das Terminal eines Nutzers ausgab; eine Analyse des Speicherabzugs habe Kennung und Klartext-Passwort eines Haspa-Zugangs geliefert.[^1] Die Computerwoche nannte das "Bitsalat", der auch Kennungen anderer Nutzer sichtbar machte.[^5]

*Die Aktion.* Mit dieser Kennung der Haspa wählte sich ein CCC-Mitglied ein und rief wieder und wieder die kostenpflichtige Seite des eigenen Clubs auf, die pro Aufruf 9,97 DM kostete. Zählt man die Aufrufe, kommt heise auf 13.504 Abrufe und einen virtuellen Betrag von 134.634,88 DM; die dpa 2014 auf 13.510 Abrufe und rund 135.000 DM.[^4][^2] Die Zeit nannte ebenfalls rund 135.000 Mark, die man der Bank zurückgegeben habe, und schilderte, dass ein Heimcomputer etwa alle drei Sekunden die Seite aufrief; die Aktion lief nach der Zeit von Samstag 18 Uhr bis Sonntag 13 Uhr,[^3] heise datiert sie dagegen auf die Nacht vom 16. auf den 17. November.[^4] Steffen Wernéry und Wau Holland bedienten sich nach der heise-Darstellung eines 31-zeiligen BASIC-Programms, das auf einem Olivetti-M10-Taschencomputer lief und über das Motorrelais des Kassettenrecorders die Tasten bediente.[^4] Holland beschrieb laut dpa das Geräusch dieser Automatik als "Klack-Klack".[^2]

*Die Wirkung.* Am 19. November 1984 verschickte der CCC seine erste Pressemitteilung; in der englischen Fassung trägt sie den Titel "Bank robbery" und fordert ein Verbot von Finanztransaktionen über Btx.[^4] Das ZDF-"heute journal" brachte die Geschichte im Fernsehen.[^1] Bei einer Vorführung, die die Computerwoche nach Hamburg verortet, zeigten die Hacker, wie der Seitenüberlauf Daten anderer Nutzer verriet; der Hamburger Datenschutzbeauftragte war dabei, und ein Sprecher der Hamburger Sparkasse erklärte, niemand sei in den Rechner oder in ein Kundenkonto eingedrungen, man sei aber entsetzt, dass das System unsicherer sei als von der Post behauptet.[^5]

Die Summe schwankt je nach Quelle nur wenig: 135.000 Mark im Jahr 1984,[^5] knapp 134.000 D-Mark im Jahr 2013,[^9] 134.634,88 DM nach den gezählten Abrufen.[^4] Eine weitere Angabe lautet 134.694,70 DM.[^10]

## Was die Beteiligten sagten

Nicht alle sahen einen Hack. Eric Danke, damals Projektleiter bei der Bundespost, meint, der CCC habe Btx nie gehackt; man habe nur auf einer Informationsveranstaltung der Haspa ein Passwort ausgespäht.[^2][^4] Die Computerwoche zitierte 2014 Wernéry, man habe sich im Krieg mit der Post befunden; unautorisierte Modems seien damals eine Straftat gewesen.[^2] Ein Datenschutz-Fachmann, Reinhard Vossbein von der GDD, sagte, wer in den nächsten zwei bis drei Jahren in Btx einsteige, "gehört wegen Dummheit bestraft".[^5] Die Post versuchte, den Überlauf mit einer Behelfsregel zu stopfen: eine Seite durfte ein Zeichen weniger enthalten, doch der Fehler blieb.[^5] Nach einem von heise zitierten späteren Vernehmungsvermerk gab es damals keinen "Hackerparagraphen", nach dem man die Aktion hätte verfolgen können.[^4]

Vossbein schätzte, dass es zwei bis drei Jahre dauern würde, die Schwächen von Btx gründlich zu beheben. Ulrich Kranz von der SCS in Essen kritisierte Nutzer, die die Standardpasswörter aus Herstellerprospekten behielten, und nannte Datex-P "das Medium für den fortgeschrittenen Hacker".[^5]

## Hamburger Orte

Aus Hamburg kamen der Club, die Sparkasse und die Vorführung; die Computerwoche nennt nur die Stadt.[^5] Ein Foto auf Wikimedia Commons zeigt am Adolphsplatz die "ehemalige Zentrale der HASPA" (Bau von 1906/07).[^6] Die Koordinaten der Sparkasse sind in der Ortsliste (orte.md) vermerkt.[^7]

## Nachspiel

Der Hack machte den CCC in einer Nacht berühmt; die Fachleute stritten allerdings darüber, ob es überhaupt ein Hack war.[^2] Wernéry wurde 1988 in Paris wegen eines Zugriffs auf ein NASA-Netz festgenommen und blieb eine Woche in Haft.[^2] Die Zeit schrieb am 30. November 1984, mit nur etwa 19.000 Teilnehmern sei Btx von den 150.000 des Ministeriums weit entfernt, und deutete den CCC-Coup als einen befreienden Schlag, der uns kurz von der Herrschaft der Maschinen erlöse.[^3] Danke klagte 1992, die Länder hätten die Telekom beim Btx faktisch enteignet (Kapitel 9).[^8]

## Personen und Orte

| Name / Ort | Rolle | Kapitel |
|---|---|---|
| Herwart "Wau" Holland | CCC-Mitgründer, Programm und Dafta-Vortrag[^1][^4] | 6 |
| Steffen Wernéry | CCC, Aktion in der Nacht[^4] | 6 |
| Klaus Schleisiek | CCC-Mitgründer[^1] | 6 |
| Reinhard Vossbein | GDD-Vorstand, zitiert in Zeit und Computerwoche[^5] | 6 |
| Detlef Borchers | Autor des heise-Rückblicks[^4] | 6 |
| Hamburg (Haspa, CCC) | Ort der Sparkasse und des Clubs[^1][^5] | 6 |
| Köln | Dafta, 8. Datenschutz-Fachtagung[^3] | 6 |
| Berlin (taz) | Gründungsort des CCC[^1] | 6 |
| Ulrich Kranz | SCS, Essen, nannte Datex-P "das Medium für den fortgeschrittenen Hacker"[^5] | 6 |

## Quellen

[^1]: Wikipedia (de), "Chaos Computer Club", https://de.wikipedia.org/wiki/Chaos_Computer_Club (dort zitiert u. a. ZDF heute journal zum Btx-Hack), abgerufen 2026-12.

[^2]: dpa, "Wie die Illusion sicherer Netze zerstört wurde" (Titel laut URL-Adresse; 30 Jahre Btx-Hack), Computerwoche, 14.11.2014, https://www.computerwoche.de/article/2785660/wie-die-illusion-sicherer-netze-zerstoert-wurde.html, abgerufen 2026-12.

[^3]: Thomas von Randow, "Ein Schlag gegen das System: Ein Computerclub deckt Sicherheitslücken im Btx-Programm der Post auf", Die Zeit Nr. 49, 30.11.1984; englische Übersetzung "Btx System (1984)" in: German History in Documents and Images / GHI, https://germanhistory-intersections.org/en/knowledge-and-education/ghis:document-22, abgerufen 2026-12.

[^4]: Detlef Borchers, "40 years ago: the Btx hack celebrates a happy birthday", heise online, 18.11.2024, https://heise.de/-10040281 (maschinenübersetzte Fassung des deutschen Originals), abgerufen 2026-12.

[^5]: Bericht zur 8. Dafta in Köln (Titel laut URL-Adresse: "dafta mit lifetest hacker knacken btx system"), Computerwoche, 23.11.1984, https://www.computerwoche.de/article/2843663/dafta-mit-lifetest-hacker-knacken-btx-system.html, abgerufen 2026-12.

[^6]: Wikimedia Commons, Metadaten per MediaWiki-API-Abfrage (https://commons.wikimedia.org/w/api.php?action=query&prop=imageinfo&iiprop=extmetadata ...); abgerufen 2026-12.

[^7]: Wikipedia (de), Koordinaten per MediaWiki-API-Abfrage (https://de.wikipedia.org/w/api.php?action=query&prop=coordinates ...) zu Hamburger Sparkasse, Hildesheim, Kronach, Neuss; abgerufen 2026-12.

[^8]: Artikel zum Datex-J-Start (Überschrift laut Abruf: "Zum Datex-J-Start erhebt die Telekom eine Nutzungsgebühr"; URL-Titel: "Comeback für Btx im Datex-J mit überarbeiteter Konzeption"), Computerwoche, 20.11.1992, https://www.computerwoche.de/article/2828641/comeback-fuer-btx-im-datex-j-mit-ueberarbeiteter-konzeption.html, abgerufen 2026-12.

[^9]: "Pixel-Grafiken und tröpfelnde Daten: Btx startete vor 30 Jahren", Computerwoche, 27.8.2013, https://www.computerwoche.de/article/2742137/btx-startete-vor-30-jahren.html, abgerufen 2026-12.

[^10]: "Bildschirmtext (BTX)", Fernmeldeclub, https://www.fernmeldeclub.de/btx.html, abgerufen 2026-12.

---

[Zur Übersicht](README.md)
