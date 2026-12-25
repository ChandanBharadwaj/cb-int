# cb-ml: AI and machine learning, step by step

A mobile-friendly learning site for machine learning, deep learning, language models and running them in production.
It is written for software developers who meet a topic for the first time.

The site is organized around one idea, the **escalation ladder**: use the cheapest tool that works.

1. Can plain **rules or code** solve it?
2. If not, can **classical ML** solve it? It is cheap, runs on a CPU and is easier to explain.
3. If not, does **deep learning** solve it?
4. Only then consider a **large language model (LLM)**.

At every step, ask what hardware it needs, what it costs and how fast it answers.

**Live site:** https://chandanbharadwaj.github.io/cb-int/cb-ml/

## What's inside

36 lessons in six parts, plus a glossary:

- **Part 1 · Foundations & Concepts**: what ML is, when to use it, classical ML overview, overfitting, neural networks, tokens and embeddings, transformers, generative AI
- **Part 2 · Classical ML in Depth**: regression, feature engineering, boosted trees, validation and tuning, unsupervised learning, explaining predictions, forecasting, recommenders, survival analysis
- **Part 3 · Deep Learning Beyond Text**: computer vision, autoencoders/VAEs/GANs, graph neural networks, reinforcement learning, multimodal models
- **Part 4 · Building with LLMs**: prompts, vector databases, RAG, agents, context engineering
- **Part 5 · Train · Tune · Optimize · Evaluate**: fine-tuning, inference optimization, metrics
- **Part 6 · Production & Problem-Solving**: MLOps, ML data, serving from Java and Spring, experiments, fairness and privacy, worked business cases

Related tracks: `cb-ml-math/` (math and statistics), `cb-ml-transformers/` (transformers in depth), `cb-nlp/` (text tasks in production).

## How it is built

Plain HTML, CSS and JavaScript, with no build step for the track. The only outside dependency is
[highlight.js](https://highlightjs.org/) for code coloring. The site stays readable without it.

- `assets/app.js`: `CBML_NAV` is the one place for page order, titles and card texts.
- `assets/viz/`: infographics and interactive charts, shared by all ML tracks. See `tools/ml/VISUALS.md`.
- Page files keep their old names (`p1-…` to `p4-…`), so links from outside still work. The part number shown on the page comes from `CBML_NAV`.

## Writing and checking pages

`tools/ml/STYLE.md` is the writing guide. It also lists the three checks: page structure, example code and rendering.

## Running locally

```bash
# from the repo root, so that links between tracks work
python3 -m http.server 8000
# then open http://localhost:8000/cb-ml/
```

The site is deployed with all other tracks by `.github/workflows/pages.yml` on every push to `main`.
