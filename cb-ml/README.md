# AI & Machine Learning (`cb-ml/`)

One course for software developers, in eight parts and one reading order. It is plain HTML, CSS and JavaScript with no build step.
Open `index.html`, or serve the repo root (`python3 -m http.server`) and open `/cb-ml/`.

This folder merged four former tracks: `cb-ml` (AI/ML & GenAI), `cb-ml-transformers` (The Missing Middle),
`cb-nlp` (Applied NLP) and `cb-ml-math` (Math & Statistics). Old addresses forward to the new pages on the deployed site
(`../tools/site/ml-redirects.json`).

## Reading order

| Part | Modules | Folder prefix | What it is |
|---|---|---|---|
| 1 · Foundations | S1 | `s1-` | Course guide, what ML is, when to use it, classical models, overfitting |
| 2 · Classical ML on Tables | C1, C2 | `c1-`, `c2-` | Regression, features, boosted trees, validation, metrics, explainability; clustering, forecasting, recommenders, survival |
| 3 · Deep Learning & LLMs: The Working Knowledge | U1, U2, U3 | `u1-` to `u3-` | "Use it": the short tour of neural networks and LLMs, building with prompts, RAG and agents, fine-tuning and inference decisions |
| 4 · The Missing Middle: How Transformers Work | M0 to M12 | `m00-` to `m12-` | "Open it": vectors to transformers, then all-MiniLM, GLiNER, LLMs, RAG and agents from the inside |
| 5 · Text Tasks in Practice | N0 to N9 | `n00-` to `n09-` | "Apply it": classification, extraction, text-to-text, search, fine-tuning, evaluation |
| 6 · Production | P1, P2, P3 | `p1-` to `p3-` | "Run it": MLOps, data, serving, experiments; serving text models; eight end-to-end systems |
| 7 · Deep Learning Beyond Text | X1 | `x1-` | Vision, generative models, graphs, reinforcement learning, multimodal |
| 8 · Reference | RM, RI | `rm-`, `ri-` | Math and statistics toolbox; interview practice |

The first page, `s1-foundations/course-guide.html`, lists for every module what you learn and which real problem it solves.

Module codes avoid letters that mean something else in ML (F1, L1, L2, T5, R2 are a score, two penalties, a model and a metric).

## The Missing Middle keeps its shape

Part 4 is the former `cb-ml-transformers` track, unchanged in order and numbering (M0 to M12).
It connects the transparent classical tools (Parts 1 and 2) with the models you call as black boxes (Part 3).
Its rules are in `AUTHORING.md`. Parts 3, 5 and 6 point into it instead of repeating it.

## Files

| Path | What it is |
|---|---|
| `assets/js/manifest.js` | The structure: parts, modules (code, folder, title, description) and pages. The single source of truth. |
| `assets/js/site.js` | Builds the contents drawer, breadcrumb, previous/next links, reading progress and the outline on `index.html` from the manifest. |
| `assets/css/chrome.css` | Styles for what `site.js` builds, shared by every page. |
| `assets/css/site.css` + `assets/js/stepplayer.js` | Lesson stylesheet and animation player of Parts 4, 5, most of 6 and 8. |
| `assets/styles.css` + `assets/js/page.js` | Lesson stylesheet and helpers (copy buttons, syntax highlighting) of Parts 1, 2, 3, 7 and module P1. |
| `assets/viz/` | Infographics and interactive charts, see `../tools/ml/VISUALS.md`. |
| `glossary.html` | One glossary for the whole course. Edit it by hand; keep the `id` of every `<dt>`, lessons link to them. |
| `interview-index.html` | Generated. Every interview question, in reading order. |

## Tools (run from the repo root)

    python3 tools/ml/build_interview_index.py     # after adding or changing interview questions
    python3 tools/ml/build_depth_boxes.py         # after changing TOPICS in that file ("same topic at three depths" boxes)
    python3 tools/ml/check_pages.py --base main cb-ml/<folder>/<page>.html    # nothing lost compared with main
    node tools/ml/render_check.cjs [pages]        # opens pages in a browser: script errors, missing files, sideways scroll
    python3 tools/ml/run_snippets.py [pages]      # Python blocks must parse

## Adding a page

1. Create `cb-ml/<module-folder>/<slug>.html` from a neighbor page (see `AUTHORING.md` for the two skeletons).
2. Add `{ slug, title }` to the module in `assets/js/manifest.js`. Its code is the module code plus its position.
3. Run the two build scripts and the checks above.

Reading progress is stored in the browser under `cb-ml-read`. Progress from the former tracks is carried over once.
