#!/usr/bin/env python3
"""Regenerates cb-nlp/interview-index.html from the lesson pages and
cb-nlp/glossary.html from the per-module term lists in tools/glossary/.

Every <details><summary>Q</summary><div>A</div></details> inside a
<div class="interview"> block is collected, grouped by module and page.
Run from anywhere:  python3 cb-nlp/tools/build_indexes.py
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

DETAILS = re.compile(r'<details>\s*<summary>(.*?)</summary>\s*(.*?)\s*</details>', re.S)
INTERVIEW = re.compile(r'<div class="interview">(.*?)\n  </div>', re.S)


def questions(path):
    text = open(path, encoding='utf-8').read()
    out = []
    for block in re.findall(r'<div class="interview">(.*?)(?=<div class="interview">|</main>)', text, re.S):
        out.extend(DETAILS.findall(block))
    return out


def rebase(fragment, module_slug):
    """Page-relative links (../x, ../../x) become index-relative."""
    fragment = re.sub(r'href="\.\./\.\./', 'href="../', fragment)
    fragment = re.sub(r'href="\.\./(?!\.\./)(?!cb-|atlas/|dsa-)', 'href="', fragment)
    fragment = re.sub(r'href="(?!https?:|\.\./|#|mailto:)([^"/]+\.html)', r'href="%s/\1' % module_slug, fragment)
    return fragment


def esc(s):
    return html.escape(s, quote=False)


parts = []
toc = []
total = 0
for mod in manifest['modules']:
    anchor = mod['num'].lower()
    sections = []
    count = 0
    for i, page in enumerate(mod['pages'], 1):
        path = os.path.join(ROOT, mod['slug'], page['slug'] + '.html')
        if not os.path.exists(path):
            continue
        qs = questions(path)
        if not qs:
            continue
        count += len(qs)
        items = '\n'.join(
            '      <details>\n        <summary>%s</summary>\n        %s\n      </details>'
            % (q.strip(), rebase(a.strip(), mod['slug'])) for q, a in qs)
        sections.append(
            '    <h3>%s.%d <a href="%s/%s.html">%s</a> <span class="pill ext">%d</span></h3>\n'
            '    <div class="interview">\n%s\n    </div>'
            % (mod['num'], i, mod['slug'], page['slug'], esc(page['title']), len(qs), items))
    if not sections:
        continue
    total += count
    toc.append('<a href="#%s">%s %s</a> (%d)' % (anchor, mod['num'], esc(mod['title']), count))
    parts.append('  <h2 id="%s">%s · %s</h2>\n%s' % (anchor, mod['num'], esc(mod['title']), '\n'.join(sections)))

page = '''<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Interview Index — Applied NLP</title>
  <link rel="icon" href="data:image/svg+xml,<svg xmlns=%%22http://www.w3.org/2000/svg%%22 viewBox=%%220 0 100 100%%22><text y=%%22.9em%%22 font-size=%%2290%%22>📝</text></svg>">
  <link rel="stylesheet" href="assets/css/site.css">
</head>
<body>
<main id="content">

  <h1>Interview Index</h1>
  <p>
    Every interview question in the track, %d in total, grouped by module and page. Tap a question to open its answer.
    The dedicated interview pages are in <a href="#m12">M12</a>; start there for a timed review, and use the
    module sections to revise one topic at a time.
  </p>
  <p style="font-size:0.9rem;">%s</p>

%s

</main>
<script src="assets/js/manifest.js"></script>
<script src="assets/js/site.js"></script>
</body>
</html>
''' % (total, ' · '.join(toc), '\n\n'.join(parts))

open(os.path.join(ROOT, 'interview-index.html'), 'w', encoding='utf-8').write(page)
print('interview-index.html: %d questions' % total)


# ---------- glossary ----------
TERM = re.compile(r'<p><strong>(.*?)</strong>: (.*?) <a href="([^"]+)">(.*?)</a></p>')
terms = {}
gdir = os.path.join(ROOT, 'tools', 'glossary')
for fn in sorted(f for f in os.listdir(gdir) if f.endswith('.txt')):
    for line in open(os.path.join(gdir, fn), encoding='utf-8'):
        m = TERM.match(line.strip())
        if not m:
            continue
        term, definition, href, title = m.groups()
        key = html.unescape(re.sub(r'<[^>]+>', '', term)).lower()
        terms.setdefault(key, (term, definition, []))[2].append((href, title))

letters = {}
for key in sorted(terms):
    first = key[0].upper()
    letters.setdefault(first if first.isalpha() else '#', []).append(terms[key])

body = []
for letter in sorted(letters):
    body.append('  <h2 id="%s">%s</h2>' % (letter.lower() if letter != '#' else 'num', letter))
    for term, definition, links in letters[letter]:
        refs = ', '.join('<a href="%s">%s</a>' % l for l in links)
        body.append('  <p><strong>%s</strong>: %s &rarr; %s</p>' % (term, definition, refs))
jump = ' · '.join('<a href="#%s">%s</a>' % (l.lower() if l != '#' else 'num', l) for l in sorted(letters))

gpage = '''<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Glossary — Applied NLP</title>
  <link rel="icon" href="data:image/svg+xml,<svg xmlns=%%22http://www.w3.org/2000/svg%%22 viewBox=%%220 0 100 100%%22><text y=%%22.9em%%22 font-size=%%2290%%22>📝</text></svg>">
  <link rel="stylesheet" href="assets/css/site.css">
</head>
<body>
<main id="content">

  <h1>Glossary</h1>
  <p>
    %d terms used in this track, each with a one-sentence definition and the page that teaches it.
    For transformer internals, see the
    <a href="../cb-ml-transformers/glossary.html">Missing Middle glossary</a>.
  </p>
  <p style="font-size:0.9rem;">%s</p>

%s

</main>
<script src="assets/js/manifest.js"></script>
<script src="assets/js/site.js"></script>
</body>
</html>
''' % (len(terms), jump, '\n'.join(body))
open(os.path.join(ROOT, 'glossary.html'), 'w', encoding='utf-8').write(gpage)
print('glossary.html: %d terms' % len(terms))
