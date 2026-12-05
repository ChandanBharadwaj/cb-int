# Applied NLP

A text-only Natural Language Processing (NLP) track: how teams build, evaluate and run text systems in production.
It has no image, audio or video content.

**Site path:** `/cb-int/cb-nlp/`

## What's inside

- 13 modules, 58 pages, basics to advanced
- Every lesson opens with a flow diagram that names each stage and the library that runs it. The lesson then walks through the stages with code.
- Every lesson has a "libraries on this page" table, production notes, pitfalls and interview questions
- Lessons link to other tracks for theory those tracks already teach, instead of repeating it
- A dedicated interview module (M12), a [Glossary](glossary.html) and an [Interview Index](interview-index.html)

## The curriculum

- **M0 Orientation**: the four task shapes; the approach ladder and library map
- **M1 Text foundations**: cleaning, tokenization in practice, keyword features (TF-IDF, BM25), classical models
- **M2 Build an encoder from scratch**: data pipeline, the encoder in PyTorch, masked language model (MLM) pretraining, heads and fine-tuning
- **M3 Model families**: encoder-only, encoder-decoder, decoder-only, embedding models, and which to use for what
- **M4 Text → classification**: framing and labels, baseline, embeddings + head, fine-tuned encoder, zero-shot, thresholds and calibration
- **M5 Text → structure**: Named Entity Recognition (NER) and GLiNER, structured extraction with Large Language Models (LLMs), personal data (PII) detection, relations and topics
- **M6 Text → text**: summarization, translation, rewriting, question answering, text-to-SQL
- **M7 Text → vector and score**: similarity and deduplication, hybrid search and re-ranking, clustering and matching
- **M8 Fine-tuning in practice**: Trainer recipe, Low-Rank Adaptation (LoRA/QLoRA), distillation, debugging
- **M9 Evaluation**: evaluation design, metrics for classification, extraction and generation, LLM-as-a-judge, significance and online tests
- **M10 Production engineering**: serving encoders and LLMs, versioning and Continuous Integration (CI), monitoring, Java/Spring integration
- **M11 End-to-end pipelines**: seven complete production systems
- **M12 Interview**: questions with full answers and system-design scenarios

## Tech

Static HTML, CSS and plain JavaScript, with no build step. The scaffold is the same as `cb-ml-transformers/`.

- `assets/js/manifest.js`: single source of truth for modules and pages
- `assets/js/site.js`: header, table-of-contents drawer, prev/next links and progress, built from the manifest
- `assets/js/stepplayer.js`: SVG step-animation engine (optional per page)
- `assets/css/site.css`: base stylesheet plus `.flow` pipeline diagrams, `.libs` tables and `.xref` callouts
- `AUTHORING.md`: page template and conventions
- `tools/build_indexes.py`: regenerates `interview-index.html` from the lesson pages and `glossary.html` from the term lists in `tools/glossary/*.txt`

Code on the pages is written for reading. A script checks its syntax, but nothing runs it.

## Local preview

```bash
python3 -m http.server 8000
# open http://localhost:8000/cb-nlp/
```

Links into other tracks use the deployed layout (`../atlas/…`, `../cb-sys-design/…`).
They resolve on the built site (`node tools/site/build.cjs _site`).
They break when you browse the repo folders directly.
