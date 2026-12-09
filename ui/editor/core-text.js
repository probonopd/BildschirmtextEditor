/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file Translates the English texts that core/project.js and core/imageimport.js produce.
 * The core modules stay language-free and keep their stable codes; their messages carry the
 * variable parts (page ids, counts) in a fixed wording, which is taken apart here and put
 * into the dictionary text of the active language. A text this table does not know is shown
 * as the core wrote it, so a new core message is never lost, only untranslated.
 */

import { t } from '../i18n.js';

/**
 * @typedef {object} Rule
 * @property {RegExp} pattern
 * @property {string} key dictionary key
 * @property {string[]} names parameter name of each capture group
 */

/** @type {Record<string, Rule>} */
const ISSUE_RULES = {
  'bad-base': { pattern: /^The provider number "([\s\S]*)" must consist of digits only\.$/, key: 'project.issue.bad-base', names: ['base'] },
  'reserved-prefix': { pattern: /starting with (\S+) itself[\s\S]*below (\d+) could/, key: 'project.issue.reserved-prefix', names: ['digit', 'base'] },
  'publisher-name-long': { pattern: /first (\d+) characters/, key: 'project.issue.publisher-name-long', names: ['max'] },
  'no-start': { pattern: /^The start page (\S+) does not exist\.$/, key: 'project.issue.no-start', names: ['start'] },
  unreachable: { pattern: /^Page (\S+) cannot be reached/, key: 'project.issue.unreachable', names: ['page'] },
  'outside-base': { pattern: /^Page (\S+) is not below the provider number (\d+);/, key: 'project.issue.outside-base', names: ['page', 'base'] },
  'link-key': { pattern: /^Link key "([\s\S]*)" cannot be typed/, key: 'project.issue.link-key', names: ['key'] },
  'broken-link': { pattern: /^Page (\S+): key ([\s\S]*) leads to (\S+), which does not exist\.$/, key: 'project.issue.broken-link', names: ['page', 'key', 'target'] },
  'external-link': { pattern: /^Page (\S+): key ([\s\S]*) leads to (\S+), a page of another provider\.$/, key: 'project.issue.external-link', names: ['page', 'key', 'target'] },
  'mixed-choices': { pattern: /^Page (\S+) mixes one-digit and two-digit choices/, key: 'project.issue.mixed-choices', names: ['page'] },
  'missing-next-link': { pattern: /^Page (\S+) has a follow-up page (\S+) but/, key: 'project.issue.missing-next-link', names: ['page', 'next'] },
  'no-clear-screen': { pattern: /^Page (\S+) does not clear the screen/, key: 'project.issue.no-clear-screen', names: ['page'] },
  'encode-error': { pattern: /^Page (\S+): ([\s\S]*)$/, key: 'project.issue.encode-error', names: ['page', 'detail'] },
};

/**
 * @param {Rule} rule
 * @param {string} message
 * @returns {string | null} null when the message does not have the expected shape
 */
function apply(rule, message) {
  const m = rule.pattern.exec(message);
  if (!m) {
    return null;
  }
  /** @type {Record<string, string>} */
  const params = {};
  rule.names.forEach((name, i) => {
    params[name] = m[i + 1];
  });
  return t(rule.key, params);
}

/**
 * @param {import('../../core/types').ProjectIssue} issue
 * @returns {string}
 */
export function issueText(issue) {
  if (issue.code === 'header-footer-used') {
    const m = /^Page (\S+): row (\d+) is overwritten by the server's (header|footer)\./.exec(issue.message);
    if (m) {
      return t(m[3] === 'header' ? 'project.issue.header-used' : 'project.issue.footer-used', { page: m[1], row: m[2] });
    }
    return issue.message;
  }
  const rule = ISSUE_RULES[issue.code];
  return (rule && apply(rule, issue.message)) ?? issue.message;
}

const STEP_NOTE = ' (two code positions each)';

/** @type {Rule[]} */
const IMPORT_RULES = [
  { pattern: /^Mosaic (\d+) x (\d+) dots, (\d+) colors, no custom characters needed\.$/, key: 'project.image.msg.mosaic', names: ['width', 'height', 'colors'] },
  { pattern: /^Unknown import mode ([\s\S]*)\.$/, key: 'project.image.msg.unknownMode', names: ['mode'] },
  { pattern: /^The target (\d+) x (\d+) at column (\d+), row (\d+) does not fit on the page\.$/, key: 'project.image.msg.noFit', names: ['cols', 'rows', 'col', 'row'] },
];

/**
 * The note on characters that take two code positions each, as a translated fragment.
 * @param {string | undefined} note the core's wording of it, or undefined
 * @returns {string}
 */
function stepNote(note) {
  return note ? t('project.image.stepNote') : '';
}

/**
 * @param {string} message message of an import result or an error of importImage
 * @returns {string}
 */
export function importText(message) {
  for (const rule of IMPORT_RULES) {
    const text = apply(rule, message);
    if (text !== null) {
      return text;
    }
  }
  const overflow = /^The picture needs (\d+) different custom characters( \(two code positions each\))?, but only (\d+) fit on the page \((\d+) of 94 code positions are free\)\./.exec(message);
  if (overflow) {
    return t('project.image.msg.overflow', { needed: overflow[1], step: stepNote(overflow[2]), capacity: overflow[3], free: overflow[4] });
  }
  const done = /^(\d+) custom characters( \(two code positions each\))? of (\d+) possible, (\d+) of (\d+) code positions\.(?: (\d+) similar characters were merged to fit\.)?$/.exec(message);
  if (done) {
    const text = t('project.image.msg.done', { used: done[1], step: stepNote(done[2]), capacity: done[3], codes: done[4], codesAvailable: done[5] });
    return done[6] ? `${text} ${t('project.image.msg.merged', { merged: done[6] })}` : text;
  }
  return message;
}

/** @type {Rule[]} */
const ERROR_RULES = [
  { pattern: /^Page (\S+) already exists\.$/, key: 'project.error.exists', names: ['id'] },
  { pattern: /^Page id (\S+) already exists\.$/, key: 'project.error.exists', names: ['id'] },
  { pattern: /^No page (\S+)\.$/, key: 'project.error.noPage', names: ['id'] },
  { pattern: /^Page (\S+) is the start page; choose another start page first\.$/, key: 'project.error.isStart', names: ['id'] },
  { pattern: /^The provider number must consist of digits only, got "([\s\S]*)"\.$/, key: 'project.error.baseDigits', names: ['base'] },
  { pattern: /^"([\s\S]*)" is not a page id: expected digits followed by one lower-case letter, e\.g\. "([\s\S]*)"\.$/, key: 'project.error.notPageId', names: ['id', 'example'] },
  { pattern: /^Page id "([\s\S]*)" does not start with the provider number (\d+)\.$/, key: 'project.error.notBelowBase', names: ['id', 'base'] },
  { pattern: /^Not a Bildschirmtext editor project file/, key: 'project.error.notProject', names: [] },
  { pattern: /^Project file lacks name, base or start\.$/, key: 'project.error.lacksBase', names: [] },
  { pattern: /^Project file lacks the publisher name and color\.$/, key: 'project.error.lacksPublisher', names: [] },
  { pattern: /^Project file lacks pages\.$/, key: 'project.error.lacksPages', names: [] },
  { pattern: /^Page (\S+) of the project file is damaged\.$/, key: 'project.error.damaged', names: ['id'] },
  { pattern: /^Page (\S+) mixes one-digit \(([^)]*)\) and two-digit choices \(([^)]*)\)/, key: 'project.btl.mixed', names: ['page', 'one', 'two'] },
  { pattern: /^Page (\S+) has choices a BTL page cannot hold: ([\s\S]*)\.$/, key: 'project.btl.keys', names: ['page', 'keys'] },
  { pattern: /^Page (\S+) needs (\d+) bytes, but a BTL record has room for (\d+)\.$/, key: 'project.btl.tooBig', names: ['page', 'size', 'room'] },
  { pattern: /^Page (\S+) needs (\d+) decoder definition pages [\s\S]*BTL allows (\d+)\.$/, key: 'project.btl.tooManyDecoderPages', names: ['page', 'count', 'max'] },
  { pattern: /^This is not a BTL file: (\d+) bytes/, key: 'project.btl.notBtl', names: ['size'] },
  { pattern: /^Page (\S+) needs the decoder definitions of page (\S+), which the file does not contain\.$/, key: 'project.btl.missingDecoderPage', names: ['page', 'ref'] },
  { pattern: /^The BTL file contains no page with build code\.$/, key: 'project.btl.empty', names: [] },
];

/**
 * The message of an error thrown by core/project.js or core/imageimport.js (or by the
 * project controller), in the active language.
 *
 * @param {unknown} error
 * @returns {string}
 */
export function errorText(error) {
  const message = error instanceof Error ? error.message : String(error);
  for (const rule of ERROR_RULES) {
    const text = apply(rule, message);
    if (text !== null) {
      return text;
    }
  }
  return importText(message);
}
