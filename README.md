# CB Field Guide (cb-int): every track in one repo

One repo and one GitHub Pages site for every track. Visual, interactive guides for learning a topic properly, using it at work, and preparing for interviews. Each track keeps its own folder and content; the site build gives every page the same header, palette and theme. The tracks used to be separate repos.

**Live site:** https://chandanbharadwaj.github.io/cb-int/

| Track | Folder in this repo | URL | Formerly |
|---|---|---|---|
| Landing page | `home/` | `/cb-int/` | (new) |
| Interview Atlas: SQL & Postgres (incl. NoSQL & scaling internals), Java & JVM, Spring & Spring Boot, Kafka & event streaming, Kubernetes, Python (incl. AI agents in practice), Node.js, Azure, Spark & PySpark, TypeScript, Vue.js, Modern frontend, Databricks, AI agents in depth, Domain knowledge (banking, sanctions & compliance, reinsurance, asset management, shipping & logistics, telecom, retail) | `docs/` (one folder per track) | `/cb-int/atlas/<track>/` (old `/cb-int/sql-atlas/…` links redirect) | cb-int |
| AI & Machine Learning: one course in eight parts (foundations, classical ML, the Missing Middle on how transformers work, text tasks in practice, LLM applications, production, deep learning beyond text, math toolbox and interview practice) | `cb-ml/` | `/cb-int/cb-ml/` | cb-ml, cb-ml-transformers, cb-ml-math and cb-nlp, merged. Old addresses forward to the new pages (`tools/site/ml-redirects.json`). |
| Design Atlas: System Design (64 systems) and Software Architecture (69 topics) | `cb-sys-design/` (site in `cb-sys-design/docs/`) | `/cb-int/cb-sys-design/system-design/` and `/cb-int/cb-sys-design/architecture/` | cb-sys-design (`main` plus the unmerged Architecture and HLD-pages branches, merged here) |
| DSA Interview Runbook: interview patterns and advanced topics (pages 00 to 27, 42 to 45) and production algorithms (pages 28 to 41, 46 to 54), with interactive visuals, progress tracking and runnable Java | `dsa-interview/` | `/cb-int/dsa-interview/` | dsa-interview (`main`) |
| LLD Runbook: low-level design from first principles (OOP, principles, patterns, state, concurrency, testing) and classic interview problems, with interactive class diagrams, state machines and runnable Java and Python | `lld-interview/` | `/cb-int/lld-interview/` | (new) |

Each track folder has its own README with its details.

## Study plan
`home/study-plan.html` is one ordered path through the site, with what to leave for later and what to skip. It is generated: edit the lists in `tools/site/gen_study_plan.py` and run it.

## Global navigation and search
Every page of the deployed site has a small floating pill in the bottom-right corner:
- **⌂ All tracks** goes back to the landing page.
- **⌕ Search** (or Ctrl/⌘ K) searches every page of every track.

On System Design pages, Ctrl/⌘ K and `/` still open that site's own systems search, so use the button there.

The widget renders inside a Shadow DOM, so it can't change any track's CSS. It is added at **deploy time**: the files in this repo are never edited.

## Install as an app (offline)
The deployed site is a PWA. On Android Chrome use **⋮ → Install app**; on iPhone Safari use **Share → Add to Home Screen**.
On the first visit, `sw.js` (a service worker) downloads every file of every track (about 80 MB) so the whole site works with no network. A `↓ %` badge in the pill shows progress, and a message appears when it's done.
After each deploy, only the files that changed are downloaded again.
**⟳ Refresh** in the pill is a hard refresh: it deletes the saved copy and downloads the latest site. It does nothing while you're offline, so you never lose the saved copy.
`tools/site/build.cjs` writes the file list into `sw.js` and adds the manifest tags to each page. The source is `home/sw.js`, `home/manifest.webmanifest` and `home/site/icons/`.

## GitHub Pages
`.github/workflows/pages.yml` runs `tools/site/build.cjs` on every push to `main`. The script:
1. copies each track folder into `_site/` unchanged;
2. opens every page in headless Chromium and writes `_site/site/search-index.json` (SQL Atlas and System Design build their text with JavaScript, so raw HTML isn't enough);
3. adds one `<script src=".../site/nav.js">` tag to each page in `_site/`.

One-time setup: **Settings → Pages → Source → GitHub Actions**.


## Run locally
```bash
node tools/site/build.cjs _site        # needs Playwright: npm i --prefix tools/site playwright
cd _site && python3 -m http.server 8000
```
The widget and search live in `home/site/nav.js`, and the landing page is `home/index.html`.
You can also serve a single track straight from its own folder. For the SQL Atlas, `cd docs && python3 -m http.server 8000` works as before.

Interview Atlas: `tools/AUTHORING.md` is the page schema, and `python3 tools/gen_shells.py` regenerates the HTML shells and track pages.
