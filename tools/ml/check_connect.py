"""Checks the golden rule of Part 3 (the Missing Middle): every "Connect the dots" box says what
the idea does to latency, memory, cost or accuracy in a real system.

A page passes when its box uses at least one word from EFFECT. Pages listed in EXEMPT are the
map and the closing page, which sum up the part and teach no idea of their own.

Usage:  python3 tools/ml/check_connect.py            (lists the boxes that name no effect)
        python3 tools/ml/check_connect.py --strict   (exit 1 if there is one, or a box is missing)
"""
import re
import sys

from course import load

EFFECT = re.compile(r'latenc|millisecond|\bms\b|fast|slow|speed|throughput|per second|memory|\bRAM\b|VRAM|\bGB\b|\bMB\b|'
                    r'cost|cheap|expens|price|bill|\$|accura|recall|precision|quality|F1\b|hallucinat|wrong answer', re.I)
EXEMPT = {'m00-orientation/the-map', 'm12-your-stack/what-you-know-now'}
NO_BOX = ('recap-',)          # one-page recaps use the overview skeleton, which has no box


def box_text(page):
    m = re.search(r'Connect(?:ing)? the dots</div>', page)
    i = m.start() if m else -1
    if i < 0:
        return None
    start = page.rfind('<div', 0, page.rfind('<div', 0, i))      # the box that holds the heading
    depth, pos = 0, start
    for m in re.finditer(r'<(/?)div\b', page[start:]):
        depth += -1 if m.group(1) else 1
        if depth == 0:
            pos = start + m.end()
            break
    return re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', ' ', page[start:pos]))


def main():
    _, pages = load()
    missing, weak, n = [], [], 0
    for p in pages:
        if p['part']['key'] != 'middle' or p['id'].split('/')[1].startswith(NO_BOX):
            continue
        try:
            text = box_text(open(p['path'], encoding='utf-8').read())
        except FileNotFoundError:
            text = None
        if text is None:
            if p['id'] not in EXEMPT:
                missing.append(p)
            continue
        n += 1
        if p['id'] not in EXEMPT and not EFFECT.search(text):
            weak.append(p)
    print('%d boxes in Part 3; %d name no effect on latency, memory, cost or accuracy; %d pages have no box'
          % (n, len(weak), len(missing)))
    for p in weak:
        print('  no effect named: %s  %s' % (p['code'], p['id']))
    for p in missing:
        print('  no box:          %s  %s' % (p['code'], p['id']))
    if '--strict' in sys.argv and (weak or missing):
        sys.exit(1)


if __name__ == '__main__':
    main()
