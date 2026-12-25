/* ============================================================
   SITE MANIFEST: the single source of truth for the structure of
   the AI & Machine Learning course.
   site.js reads it to build the contents drawer, the breadcrumb,
   the previous/next links, reading progress and the outline on
   index.html. tools/ml/build_indexes.py reads it for the
   interview index. Adding a page here adds it everywhere.

   parts[]   : in reading order. key = anchor on index.html (#part-<key>).
   modules[] : code (S1, M5, N4 ...) is how lessons refer to each other:
               "M5.3" is page 3 of module M5. slug is the folder name.
   pages[]   : slug is the file name without .html, inside that folder.
   Lesson text refers to these codes. Add a page at the end of its module; never reorder M0-M12.
   ============================================================ */
window.SITE_MANIFEST = {
  title: "AI & Machine Learning",
  subtitle: "From your first model to language models in production",
  parts: [
    {
      key: "foundations", title: "Foundations", short: "Foundations",
      desc: "What machine learning is, when it is the right tool, and how to tell a model that learned from one that memorized.",
      modules: [
        {
          code: "S1", slug: "s1-foundations", title: "Start Here: What Machine Learning Is",
          desc: "The course guide, then four pages that everything else builds on: what a model is, when you need one, the classical models, and overfitting.",
          pages: [
            { slug: "course-guide", title: "Course Guide: What You Learn and Which Problems It Solves" },
            { slug: "what-is-ml", title: "What is Machine Learning?" },
            { slug: "when-to-use-ml", title: "When to Use ML: Start With the Cheapest Tool" },
            { slug: "classical-ml", title: "Classical Machine Learning" },
            { slug: "overfitting-and-generalization", title: "Overfitting & Generalization" }
          ]
        }
      ]
    },
    {
      key: "classical", title: "Classical ML on Tables", short: "Classical ML",
      desc: "Most business data sits in database tables. These models are still the best choice for it, and they run on a CPU.",
      modules: [
        {
          code: "C1", slug: "c1-core-toolkit", title: "The Core Toolkit",
          desc: "Predict a number, build good input columns, train boosted trees, compare models honestly, pick a threshold and explain a prediction.",
          pages: [
            { slug: "regression", title: "Regression: Predicting a Number" },
            { slug: "feature-engineering", title: "Feature Engineering" },
            { slug: "boosted-trees", title: "Boosted Trees: XGBoost, LightGBM & CatBoost" },
            { slug: "validation-and-tuning", title: "Validation & Hyperparameter Tuning" },
            { slug: "metrics-and-evaluation", title: "Metrics & Evaluation" },
            { slug: "explaining-predictions", title: "Explaining Model Predictions" }
          ]
        },
        {
          code: "C2", slug: "c2-more-problem-types", title: "More Problem Types",
          desc: "Problems that are not \"one label per row\": grouping without labels, forecasting, recommending, and predicting when something will happen.",
          pages: [
            { slug: "unsupervised-learning", title: "Unsupervised Learning: Finding Structure Without Labels" },
            { slug: "time-series-forecasting", title: "Time Series & Forecasting" },
            { slug: "recommenders-and-ranking", title: "Recommenders & Ranking" },
            { slug: "survival-analysis", title: "Survival Analysis: Predicting When" }
          ]
        }
      ]
    },
    {
      key: "middle", title: "The Missing Middle: How Transformers Work", short: "Missing Middle",
      desc: "Opens the black boxes. Neural networks, attention and transformers from the ground up, then the models you deploy: all-MiniLM, GLiNER and LLMs, and the RAG and agent stack built on them.",
      modules: [
        {
          code: "M0", slug: "m00-orientation", title: "Orientation: The Map of the Middle",
          desc: "A search-and-answer system drawn as a pipeline, showing which lesson explains which part.",
          pages: [
            { slug: "the-map", title: "The Map of the Missing Middle" }
          ]
        },
        {
          code: "M1", slug: "m01-math", title: "The Math Behind Embeddings & Training",
          desc: "Vectors, dot products, matrices and gradients. Everything else in the course is built from these four ideas. No heavy notation.",
          pages: [
            { slug: "vectors-are-meaning", title: "Vectors: How Numbers Store Meaning" },
            { slug: "dot-product-similarity", title: "Dot Product: Measuring Similarity" },
            { slug: "matrices-transform", title: "Matrices: Transforming Vectors" },
            { slug: "slopes-and-gradients", title: "Slopes, Gradients & Learning" }
          ]
        },
        {
          code: "M2", slug: "m02-embeddings", title: "Word Embeddings: Words as Vectors",
          desc: "Why one-hot vectors fail, how word2vec learns its vectors, how negative sampling makes training fast, and where fixed (static) word vectors stop working.",
          pages: [
            { slug: "one-hot-and-why-it-fails", title: "One-Hot Vectors & Why They Fall Short" },
            { slug: "word2vec-skip-gram", title: "word2vec: Skip-Gram Internals" },
            { slug: "negative-sampling", title: "Negative Sampling" },
            { slug: "embedding-properties-and-limits", title: "Properties & Limits of Embeddings" }
          ]
        },
        {
          code: "M3", slug: "m03-neural-nets", title: "Neural Network Fundamentals",
          desc: "Neurons, softmax, cross-entropy loss, the training loop, backpropagation, optimizers and model metrics. The module ends with you building one classifier in four ways.",
          pages: [
            { slug: "the-neuron", title: "The Neuron" },
            { slug: "softmax-and-cross-entropy", title: "Softmax & Cross-Entropy" },
            { slug: "gradient-descent-training-loop", title: "The Training Loop" },
            { slug: "backprop-intuition", title: "Backpropagation: Finding Which Weights to Change" },
            { slug: "optimizers-and-regularization", title: "Optimizers & Regularization" },
            { slug: "measuring-models", title: "Measuring Models: Precision, Recall, F1" },
            { slug: "build-a-tiny-classifier", title: "Build a Small Text Classifier" },
            { slug: "recap-neural-networks", title: "Recap: Neural Networks on One Page" }
          ]
        },
        {
          code: "M4", slug: "m04-sequences-attention", title: "Reading Sequences: From RNNs to Attention",
          desc: "Language modeling, why Recurrent Neural Networks (RNNs) fell short, the bottleneck in sequence-to-sequence (seq2seq) models, and how attention fixed it.",
          pages: [
            { slug: "language-modeling", title: "Language Modeling & Perplexity" },
            { slug: "rnns-and-lstms-briefly", title: "RNNs & LSTMs: Reading Text One Word at a Time" },
            { slug: "seq2seq-and-the-bottleneck", title: "Seq2Seq & the Bottleneck" },
            { slug: "attention-is-born", title: "Attention: How a Model Looks Back at the Input" }
          ]
        },
        {
          code: "M5", slug: "m05-transformer", title: "The Transformer, Piece by Piece",
          desc: "Tokenization, positional encoding, self-attention worked with real numbers, multi-head attention, residual connections, and encoder vs decoder. This is the core of the course.",
          pages: [
            { slug: "tokenization-bpe-wordpiece", title: "Tokenization: BPE & WordPiece" },
            { slug: "embeddings-and-positional-encoding", title: "Embeddings & Positional Encoding" },
            { slug: "self-attention-qkv", title: "Self-Attention: Q, K, V" },
            { slug: "multi-head-attention", title: "Multi-Head Attention" },
            { slug: "residuals-layernorm-ffn", title: "Residuals, LayerNorm & FFN" },
            { slug: "the-encoder-block-and-stacking", title: "The Encoder Block & Stacking" },
            { slug: "decoder-masking-and-generation", title: "Decoder, Masking & Generation" },
            { slug: "encoder-vs-decoder-vs-both", title: "Encoder vs Decoder vs Both" },
            { slug: "recap-tokens-and-embeddings", title: "Recap: Tokens & Embeddings on One Page" },
            { slug: "recap-the-transformer", title: "Recap: The Transformer on One Page" }
          ]
        },
        {
          code: "M6", slug: "m06-model-families", title: "Model Families & Pretraining",
          desc: "What pretraining is, how BERT, GPT and T5 differ, and which family to choose for which task and budget.",
          pages: [
            { slug: "pretraining-the-big-idea", title: "Pretraining: Learning From Raw Text" },
            { slug: "bert-and-masked-lm", title: "BERT & Masked Language Modeling" },
            { slug: "gpt-and-causal-lm", title: "GPT & Causal Language Modeling" },
            { slug: "t5-and-seq2seq-revived", title: "T5: Every Task as Text In, Text Out" },
            { slug: "the-model-zoo-map", title: "Which Model Family Is Which" },
            { slug: "encoder-only-models", title: "Encoder-Only: BERT to ModernBERT" },
            { slug: "encoder-decoder-models", title: "Encoder-Decoder: T5, BART, NLLB" },
            { slug: "decoder-only-llms-and-slms", title: "Decoder-Only: LLMs & SLMs" }
          ]
        },
        {
          code: "M6L", slug: "m06l-encoder-lab", title: "Lab: Build an Encoder From Scratch",
          desc: "M5 and M6 as code you can run: a data pipeline, the encoder in PyTorch, the masked-language-model training loop, and task heads.",
          pages: [
            { slug: "data-and-tokenizer-pipeline", title: "Data & Tokenizer Pipeline" },
            { slug: "the-encoder-in-pytorch", title: "The Encoder in PyTorch" },
            { slug: "mlm-pretraining-loop", title: "The MLM Pretraining Loop" },
            { slug: "heads-finetuning-and-modern-encoders", title: "Task Heads, Fine-Tuning & Modern Encoders" }
          ]
        },
        {
          code: "M7", slug: "m07-compute-and-scale", title: "Compute, Hardware & Scale",
          desc: "GPUs, memory math, training at scale, scaling laws, and what drives the cost of running a model (inference).",
          pages: [
            { slug: "tensors-gpus-and-batching", title: "Tensors, GPUs & Batching" },
            { slug: "model-memory-math", title: "Model Memory Math" },
            { slug: "training-at-scale", title: "Training at Scale" },
            { slug: "scaling-laws-and-chinchilla", title: "Scaling Laws: Model Size vs Training Data" },
            { slug: "inference-economics", title: "Inference Costs: Speed, Memory & Price" }
          ]
        },
        {
          code: "M8", slug: "m08-fine-tuning", title: "Fine-tuning & Adaptation in Depth",
          desc: "Transfer learning, the fine-tuning recipe, Supervised Fine-Tuning (SFT), RLHF and DPO, LoRA and QLoRA, and when to choose fine-tuning, RAG or prompting.",
          pages: [
            { slug: "transfer-learning-and-heads", title: "Transfer Learning & Heads" },
            { slug: "the-finetune-recipe", title: "The Fine-tune Recipe" },
            { slug: "instruction-tuning-sft", title: "Instruction Tuning (SFT)" },
            { slug: "rlhf-and-dpo", title: "RLHF & DPO" },
            { slug: "lora-and-peft", title: "LoRA, QLoRA & PEFT" },
            { slug: "finetune-vs-rag-vs-prompt", title: "Fine-tune vs RAG vs Prompt" }
          ]
        },
        {
          code: "M9", slug: "m09-sentence-embeddings", title: "Sentence Embeddings: How all-MiniLM Is Made",
          desc: "Pooling, siamese networks, contrastive training and distillation. Each property of the embedding model you use comes from one of these steps. The module ends with you fine-tuning it on your own data.",
          pages: [
            { slug: "from-tokens-to-a-sentence-vector", title: "From Tokens to a Sentence Vector" },
            { slug: "siamese-networks-sbert", title: "Siamese Networks & SBERT" },
            { slug: "contrastive-training-mnr", title: "Contrastive Training & MNR Loss" },
            { slug: "distillation-the-minilm-part", title: "Distillation: A Small Model Learns From a Large One" },
            { slug: "evaluating-and-tuning-embeddings", title: "Evaluating & Tuning Embeddings" },
            { slug: "embeddings-in-production", title: "Embeddings in Production" },
            { slug: "embedding-models-and-choosing-a-family", title: "Embedding Models & Choosing a Family" }
          ]
        },
        {
          code: "M10", slug: "m10-ner", title: "Named Entity Recognition (NER) & GLiNER",
          desc: "Classic Named Entity Recognition (NER) first. Then GLiNER's idea: find entities by similarity search, the same step your RAG retriever uses. Then practice: fine-tuning GLiNER on your domain, and when to send extraction to a Large Language Model (LLM) instead.",
          pages: [
            { slug: "ner-as-token-classification", title: "NER as Token Classification" },
            { slug: "gliner-architecture", title: "How GLiNER Finds Entities by Similarity" },
            { slug: "fine-tuning-ner-in-practice", title: "Fine-tuning NER & GLiNER in Practice" },
            { slug: "gliner-vs-llm-extraction", title: "Extracting Entities: GLiNER or an LLM?" }
          ]
        },
        {
          code: "M11", slug: "m11-llm-era", title: "Large Language Models in Use",
          desc: "Temperature and top-p, context windows and the Key-Value (KV) cache, quantization, benchmarks, reasoning models, safety and prompt injection.",
          pages: [
            { slug: "sampling-temperature-top-p", title: "Sampling: Temperature & Top-p" },
            { slug: "context-windows-and-kv-cache", title: "Context Windows & the KV Cache" },
            { slug: "quantization-and-inference-stack", title: "Quantization & the Inference Stack" },
            { slug: "llm-benchmarks-and-evaluation", title: "LLM Benchmarks & Evaluation" },
            { slug: "reasoning-and-test-time-compute", title: "Reasoning & Test-Time Compute" },
            { slug: "safety-and-guardrails", title: "LLM Safety, Prompt Injection & Guardrails" },
            { slug: "mixture-of-experts", title: "Mixture of Experts & the Modern Decoder" },
            { slug: "recap-llms-and-slms", title: "Recap: LLMs & SLMs on One Page" }
          ]
        },
        {
          code: "M12", slug: "m12-your-stack", title: "How RAG & Agents Work Inside",
          desc: "RAG internals, re-ranking, RAG evaluation, tool calling and agents, applied to your own projects. The capstone is an agent you write from scratch on top of a RAG system you write from scratch.",
          pages: [
            { slug: "rag-internals", title: "RAG Internals" },
            { slug: "reranking-and-retrieval-quality", title: "Hybrid Search, Re-ranking & Retrieval Quality" },
            { slug: "rag-evaluation", title: "RAG Evaluation" },
            { slug: "tool-calling-and-agents", title: "Tool Calling & Agents" },
            { slug: "debugging-by-root-cause", title: "Debugging by Root Cause: From Symptom to Lesson" },
            { slug: "what-you-know-now", title: "The Missing Middle: What You Know Now" }
          ]
        }
      ]
    },
    {
      key: "text", title: "Text Tasks in Practice", short: "Text Tasks",
      desc: "Every text task turns text into a label, a structure, new text, or a vector. One module per shape, each from the cheapest baseline to a fine-tuned model.",
      modules: [
        {
          code: "N0", slug: "n00-orientation", title: "Orientation: Text Tasks and Approaches",
          desc: "Every text task has one of four shapes. Approaches form a ladder, from rules to fine-tuned Large Language Models (LLMs).",
          pages: [
            { slug: "the-nlp-task-map", title: "The NLP Task Map" },
            { slug: "approach-ladder-and-library-map", title: "Choosing an Approach & Its Libraries" }
          ]
        },
        {
          code: "N1", slug: "n01-text-foundations", title: "Text Foundations",
          desc: "What happens to text before any model sees it. Also the classical methods that are still the right first baseline.",
          pages: [
            { slug: "cleaning-and-normalisation", title: "Cleaning & Normalization" },
            { slug: "tokenization-in-practice", title: "Tokenization in Practice" },
            { slug: "classical-features-tfidf-bm25", title: "Classical Features: BoW, TF-IDF, BM25" },
            { slug: "classical-models", title: "Classical Models: LogReg, NB, SVM, fastText" }
          ]
        },
        {
          code: "N2", slug: "n02-classification", title: "Text → Classification",
          desc: "From a TF-IDF baseline to fine-tuned encoders and zero-shot LLMs. Also the thresholds and calibration a classifier needs before it ships.",
          pages: [
            { slug: "framing-and-labelling", title: "Framing the Task & Getting Labels" },
            { slug: "tfidf-linear-baseline", title: "The TF-IDF + Linear Baseline" },
            { slug: "embeddings-plus-head-and-setfit", title: "Classifying With Embeddings, and SetFit" },
            { slug: "fine-tuned-encoder-classifier", title: "Fine-Tuned Encoder Classifier" },
            { slug: "zero-shot-nli-and-llm", title: "Zero-Shot: NLI & LLM Classifiers" },
            { slug: "imbalance-thresholds-calibration", title: "Class Imbalance, Thresholds & Calibration" }
          ]
        },
        {
          code: "N3", slug: "n03-extraction", title: "Text → Structure",
          desc: "Pulling entities, fields, relations and topics out of free text. Tools are encoders, GLiNER and LLMs restricted to a schema.",
          pages: [
            { slug: "ner-and-gliner-pipelines", title: "NER & GLiNER Pipelines" },
            { slug: "structured-extraction-with-llms", title: "Structured Extraction with LLMs" },
            { slug: "pii-detection-and-redaction", title: "PII Detection & Redaction" },
            { slug: "relations-linking-and-topics", title: "Relations, Entity Linking & Topics" }
          ]
        },
        {
          code: "N4", slug: "n04-text-to-text", title: "Text → Text",
          desc: "Summarization, translation, rewriting, question answering and text-to-SQL as production tasks.",
          pages: [
            { slug: "summarisation", title: "Summarization" },
            { slug: "translation", title: "Translation" },
            { slug: "rewriting-and-correction", title: "Rewriting, Correction & Style" },
            { slug: "question-answering", title: "Question Answering" },
            { slug: "text-to-sql-and-decoding-control", title: "Text-to-SQL & Decoding Control" }
          ]
        },
        {
          code: "N5", slug: "n05-similarity-search", title: "Text → Vector & Score",
          desc: "Similarity, deduplication, hybrid search with re-ranking, clustering and record matching.",
          pages: [
            { slug: "semantic-similarity-and-dedup", title: "Semantic Similarity & Dedup" },
            { slug: "clustering-and-text-matching", title: "Clustering & Text Matching" }
          ]
        },
        {
          code: "N6", slug: "n06-fine-tuning", title: "Fine-Tuning in Practice",
          desc: "The working recipes: full fine-tuning, Low-Rank Adaptation (LoRA) on an LLM, distilling an LLM into a small model, and debugging a training run.",
          pages: [
            { slug: "full-finetune-with-trainer", title: "Full Fine-Tuning With Hugging Face Trainer" },
            { slug: "lora-for-llms-on-text-tasks", title: "LoRA & QLoRA for Text Tasks" },
            { slug: "distilling-llm-to-small-model", title: "Distilling an LLM into a Small Model" },
            { slug: "debugging-and-domain-adaptation", title: "Debugging Training & Domain Adaptation" }
          ]
        },
        {
          code: "N7", slug: "n07-evaluation", title: "Evaluation",
          desc: "Every major way to measure a text system: evaluation design, metrics for classification, extraction and generation, LLM-as-a-judge, significance and online tests.",
          pages: [
            { slug: "eval-design-and-gold-sets", title: "Designing an Evaluation & Gold Sets" },
            { slug: "classification-metrics", title: "Classification Metrics" },
            { slug: "extraction-metrics", title: "Sequence-Labeling & Extraction Metrics" },
            { slug: "generation-metrics", title: "Generation Metrics" },
            { slug: "llm-judges-faithfulness-human-eval", title: "LLM Judges, Faithfulness & Human Eval" },
            { slug: "significance-online-and-tooling", title: "Significance, Online Tests & Tooling" }
          ]
        }
      ]
    },
    {
      key: "apps", title: "LLM Applications", short: "LLM Apps",
      desc: "The application end: products assembled from the parts that Part 3 opened. Design decisions first, with links back to the mechanism.",
      modules: [
        {
          code: "A1", slug: "a1-llm-applications", title: "Building LLM Applications",
          desc: "How LLM products are built from parts you now understand: prompts, vector databases, agents and the context you give them.",
          pages: [
            { slug: "prompt-engineering", title: "Prompt Engineering" },
            { slug: "vector-databases", title: "Vector DBs & Embeddings" },
            { slug: "agents", title: "Agents & Tool Use" },
            { slug: "context-engineering", title: "Context Engineering for Agents" }
          ]
        }
      ]
    },
    {
      key: "production", title: "Production", short: "Production",
      desc: "Running models for real users: data, serving, cost, monitoring, experiments and fairness. It ends with complete systems.",
      modules: [
        {
          code: "P1", slug: "p1-ml-in-production", title: "Running ML in Production",
          desc: "Notice when live data changes, keep training data and live data the same, serve a model from Java, prove with an experiment that it helps, and treat people fairly.",
          pages: [
            { slug: "mlops", title: "MLOps & Production" },
            { slug: "ml-data", title: "ML Data in Production" },
            { slug: "serving-from-java", title: "Serving Models from Java & Spring" },
            { slug: "experiments", title: "Experiments: A/B Tests, Bandits & Uplift" },
            { slug: "fairness-and-privacy", title: "Fairness & Privacy" }
          ]
        },
        {
          code: "P2", slug: "p2-serving-text-models", title: "Serving and Operating Text Models",
          desc: "Serving with a latency target, cost control, versioning, and monitoring for text models.",
          pages: [
            { slug: "serving-encoders", title: "Serving Encoders" },
            { slug: "serving-llms-and-cost-control", title: "Serving LLMs & Cost Control" },
            { slug: "versioning-ci-and-registry", title: "Versioning, CI & Registry" },
            { slug: "monitoring-drift-and-feedback", title: "Monitoring, Drift & Feedback Loops" }
          ]
        },
        {
          code: "P3", slug: "p3-end-to-end-systems", title: "End-to-End Systems",
          desc: "Seven complete text systems, from requirements to cost and failure modes. The last page goes from a business problem to the right mix of rules, ML and LLMs.",
          pages: [
            { slug: "support-ticket-triage", title: "Support-Ticket Triage & Routing" },
            { slug: "content-moderation", title: "Content Moderation" },
            { slug: "document-extraction", title: "Document Extraction" },
            { slug: "semantic-search", title: "Semantic Product & Knowledge Search" },
            { slug: "transcript-summarisation-service", title: "Transcript Summarization Service" },
            { slug: "batch-sentiment-analytics", title: "Batch Sentiment & Voice of Customer" },
            { slug: "intent-router-with-llm-fallback", title: "Intent Router with LLM Fallback" },
            { slug: "business-problem-to-ml-solution", title: "From Business Problem to ML Solution" }
          ]
        }
      ]
    },
    {
      key: "beyond-text", title: "Deep Learning Beyond Text", short: "Beyond Text",
      desc: "Neural networks for images, for creating new data, for networks of connected things, and for learning by trial and reward.",
      modules: [
        {
          code: "X1", slug: "x1-beyond-text", title: "Images, Generation, Graphs and Rewards",
          desc: "Computer vision, autoencoders and image generators, graph neural networks, reinforcement learning, and models that combine text, images and audio.",
          pages: [
            { slug: "computer-vision", title: "Computer Vision" },
            { slug: "generative-models", title: "Autoencoders, VAEs & GANs" },
            { slug: "graph-neural-networks", title: "Graph Neural Networks" },
            { slug: "reinforcement-learning", title: "Reinforcement Learning Basics" },
            { slug: "multimodal", title: "Multimodal Models: Text, Images & Audio" }
          ]
        }
      ]
    },
    {
      key: "reference", title: "Reference: Math Toolbox & Interview Practice", short: "Reference",
      desc: "Read on demand. Lessons link here when they use a piece of math. The interview pages collect questions across the whole course.",
      modules: [
        {
          code: "RM", slug: "rm-math", title: "Math & Statistics Toolbox",
          desc: "The math behind machine learning for developers: reading formulas, PCA, probability and Bayes, distributions, confidence intervals, p-values, maximum likelihood and entropy.",
          pages: [
            { slug: "reading-maths", title: "How to Read Math in ML" },
            { slug: "eigenvectors-and-pca", title: "Eigenvectors & the Math of PCA" },
            { slug: "probability-and-bayes", title: "Probability & Bayes' Rule" },
            { slug: "distributions", title: "Distributions: The Shapes of Random Data" },
            { slug: "mean-variance-correlation", title: "Mean, Variance & Correlation" },
            { slug: "sampling-and-confidence", title: "Samples, Confidence Intervals & the Bootstrap" },
            { slug: "hypothesis-tests", title: "Hypothesis Tests & p-Values" },
            { slug: "maximum-likelihood", title: "Maximum Likelihood: Where Loss Functions Come From" },
            { slug: "entropy-kl-information-gain", title: "Entropy, KL Divergence & Information Gain" },
            { slug: "maths-questions", title: "Math & Statistics Interview Questions" }
          ]
        },
        {
          code: "RI", slug: "ri-interview", title: "Interview Practice: Text Systems",
          desc: "Interview questions with full answers, grouped by area. The section ends with system-design scenarios.",
          pages: [
            { slug: "fundamentals-and-model-families", title: "Interview: Fundamentals & Model Families" },
            { slug: "tasks-and-modelling-choices", title: "Interview: Tasks & Modeling Choices" },
            { slug: "evaluation-questions", title: "Interview: Evaluation" },
            { slug: "production-and-system-design", title: "Interview: Production & System Design" }
          ]
        }
      ]
    }
  ]
};
