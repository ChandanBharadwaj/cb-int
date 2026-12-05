#!/usr/bin/env python3
"""Regenerates cb-ml-transformers/interview-index.html from the lesson pages.

Every <summary> inside a <div class="interview"> block is collected, grouped by
module and page in manifest order. Run from anywhere:
    python3 cb-ml-transformers/tools/build_interview_index.py
"""
import html
import json
import os
import re
import subprocess

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
manifest = json.loads(subprocess.check_output([
    'node', '-e',
    "global.window={};require(%s);console.log(JSON.stringify(window.SITE_MANIFEST))"
    % json.dumps(os.path.join(ROOT, 'assets/js/manifest.js'))]))

SUMMARY = re.compile(r'<summary>(.*?)</summary>', re.S)


def questions(path):
    text = open(path, encoding='utf-8').read()
    i = text.find('<div class="interview">')
    if i < 0:
        return []
    return [re.sub(r'\s+', ' ', q).strip() for q in SUMMARY.findall(text[i:])]


sections, total = [], 0
for m in manifest['modules']:
    if m.get('coming'):
        continue
    mid = m['num'].lower()
    blocks, n = [], 0
    for p in m['pages']:
        rel = '%s/%s.html' % (m['slug'], p['slug'])
        qs = questions(os.path.join(ROOT, rel))
        if not qs:
            continue
        n += len(qs)
        items = '\n'.join('    <li><a href="%s">%s</a></li>' % (rel, q) for q in qs)
        blocks.append('  <h3 style="margin-bottom:0.3rem;"><a href="%s">%s</a></h3>\n'
                      '  <ul style="margin-top:0.2rem;">\n%s\n  </ul>' % (rel, html.escape(p['title']), items))
    total += n
    sections.append((mid, '  <h2 id="%s">%s · %s <span style="color:var(--muted);font-weight:400;font-size:0.8em;">(%d questions)</span></h2>\n%s'
                     % (mid, m['num'], html.escape(m['title']), n, '\n'.join(blocks))))

jump = ' · '.join('<a href="#%s">%s</a>' % (mid, mid.upper()) for mid, _ in sections)
out = '''<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Interview Index — The Missing Middle</title>
  <link rel="icon" href="data:image/svg+xml,<svg xmlns=%%22http://www.w3.org/2000/svg%%22 viewBox=%%220 0 100 100%%22><text y=%%22.9em%%22 font-size=%%2290%%22>🧠</text></svg>">
  <link rel="stylesheet" href="assets/css/site.css">
</head>
<body>
<main id="content">
  <h1>Interview Index</h1>
  <p>Every interview question in the course (<strong>%d of them</strong>), grouped by module. Each one links to the page that teaches the answer. Use it as a self-quiz: read the question, answer out loud, then open the page to check.</p>
  <p style="font-size:0.9rem;">Jump to: %s</p>
  <hr>
%s
  <hr>
  <p style="font-size:0.85rem;color:var(--muted);">
    Back to <a href="index.html">the course map</a> · <a href="glossary.html">Glossary</a>.
  </p>
</main>
<script src="assets/js/manifest.js"></script>
<script src="assets/js/site.js"></script>
</body>
</html>
''' % (total, jump, '\n'.join(s for _, s in sections))
open(os.path.join(ROOT, 'interview-index.html'), 'w', encoding='utf-8').write(out)
print('interview-index.html: %d questions' % total)
