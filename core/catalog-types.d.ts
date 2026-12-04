/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

// Types of the control function catalog (data/codes.json). Kept apart from types.d.ts,
// which describes tokens; the catalog describes what a token MEANS for a human reader.

/** The groups the byte view and the explain panel sort control functions into. */
export type CatalogCategory =
  | 'cursor' | 'charset' | 'attribute' | 'color' | 'format' | 'reset'
  | 'drcs' | 'definition' | 'device' | 'protocol' | 'text' | 'other';

/** Text in every supported UI language. */
export interface LocalizedText {
  en: string;
  de: string;
}

/** One control function, as described in data/codes.json. */
export interface CatalogEntry {
  /** Lookup key, e.g. "c0:0C" or "csi:0:40"; see core/catalog.js keyFor. */
  key: string;
  /** Short spec name such as "CS"; empty for generic entries without one. */
  mnemonic: string;
  name: LocalizedText;
  category: CatalogCategory;
  /** One sentence. */
  short: LocalizedText;
  /** A few sentences for readers interested in the history and the pitfalls. */
  long: LocalizedText;
  /** Clause citations, e.g. "ETS 300 072 P1 2.2". */
  spec: string[];
  /** true if a Btx (Profile 1) page uses it. */
  btx: boolean;
}

export interface Catalog {
  entries: CatalogEntry[];
  byKey: Map<string, CatalogEntry>;
}
