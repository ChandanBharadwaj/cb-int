"""Reads the course structure from cb-ml/assets/js/manifest.js (the single source of truth).

Used by build_interview_index.py and build_depth_boxes.py.
"""
import json
import os
import subprocess

REPO = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
COURSE = os.path.join(REPO, 'cb-ml')


def load():
    """Returns (manifest, pages). pages is the flat reading order; each page is a dict with
    id ('m05-transformer/self-attention-qkv'), code ('M5.3'), title, path, href (from the course root),
    and its part and mod dicts."""
    js = ("global.window={};require(%s);process.stdout.write(JSON.stringify(window.SITE_MANIFEST))"
          % json.dumps(os.path.join(COURSE, 'assets/js/manifest.js')))
    manifest = json.loads(subprocess.check_output(['node', '-e', js], text=True))
    pages = []
    for pi, part in enumerate(manifest['parts'], 1):
        part['num'] = pi
        for mod in part['modules']:
            for i, p in enumerate(mod['pages'], 1):
                pid = '%s/%s' % (mod['slug'], p['slug'])
                pages.append(dict(id=pid, code='%s.%d' % (mod['code'], i), title=p['title'], href=pid + '.html',
                                  path=os.path.join(COURSE, pid + '.html'), part=part, mod=mod))
    return manifest, pages
