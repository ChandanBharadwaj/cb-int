# The Missing Middle

A visual, animated, mobile-first course for software engineers.
It fills the gap between two things you may already know:

- classical Natural Language Processing (NLP): bag-of-words, TF-IDF and word2vec
- the Large Language Model (LLM) application layer: Retrieval-Augmented Generation (RAG), chatbots, embeddings and agents

The "middle" is what connects them: neural networks, attention, transformers, training, fine-tuning, compute and evaluation.

**Live site:** https://chandanbharadwaj.github.io/cb-int/cb-ml-transformers/

## What's inside

- 13 modules and 66 pages: the full curriculum
- A step-through SVG animation for every concept (play, pause, step, scrub)
- The math intuition in plain words, with real numbers from real models
- "Connect the dots" callouts that link each idea to tools you have already used
- Build exercises and interview questions on every page
- A [Glossary](glossary.html) of every key term
- An [Interview Index](interview-index.html) that groups all 382 interview questions by theme

## The curriculum

- **M0 Orientation**: the map of what you know and what is missing
- **M1 Math**: vectors, dot products, matrices, gradients
- **M2 Embeddings**: one-hot, then word2vec, then negative sampling, then the limits
- **M3 Neural nets**: the neuron, softmax, the training loop, backpropagation, optimizers, metrics
- **M4 Sequences and attention**: language modeling, Recurrent Neural Networks (RNNs), seq2seq, the birth of attention
- **M5 The transformer**: tokenization, positional encoding, Q/K/V, multi-head attention, residuals, blocks, decoding
- **M6 Model families**: pretraining, BERT, GPT, T5, the model zoo
- **M7 Compute and scale**: tensors and GPUs, memory math, training at scale, scaling laws, inference economics
- **M8 Fine-tuning**: transfer learning, the recipe, Supervised Fine-Tuning (SFT), RLHF and DPO, LoRA and QLoRA, fine-tuning vs RAG vs prompting
- **M9 Sentence embeddings**: how all-MiniLM is made (pooling, SBERT, contrastive training with MNR loss, distillation, evaluation)
- **M10 NER internals**: Named Entity Recognition (NER) as token classification, then GLiNER as similarity search
- **M11 The LLM era**: sampling, the Key-Value (KV) cache, quantization, benchmarks, reasoning, safety and prompt injection
- **M12 Your stack**: RAG internals, re-ranking, RAG evaluation, tool calling and agents, and a closing recap

## Tech

Pure static HTML, CSS and vanilla JavaScript. There is no build step and there are no dependencies.

- `assets/js/manifest.js` is the single source of truth for site structure (modules and their pages).
- `assets/js/site.js` reads the manifest and adds the header, table-of-contents drawer, prev/next links and progress.
- `assets/js/stepplayer.js` is the engine that plays the declarative SVG step animations.
- `assets/css/site.css` is the one mobile-first, light-theme stylesheet.

The site is deployed with all other tracks by `.github/workflows/pages.yml` in the repo root on every push to `main`.
The writing guide and page checks for all ML tracks are in `tools/ml/`.

## Local preview

```bash
# from the repo root, so that links between tracks work
python3 -m http.server 8000
# open http://localhost:8000/cb-ml-transformers/
```

You can also open the files directly via `file://`. The scripts are plain scripts, not ES modules, so they load without a server.

