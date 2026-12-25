/* ============================================================
   SITE MANIFEST — single source of truth for site structure.
   site.js reads this to build the TOC, prev/next links and
   progress. Adding a page here adds it everywhere.
   ============================================================ */
window.SITE_MANIFEST = {
  title: "Applied NLP",
  subtitle: "Text tasks from baseline to production",
  modules: [
    {
      slug: "00-orientation",
      num: "M0",
      title: "Orientation",
      pages: [
        { slug: "the-nlp-task-map", title: "The NLP Task Map" },
        { slug: "approach-ladder-and-library-map", title: "Choosing an Approach & Its Libraries" }
      ]
    },
    {
      slug: "01-text-foundations",
      num: "M1",
      title: "Text Foundations",
      pages: [
        { slug: "cleaning-and-normalisation", title: "Cleaning & Normalization" },
        { slug: "tokenization-in-practice", title: "Tokenization in Practice" },
        { slug: "classical-features-tfidf-bm25", title: "Classical Features: BoW, TF-IDF, BM25" },
        { slug: "classical-models", title: "Classical Models: LogReg, NB, SVM, fastText" }
      ]
    },
    {
      slug: "02-encoder-from-scratch",
      num: "M2",
      title: "Build an Encoder From Scratch",
      pages: [
        { slug: "data-and-tokenizer-pipeline", title: "Data & Tokenizer Pipeline" },
        { slug: "the-encoder-in-pytorch", title: "The Encoder in PyTorch" },
        { slug: "mlm-pretraining-loop", title: "The MLM Pretraining Loop" },
        { slug: "heads-finetuning-and-modern-encoders", title: "Task Heads, Fine-Tuning & Modern Encoders" }
      ]
    },
    {
      slug: "03-model-families",
      num: "M3",
      title: "Model Families: Which for What",
      pages: [
        { slug: "encoder-only-models", title: "Encoder-Only: BERT to ModernBERT" },
        { slug: "encoder-decoder-models", title: "Encoder-Decoder: T5, BART, NLLB" },
        { slug: "decoder-only-llms-and-slms", title: "Decoder-Only: LLMs & SLMs" },
        { slug: "embedding-models-and-choosing-a-family", title: "Embedding Models & Choosing a Family" }
      ]
    },
    {
      slug: "04-classification",
      num: "M4",
      title: "Text → Classification",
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
      slug: "05-extraction",
      num: "M5",
      title: "Text → Structure",
      pages: [
        { slug: "ner-and-gliner-pipelines", title: "NER & GLiNER Pipelines" },
        { slug: "structured-extraction-with-llms", title: "Structured Extraction with LLMs" },
        { slug: "pii-detection-and-redaction", title: "PII Detection & Redaction" },
        { slug: "relations-linking-and-topics", title: "Relations, Entity Linking & Topics" }
      ]
    },
    {
      slug: "06-text-to-text",
      num: "M6",
      title: "Text → Text",
      pages: [
        { slug: "summarisation", title: "Summarization" },
        { slug: "translation", title: "Translation" },
        { slug: "rewriting-and-correction", title: "Rewriting, Correction & Style" },
        { slug: "question-answering", title: "Question Answering" },
        { slug: "text-to-sql-and-decoding-control", title: "Text-to-SQL & Decoding Control" }
      ]
    },
    {
      slug: "07-similarity-search",
      num: "M7",
      title: "Text → Vector & Score",
      pages: [
        { slug: "semantic-similarity-and-dedup", title: "Semantic Similarity & Dedup" },
        { slug: "hybrid-search-and-reranking", title: "Hybrid Search & Reranking" },
        { slug: "clustering-and-text-matching", title: "Clustering & Text Matching" }
      ]
    },
    {
      slug: "08-fine-tuning",
      num: "M8",
      title: "Fine-Tuning in Practice",
      pages: [
        { slug: "full-finetune-with-trainer", title: "Full Fine-Tuning With Hugging Face Trainer" },
        { slug: "lora-for-llms-on-text-tasks", title: "LoRA & QLoRA for Text Tasks" },
        { slug: "distilling-llm-to-small-model", title: "Distilling an LLM into a Small Model" },
        { slug: "debugging-and-domain-adaptation", title: "Debugging Training & Domain Adaptation" }
      ]
    },
    {
      slug: "09-evaluation",
      num: "M9",
      title: "Evaluation",
      pages: [
        { slug: "eval-design-and-gold-sets", title: "Designing an Evaluation & Gold Sets" },
        { slug: "classification-metrics", title: "Classification Metrics" },
        { slug: "extraction-metrics", title: "Sequence-Labeling & Extraction Metrics" },
        { slug: "generation-metrics", title: "Generation Metrics" },
        { slug: "llm-judges-faithfulness-human-eval", title: "LLM Judges, Faithfulness & Human Eval" },
        { slug: "significance-online-and-tooling", title: "Significance, Online Tests & Tooling" }
      ]
    },
    {
      slug: "10-production",
      num: "M10",
      title: "Production Engineering",
      pages: [
        { slug: "serving-encoders", title: "Serving Encoders" },
        { slug: "serving-llms-and-cost-control", title: "Serving LLMs & Cost Control" },
        { slug: "versioning-ci-and-registry", title: "Versioning, CI & Registry" },
        { slug: "monitoring-drift-and-feedback", title: "Monitoring, Drift & Feedback Loops" },
        { slug: "nlp-from-java-and-spring", title: "NLP from Java & Spring Boot" }
      ]
    },
    {
      slug: "11-pipelines",
      num: "M11",
      title: "End-to-End Pipelines",
      pages: [
        { slug: "support-ticket-triage", title: "Support-Ticket Triage & Routing" },
        { slug: "content-moderation", title: "Content Moderation" },
        { slug: "document-extraction", title: "Document Extraction" },
        { slug: "semantic-search", title: "Semantic Product & Knowledge Search" },
        { slug: "transcript-summarisation-service", title: "Transcript Summarization Service" },
        { slug: "batch-sentiment-analytics", title: "Batch Sentiment & Voice of Customer" },
        { slug: "intent-router-with-llm-fallback", title: "Intent Router with LLM Fallback" }
      ]
    },
    {
      slug: "12-interview",
      num: "M12",
      title: "Interview",
      pages: [
        { slug: "fundamentals-and-model-families", title: "Interview: Fundamentals & Model Families" },
        { slug: "tasks-and-modelling-choices", title: "Interview: Tasks & Modeling Choices" },
        { slug: "evaluation-questions", title: "Interview: Evaluation" },
        { slug: "production-and-system-design", title: "Interview: Production & System Design" }
      ]
    }
  ]
};
