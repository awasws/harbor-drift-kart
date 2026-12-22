#!/usr/bin/env python3
"""Rasterise draw commands from tools/screenshot.mjs into PNG screenshots.
Renders at 2x and downsamples for antialiasing. Output: 1280x720 PNGs."""
import json, math, os, re, sys
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
SS = 2  # supersample factor
NAMES = {1: '01-cover-drift-battle.png', 2: '02-starting-grid.png',
         3: '03-turbo-and-oil.png', 4: '04-finish-results.png'}
FONT_DIRS = ['/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',
             '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf']
_font_cache = {}

def font(size, bold):
    key = (round(size), bold)
    if key not in _font_cache:
        path = FONT_DIRS[0] if bold else FONT_DIRS[1]
        _font_cache[key] = ImageFont.truetype(path, max(6, round(size)))
    return _font_cache[key]

def parse_color(style, alpha=1.0):
    if isinstance(style, str):
        m = re.match(r'rgba?\(([^)]+)\)', style)
        if m:
            parts = [float(p) for p in m.group(1).split(',')]
            a = parts[3] if len(parts) > 3 else 1.0
            return (int(parts[0]), int(parts[1]), int(parts[2]), int(255 * a * alpha))
        if style.startswith('#') and len(style) == 7:
            return (int(style[1:3], 16), int(style[3:5], 16), int(style[5:7], 16), int(255 * alpha))
    return (0, 0, 0, int(255 * alpha))

def subpaths(path):
    subs, cur = [], []
    for seg in path:
        if seg[0] == 'M':
            if len(cur) > 1: subs.append(cur)
            cur = [tuple(seg[1])]
        elif seg[0] == 'L':
            cur.append(tuple(seg[1]))
        elif seg[0] == 'Z':
            if cur: cur.append(cur[0])
    if len(cur) > 1: subs.append(cur)
    return subs

def render(shot):
    with open(os.path.join(ROOT, 'screenshots', f'.shot{shot}.json')) as f:
        commands = json.load(f)
    img = Image.new('RGBA', (1280 * SS, 720 * SS), (20, 96, 126, 255))
    for cmd in commands:
        layer = Image.new('RGBA', img.size, (0, 0, 0, 0))
        d = ImageDraw.Draw(layer)
        alpha = cmd.get('alpha', 1.0)
        color = parse_color(cmd.get('style'), alpha)
        S = lambda pts: [(x * SS, y * SS) for x, y in pts]
        if cmd['t'] == 'poly':
            d.polygon(S(cmd['pts']), fill=color)
        elif cmd['t'] == 'line':
            d.line(S(cmd['pts']), fill=color, width=max(1, round(cmd['width'] * SS)), joint='curve')
        elif cmd['t'] == 'fill':
            for sub in subpaths(cmd['path']):
                if len(sub) >= 3: d.polygon(S(sub), fill=color)
        elif cmd['t'] == 'stroke':
            for sub in subpaths(cmd['path']):
                if len(sub) >= 2:
                    d.line(S(sub), fill=color, width=max(1, round(cmd['width'] * SS)), joint='curve')
        elif cmd['t'] == 'text':
            fnt = font(cmd['size'] * SS, cmd.get('bold'))
            x, y = cmd['at'][0] * SS, cmd['at'][1] * SS
            anchor = {'left': 'ls', 'center': 'ms', 'right': 'rs'}.get(cmd.get('align', 'left'), 'ls')
            if abs(cmd.get('angle', 0)) > 0.01:
                # rotated text (container labels): render on its own tile
                tile = Image.new('RGBA', (600 * SS, 120 * SS), (0, 0, 0, 0))
                td = ImageDraw.Draw(tile)
                td.text((300 * SS, 60 * SS), cmd['text'], font=fnt, fill=color, anchor='ms')
                tile = tile.rotate(-math.degrees(cmd['angle']), expand=False, resample=Image.BICUBIC)
                layer.alpha_composite(tile, (int(x - 300 * SS), int(y - 60 * SS)))
            else:
                d.text((x, y), cmd['text'], font=fnt, fill=color, anchor=anchor)
        img.alpha_composite(layer)
    img = img.convert('RGB').resize((1280, 720), Image.LANCZOS)
    out = os.path.join(ROOT, 'screenshots', NAMES[shot])
    img = img.quantize(colors=256, method=Image.MEDIANCUT, dither=Image.NONE)
    img.save(out, optimize=True)
    print(out, img.size, os.path.getsize(out), 'bytes')

for shot in (1, 2, 3, 4):
    render(shot)
