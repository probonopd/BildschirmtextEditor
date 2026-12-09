/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file The file functions of a project that the Open and Save menus offer: starting a
 * project, saving it and exporting the server data. The page list (ui/editor/pages-panel.js)
 * only deals with the structure of the project.
 */

import { t } from '../i18n.js';
import { errorText } from './core-text.js';
import { exportFile } from '../export.js';
import { formDialog } from './notices.js';

/** The colors a publisher can have, as their names in the project texts. */
const COLOR_NAMES = ['black', 'red', 'green', 'yellow', 'blue', 'magenta', 'cyan', 'white'];

/**
 * @param {import('./project.js').ProjectController} projects
 * @param {(message: string, isError?: boolean) => void} say
 * @returns {{newProject: (fromCurrent: boolean) => Promise<boolean>, saveProject: () => void, exportZip: () => void, exportBtl: () => void}}
 */
export function createProjectActions(projects, say) {
  return {
    /**
     * @param {boolean} fromCurrent use the page being edited as the start page
     * @returns {Promise<boolean>} whether a project was made
     */
    async newProject(fromCurrent) {
      try {
        const v = await formDialog(fromCurrent ? t('project.new.fromPage.title') : t('project.new.title'), [
          { name: 'name', label: t('project.new.name'), value: t('project.new.defaultName') },
          { name: 'base', label: t('project.new.base'), value: '7777', hint: t('project.new.base.hint') },
          { name: 'publisher', label: t('project.new.publisher'), value: t('project.new.defaultName'), hint: t('project.new.publisher.hint') },
          { name: 'color', label: t('project.new.color'), type: 'select', value: '7', options: COLOR_NAMES.map((n, i) => [String(i), t(`project.color.${n}`)]) },
        ], t('project.new.create'), (v) => (/^[0-9]+$/.test(String(v.base)) ? (String(v.name).trim() ? null : t('project.new.error.name')) : t('project.new.error.base')));
        if (!v) {
          return false;
        }
        projects.create({ name: String(v.name), base: String(v.base), publisherName: String(v.publisher), publisherColor: Number(v.color) }, fromCurrent);
        return true;
      } catch (e) {
        say(errorText(e), true);
        return false;
      }
    },

    saveProject() {
      const project = projects.project;
      if (project) {
        exportFile(projects.json(), `${project.base}.btxproject.json`, 'application/json');
      }
    },

    exportZip() {
      const project = projects.project;
      if (!project) {
        return;
      }
      try {
        exportFile(projects.exportZip(), `${project.base}-server-data.zip`, 'application/zip');
      } catch (e) {
        say(errorText(e), true);
      }
    },

    exportBtl() {
      const project = projects.project;
      if (!project) {
        return;
      }
      try {
        exportFile(projects.exportBtl(), `${project.base}.btl`, 'application/octet-stream');
      } catch (e) {
        say(errorText(e), true);
      }
    },
  };
}
