#!/usr/bin/env python3
"""Checks the Python examples in the ML lesson pages.

    python3 tools/ml/run_snippets.py [page.html ...]      (no arguments: every ML track)

1. Every Python <pre> block must parse. (Blocks with data-lang="..." other than python are skipped.)
2. Blocks marked  <pre data-run>  are executed, in page order, sharing one namespace per page.
3. Expected output is written in the block as comment lines starting with  #>  (right after the print).
   All printed lines must match those lines. Numbers may differ by 2%, or by 0.02 for small values.
   Use  #~  for a line that may differ freely (timings, versions).
Needs: numpy pandas scipy scikit-learn, and for some pages xgboost, lightgbm, statsmodels, torch.
A page whose import is missing is reported as SKIP; pass --strict to fail instead."""
import ast, contextlib, glob, html, io, os, re, subprocess, sys

REPO = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
TRACKS = ['cb-ml', 'cb-ml-math', 'cb-ml-transformers', 'cb-nlp']
NUM = re.compile(r'-?\d+(?:,\d{3})*(?:\.\d+)?(?:e[-+]?\d+)?')


def blocks(path):
    text = open(path, encoding='utf-8').read()
    for m in re.finditer(r'<pre\b([^>]*)>(.*?)</pre>', text, re.S):
        lang = re.search(r'data-lang="([^"]+)"', m[1]) or re.search(r'class="language-([\w-]+)"', m[2])
        if lang and lang[1] not in ('python', 'py'):
            continue
        code = html.unescape(re.sub(r'</?[a-zA-Z][^<>]*>', '', m[2]))
        yield text.count('\n', 0, m.start()) + 1, bool(re.search(r'\bdata-run\b', m[1])), code


def same(want, got):
    if want.startswith('#~'):
        return True
    want = want[2:]
    wn, gn = NUM.findall(want), NUM.findall(got)
    if re.sub(r'\s+', '', NUM.sub('N', want)) != re.sub(r'\s+', '', NUM.sub('N', got)) or len(wn) != len(gn):
        return False
    for a, b in zip(wn, gn):
        a, b = float(a.replace(',', '')), float(b.replace(',', ''))
        if abs(a - b) > max(0.02 if abs(a) < 1.5 and a != int(a) else 0, 0.02 * abs(a)):
            return False
    return True


def run_page(path):
    """Child process: run one page's marked blocks."""
    os.environ.setdefault('MPLBACKEND', 'Agg')
    space, bad = {'__name__': '__main__'}, []
    for line, run, code in blocks(path):
        if not run:
            continue
        out = io.StringIO()
        try:
            with contextlib.redirect_stdout(out):
                exec(compile(code, '%s:%d' % (path, line), 'exec'), space)
        except ModuleNotFoundError as e:
            print('SKIP needs ' + e.name); sys.exit(3)
        except Exception as e:
            bad.append('line %d: %s: %s' % (line, type(e).__name__, str(e)[:300])); break
        want = [l.strip() for l in code.split('\n') if l.strip().startswith(('#>', '#~'))]
        got = [l for l in out.getvalue().split('\n') if l.strip()]
        if want or got:
            for i in range(max(len(want), len(got))):
                w, g = (want[i] if i < len(want) else '#> (nothing)'), (got[i] if i < len(got) else '(nothing)')
                if not same(w, g):
                    bad.append('line %d: page shows %r, code printed %r' % (line, w[2:].strip(), g)); break
    print('\n'.join(bad)); sys.exit(1 if bad else 0)


def main():
    args = sys.argv[1:]
    if args[:1] == ['--child']:
        return run_page(args[1])
    strict = '--strict' in args
    pages = [a for a in args if a != '--strict'] or [p for t in TRACKS for p in sorted(glob.glob(os.path.join(REPO, t, '**', '*.html'), recursive=True))]
    fail = parsed = 0
    todo = []
    for p in pages:
        any_run = False
        for line, run, code in blocks(p):
            any_run |= run; parsed += 1
            try:
                ast.parse(code)
            except SyntaxError as e:
                fail += 1; print('FAIL %s:%d does not parse: %s (block line %s)' % (os.path.relpath(p, REPO), line, e.msg, e.lineno))
        if any_run:
            todo.append(p)
    from concurrent.futures import ThreadPoolExecutor
    env = dict(os.environ, OMP_NUM_THREADS='2', PYTHONWARNINGS='ignore', PYTHONHASHSEED='0')
    def go(p):
        try:
            return subprocess.run([sys.executable, os.path.abspath(__file__), '--child', p], capture_output=True, text=True, timeout=300, env=env)
        except subprocess.TimeoutExpired:
            return None
    ran = skipped = 0
    with ThreadPoolExecutor(4) as ex:
        for p, r in zip(todo, ex.map(go, todo)):
            name = os.path.relpath(p, REPO)
            if r is None:
                fail += 1; print('FAIL %s: took more than 300 s' % name)
            elif r.returncode == 3 and not strict:
                skipped += 1; print('SKIP %s: %s' % (name, r.stdout.strip()))
            elif r.returncode:
                fail += 1; print('FAIL %s\n    %s' % (name, (r.stdout.strip() or r.stderr.strip()[-600:]).replace('\n', '\n    ')))
            else:
                ran += 1
    print('%d Python blocks parsed; %d pages ran, %d skipped, %d problems' % (parsed, ran, skipped, fail))
    sys.exit(1 if fail else 0)


main()
