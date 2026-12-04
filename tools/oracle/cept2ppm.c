/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */
/* oracle wrapper: cept2ppm <in.cept> <out.ppm> [cells.json]; 480x240 native, no scaling */
#include <stdio.h>
#include <stdlib.h>
#include <stdint.h>
#include "btx_decoder/xfont.h"
#include "btx_decoder/layer2.h"
#include "btx_decoder/attrib.h"
#include "btx_decoder/layer6.h"
int quit = 1, keyboard_mode = 0;
extern struct screen_cell screen[24][40];
int main(int argc, char **argv)
{
	if (argc < 3) { fprintf(stderr, "usage: %s in.cept out.ppm [cells.json]\n", argv[0]); return 1; }
	FILE *f = fopen(argv[1], "rb");
	if (!f) { perror("open"); return 1; }
	static uint8_t buf[1024 * 1024 - 8];
	size_t s = fread(buf, 1, sizeof(buf), f);
	fclose(f);
	for (size_t n = 0; n < s; n++) layer2_write_readbuffer(buf[n]);
	init_xfont();
	init_layer6();
	size_t cnt = 0;
	while (layer2_eof() != 0 && cnt++ < s * 2) process_BTX_data();
	FILE *o = fopen(argv[2], "wb");
	fprintf(o, "P6 480 240 255\n");
	fwrite(memimage, 480 * 240 * 3, 1, o);
	fclose(o);
	if (argc > 3) {
		o = fopen(argv[3], "w");
		fprintf(o, "[");
		for (int y = 0; y < 24; y++) for (int x = 0; x < 40; x++) {
			struct screen_cell *c = &screen[y][x];
			fprintf(o, "%s{\"y\":%d,\"x\":%d,\"chr\":%u,\"set\":%u,\"attr\":%u,\"real\":%u,\"fg\":%u,\"bg\":%u}",
				(y || x) ? "," : "", y, x, c->chr, c->set, c->attr, c->real, c->fg, c->bg);
		}
		fprintf(o, "]\n");
		fclose(o);
	}
	return 0;
}
