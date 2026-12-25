#!/usr/bin/env python3
"""Writes the "same topic at three depths" box into every lesson that shares a topic with other parts.

Several topics are taught three times on purpose, each time at a different depth:

  Use it   the short version: what it is and when to choose it   (Parts 2 and 3)
  Open it  how it works inside, with numbers                      (Part 4, the Missing Middle)
  Run it   on a real task and in production                       (Parts 5 and 6)

The box tells the reader which of the three they are on and links the other two, so the
pages read as one topic and not as repeats. TOPICS below is the only place to edit.

Usage:  python3 tools/ml/build_depth_boxes.py          (rewrites the boxes; safe to run again)
        python3 tools/ml/build_depth_boxes.py --check  (exit 1 if a page is out of date)
"""
import html
import re
import sys

from course import load

LEVELS = [('use', 'Use it'), ('open', 'Open it'), ('run', 'Run it')]

# topic -> what each level adds, and its pages (ids from manifest.js) in reading order
TOPICS = [
    ('Tokenization', {
        'use': ('what a token is and why models count in tokens', ['u1-neurons-to-llms/tokenization-and-embeddings']),
        'open': ('how BPE and WordPiece build a vocabulary, step by step', ['m05-transformer/tokenization-bpe-wordpiece', 'm05-transformer/embeddings-and-positional-encoding']),
        'run': ('tokenizers in code: truncation, padding, offsets', ['n01-text-foundations/tokenization-in-practice']),
    }),
    ('Attention and the transformer', {
        'use': ('what a transformer does, in one page', ['u1-neurons-to-llms/transformers']),
        'open': ('every piece, with real numbers', ['m04-sequences-attention/attention-is-born', 'm05-transformer/self-attention-qkv', 'm05-transformer/multi-head-attention',
                                                    'm05-transformer/residuals-layernorm-ffn', 'm05-transformer/the-encoder-block-and-stacking', 'm05-transformer/decoder-masking-and-generation']),
        'run': ('write an encoder yourself in PyTorch', ['n02-encoder-from-scratch/the-encoder-in-pytorch']),
    }),
    ('Model families', {
        'use': ('LLM or small model: how to choose', ['u1-neurons-to-llms/genai-llm-slm']),
        'open': ('how BERT, GPT and T5 are pretrained', ['m05-transformer/encoder-vs-decoder-vs-both', 'm06-model-families/bert-and-masked-lm', 'm06-model-families/gpt-and-causal-lm',
                                                        'm06-model-families/t5-and-seq2seq-revived', 'm06-model-families/the-model-zoo-map']),
        'run': ('which model for which text task', ['n03-model-families/encoder-only-models', 'n03-model-families/encoder-decoder-models', 'n03-model-families/decoder-only-llms-and-slms',
                                                    'n03-model-families/embedding-models-and-choosing-a-family']),
    }),
    ('Embeddings and vector search', {
        'use': ('store vectors and search them', ['u2-building-with-llms/vector-databases']),
        'open': ('how all-MiniLM turns a sentence into one vector', ['m09-sentence-embeddings/from-tokens-to-a-sentence-vector', 'm09-sentence-embeddings/siamese-networks-sbert',
                                                                    'm09-sentence-embeddings/contrastive-training-mnr', 'm09-sentence-embeddings/evaluating-and-tuning-embeddings',
                                                                    'm09-sentence-embeddings/embeddings-in-production']),
        'run': ('similarity, duplicates and search as a service', ['n07-similarity-search/semantic-similarity-and-dedup', 'p3-end-to-end-systems/semantic-search']),
    }),
    ('RAG and retrieval quality', {
        'use': ('the pattern and when to choose it', ['u2-building-with-llms/rag']),
        'open': ('each stage rebuilt from scratch and measured', ['m12-your-stack/rag-internals', 'm12-your-stack/reranking-and-retrieval-quality', 'm12-your-stack/rag-evaluation']),
        'run': ('hybrid search, re-ranking and answering in production', ['n07-similarity-search/hybrid-search-and-reranking', 'n06-text-to-text/question-answering']),
    }),
    ('Agents and tool calling', {
        'use': ('what an agent is, and what to put in its context', ['u2-building-with-llms/agents', 'u2-building-with-llms/context-engineering']),
        'open': ('the agent loop written by hand, without a framework', ['m12-your-stack/tool-calling-and-agents']),
        'run': ('a cheap model first, an LLM only when needed', ['p3-end-to-end-systems/intent-router-with-llm-fallback']),
    }),
    ('Fine-tuning and LoRA', {
        'use': ('when fine-tuning is worth it', ['u3-adapt-and-speed-up/fine-tuning']),
        'open': ('what changes inside the model, and why LoRA is cheap', ['m08-fine-tuning/transfer-learning-and-heads', 'm08-fine-tuning/the-finetune-recipe', 'm08-fine-tuning/lora-and-peft',
                                                                      'm08-fine-tuning/finetune-vs-rag-vs-prompt']),
        'run': ('training scripts, LoRA on a text task, debugging a run', ['n08-fine-tuning/full-finetune-with-trainer', 'n08-fine-tuning/lora-for-llms-on-text-tasks',
                                                                        'n08-fine-tuning/debugging-and-domain-adaptation']),
    }),
    ('Speed, memory and cost', {
        'use': ('what makes a model slow or expensive, and the main fixes', ['u3-adapt-and-speed-up/inference-optimization']),
        'open': ('the arithmetic: memory, the KV cache, quantization', ['m07-compute-and-scale/model-memory-math', 'm07-compute-and-scale/inference-economics',
                                                                     'm11-llm-era/context-windows-and-kv-cache', 'm11-llm-era/quantization-and-inference-stack']),
        'run': ('serving with a latency target and a budget', ['p2-serving-text-models/serving-encoders', 'p2-serving-text-models/serving-llms-and-cost-control']),
    }),
    ('Prompts and controlled output', {
        'use': ('prompts that return reliable, structured answers', ['u2-building-with-llms/prompt-engineering']),
        'open': ('how the next token is picked', ['m11-llm-era/sampling-temperature-top-p']),
        'run': ('JSON and SQL output you can trust', ['n05-extraction/structured-extraction-with-llms', 'n06-text-to-text/text-to-sql-and-decoding-control']),
    }),
    ('Finding entities in text', {
        'open': ('how GLiNER matches text spans to label names', ['m10-ner/ner-as-token-classification', 'm10-ner/gliner-architecture', 'm10-ner/fine-tuning-ner-in-practice',
                                                                'm10-ner/gliner-vs-llm-extraction']),
        'run': ('extraction pipelines, personal data, whole documents', ['n05-extraction/ner-and-gliner-pipelines', 'n05-extraction/pii-detection-and-redaction',
                                                                      'p3-end-to-end-systems/document-extraction']),
    }),
    ('Metrics and evaluation', {
        'use': ('which number to report, and how to pick a threshold', ['c1-core-toolkit/metrics-and-evaluation']),
        'open': ('precision, recall and F1 from a confusion matrix; LLM benchmarks', ['m03-neural-nets/measuring-models', 'm11-llm-era/llm-benchmarks-and-evaluation']),
        'run': ('test sets, metrics per task, LLM judges', ['n09-evaluation/eval-design-and-gold-sets', 'n09-evaluation/classification-metrics', 'n09-evaluation/extraction-metrics',
                                                           'n09-evaluation/generation-metrics', 'n09-evaluation/llm-judges-faithfulness-human-eval']),
    }),
    ('Is the difference real?', {
        'use': ('running an A/B test on a model', ['p1-ml-in-production/experiments']),
        'open': ('the statistics: confidence intervals and p-values', ['rm-math/sampling-and-confidence', 'rm-math/hypothesis-tests']),
        'run': ('significance for model scores, offline and online', ['n09-evaluation/significance-online-and-tooling']),
    }),
    ('Models behind a Java service', {
        'use': ('a tabular model inside Spring Boot', ['p1-ml-in-production/serving-from-java']),
        'run': ('text models called from Java and Spring', ['p2-serving-text-models/nlp-from-java-and-spring']),
    }),
    ('Monitoring and drift', {
        'use': ('drift, monitoring and retraining for any model', ['p1-ml-in-production/mlops']),
        'run': ('the same for text models, with feedback loops', ['p2-serving-text-models/monitoring-drift-and-feedback']),
    }),
]

BOX = re.compile(r'[ \t]*<aside class="depths".*?</aside>\n\n?', re.S)


def box(topic, levels, here, by_id, indent):
    rows = []
    for key, label in LEVELS:
        if key not in levels:
            continue
        what, ids = levels[key]
        links = []
        for pid in ids:
            p = by_id[pid]
            name = '%s (%s)' % (html.escape(p['title'], quote=False), p['code'])
            if pid == here['id']:
                links.append('<strong>this page</strong>')
            else:
                links.append('<a href="../%s">%s</a>' % (p['href'], name))
        cls = ' class="here"' if here['id'] in ids else ''
        rows.append('%s    <li%s><span class="lvl">%s</span><span><span class="what">%s:</span> %s</span></li>'
                    % (indent, cls, label, html.escape(what[0].upper() + what[1:], quote=False), ', '.join(links)))
    return ('%s<aside class="depths" aria-label="The same topic at three depths">\n'
            '%s  <p class="depths-title">%s at three depths</p>\n%s  <ul>\n%s\n%s  </ul>\n%s</aside>\n'
            % (indent, indent, html.escape(topic, quote=False), indent, '\n'.join(rows), indent, indent))


def main():
    check = '--check' in sys.argv
    _, pages = load()
    by_id = {p['id']: p for p in pages}
    where = {}
    for topic, levels in TOPICS:
        for key in levels:
            for pid in levels[key][1]:
                if pid not in by_id:
                    sys.exit('unknown page in TOPICS: ' + pid)
                if pid in where:
                    sys.exit('page is in two topics: ' + pid)
                where[pid] = (topic, levels)
    stale = 0
    for p in pages:
        text = open(p['path'], encoding='utf-8').read()
        new = BOX.sub('', text)
        if p['id'] in where:
            m = re.search(r'^([ \t]*)<h2\b', new, re.M)      # the box goes in front of the first section
            if not m:
                sys.exit('no <h2> in ' + p['id'])
            new = new[:m.start()] + box(where[p['id']][0], where[p['id']][1], p, by_id, m.group(1)) + '\n' + new[m.start():]
        if new != text:
            stale += 1
            if not check:
                open(p['path'], 'w', encoding='utf-8').write(new)
    print('%d pages carry a depth box; %d %s' % (len(where), stale, 'out of date' if check else 'rewritten'))
    sys.exit(1 if check and stale else 0)


if __name__ == '__main__':
    main()
