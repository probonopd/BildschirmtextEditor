/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file The map projection shared by the PNG renderer and the page builder, so a place
 * lands in the same Btx cell in both.
 *
 * Plain equirectangular, stretched so that 640 x 300 pixels cover 40 x 15 Btx cells
 * (a cell is 8 x 10 units on the screen, so the picture is 2.13 : 1). The longitude span
 * times cos(50 deg) divided by the latitude span is about 2.2, so the distortion is small.
 */

export const MAP = { lon0: -6, lon1: 21, lat0: 46, lat1: 54.2, width: 640, height: 300, cols: 40, rows: 15 };

/**
 * @param {number} lat
 * @param {number} lon
 * @returns {{x: number, y: number}} pixel in the map image
 */
export function project(lat, lon) {
  return {
    x: ((lon - MAP.lon0) / (MAP.lon1 - MAP.lon0)) * MAP.width,
    y: ((MAP.lat1 - lat) / (MAP.lat1 - MAP.lat0)) * MAP.height,
  };
}

/**
 * @param {number} lat
 * @param {number} lon
 * @returns {{col: number, row: number}} 0-based cell inside the picture
 */
export function cellOf(lat, lon) {
  const { x, y } = project(lat, lon);
  return { col: Math.floor((x / MAP.width) * MAP.cols), row: Math.floor((y / MAP.height) * MAP.rows) };
}
