#!/usr/bin/env python3
#
# Copyright (c) 2026 Simon Peter
#
# SPDX-License-Identifier: BSD-2-Clause
#
"""mkstream.py <dir/page> -> stdout: parallel mode + palette + include + page cept (mimics server/neu-ulm.py create_preamble)"""
import sys, json, os
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../repos/bildschirmtext/server'))
def rd(path):
    if os.path.isfile(path): return open(path,'rb').read()
    from cm.makePage import CM
    return bytes(CM.read(path+'.cm'))
def define_palette(pal, start=16):
    out = bytearray(b'\x1f\x26\x20\x1f\x26'); out.append(0x30+start//10); out.append(0x30+start%10)
    for h in pal:
        if len(h)==7: r,g,b=(int(h[i:i+2],16) for i in (1,3,5))
        else: r,g,b=(int(c,16)<<4 for c in h[1:4])
        bit=lambda v,n:(v>>n)&1
        out.append(0x40|bit(r,7)<<5|bit(g,7)<<4|bit(b,7)<<3|bit(r,6)<<2|bit(g,6)<<1|bit(b,6))
        out.append(0x40|bit(r,5)<<5|bit(g,5)<<4|bit(b,5)<<3|bit(r,4)<<2|bit(g,4)<<1|bit(b,4))
    return bytes(out)
base=sys.argv[1]; d=os.path.dirname(base)+"/"
meta=json.load(open(base+".meta")) if os.path.exists(base+".meta") else {}
o=bytearray(b'\x1b\x22\x41\x0c')
if "palette" in meta:
    p=json.load(open(d+meta["palette"]+".pal")); o+=define_palette(p["palette"],p.get("start_color",16))
if "include" in meta:
    inc=d+meta["include"]+".inc"
    if not (os.path.isfile(inc) or os.path.isfile(inc+".cm")): inc=d+meta["include"]+".cept"
    data=rd(inc)
    if data[:1]!=b'\x1f': o+=b'\x1f\x41\x41'
    o+=data
o+=(open(base+".cept","rb").read() if os.path.isfile(base+".cept") else bytes(__import__("cm.makePage",fromlist=["CM"]).CM.read(base+".cm")))
sys.stdout.buffer.write(o)
