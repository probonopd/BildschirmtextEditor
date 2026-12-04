/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */
/*
 * Oracle wrapper around btx_decoder: decodes a CEPT stream to a native 480x240 P6 PPM
 * (no scaling) and optionally dumps the 24x40 cell table as JSON.
 * Built by tools/oracle/build.sh, which puts the pinned btx_decoder checkout on the include path.
 */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <stdint.h>
#include "btx_decoder/xfont.h"
#include "btx_decoder/layer2.h"
#include "btx_decoder/attrib.h"
#include "btx_decoder/layer6.h"

/* symbols the decoder expects the front end to provide */
int quit = 1, keyboard_mode = 0;
extern struct screen_cell screen[24][40];

/* COF: the decoder inverts the glyph under a visible cursor, which would pollute the dump */
#define CEPT_COF 0x14

static void usage(const char *prog)
{
	fprintf(stderr, "usage: %s [-q] [-j cells.json] in.cept out.ppm\n"
		"  -q  silence the decoder's stderr output\n"
		"  -j  also write the 24x40 cell table as JSON\n", prog);
}

static void dump_cells(FILE *o)
{
	fprintf(o, "[");
	for (int y = 0; y < 24; y++) {
		for (int x = 0; x < 40; x++) {
			const struct screen_cell *c = &screen[y][x];
			fprintf(o, "%s{\"y\":%d,\"x\":%d,\"chr\":%u,\"set\":%u,\"attr\":%u,\"real\":%u,\"fg\":%u,\"bg\":%u}",
				(y || x) ? "," : "", y, x, c->chr, (unsigned)c->set, c->attr, c->real,
				(unsigned)c->fg, (unsigned)c->bg);
		}
	}
	fprintf(o, "]\n");
}

int main(int argc, char **argv)
{
	int quiet = 0;
	const char *json = NULL;
	int i = 1;
	for (; i < argc && argv[i][0] == '-' && argv[i][1]; i++) {
		if (!strcmp(argv[i], "-q")) {
			quiet = 1;
		} else if (!strcmp(argv[i], "-j") && i + 1 < argc) {
			json = argv[++i];
		} else {
			usage(argv[0]);
			return 1;
		}
	}
	if (argc - i != 2) {
		usage(argv[0]);
		return 1;
	}
	const char *in = argv[i], *out = argv[i + 1];
	if (quiet && !freopen("/dev/null", "w", stderr)) {
		return 1;
	}

	FILE *f = fopen(in, "rb");
	if (!f) {
		perror(in);
		return 1;
	}
	static uint8_t buf[1024 * 1024 - 8];
	size_t s = fread(buf, 1, sizeof(buf) - 1, f);
	fclose(f);
	buf[s++] = CEPT_COF;
	for (size_t n = 0; n < s; n++) {
		layer2_write_readbuffer(buf[n]);
	}
	init_xfont();
	init_layer6();
	size_t cnt = 0;
	while (layer2_eof() != 0 && cnt++ < s * 2) {
		process_BTX_data();
	}

	FILE *o = fopen(out, "wb");
	if (!o) {
		perror(out);
		return 1;
	}
	fprintf(o, "P6\n480 240\n255\n");
	fwrite(memimage, 480 * 240 * 3, 1, o);
	fclose(o);
	if (json) {
		o = fopen(json, "w");
		if (!o) {
			perror(json);
			return 1;
		}
		dump_cells(o);
		fclose(o);
	}
	return 0;
}
