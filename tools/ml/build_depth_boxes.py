"""Writes the "across the course" box into every lesson whose topic is also taught somewhere else.

The course teaches a few topics more than once on purpose, each time with a different job:

  How it works   the mechanism, with numbers          (Part 3, the Missing Middle)
  Recap          the one-page version of a module     (last page of some modules in Part 3)
  As code        the same thing written out to run    (the lab after M6)
  On a task      used on a real text task             (Part 4)
  In an app      as a part of an LLM application      (Part 5)
  In production  served, measured and paid for        (Part 6)
  For tables     the version for classical ML         (Part 2)
  The math       the statistics behind it             (Part 8)

The box tells the reader which of these they are on and links the others, so the pages read
as one topic and not as repeats. TOPICS below is the only place to edit.

Usage:  python3 tools/ml/build_depth_boxes.py          (rewrites the boxes; safe to run again)
        python3 tools/ml/build_depth_boxes.py --check  (exit 1 if a page is out of date)
"""
import html
import re
import sys

from course import load

LABELS = {'inside': 'How it works', 'recap': 'Recap', 'lab': 'As code', 'task': 'On a task', 'app': 'In an app',
          'prod': 'In production', 'tables': 'For tables', 'math': 'The math'}

# (topic, [(kind, what this visit adds, [page ids from manifest.js]), ...]) in reading order
TOPICS = [
    ('Tokenization', [
        ('inside', 'how BPE and WordPiece build a vocabulary, step by step', ['m05-transformer/tokenization-bpe-wordpiece', 'm05-transformer/embeddings-and-positional-encoding']),
        ('recap', 'tokens and embeddings on one page', ['m05-transformer/recap-tokens-and-embeddings']),
        ('task', 'tokenizers in code: truncation, padding, offsets', ['n01-text-foundations/tokenization-in-practice']),
    ]),
    ('Attention and the transformer', [
        ('inside', 'every piece, with real numbers', ['m04-sequences-attention/attention-is-born', 'm05-transformer/self-attention-qkv', 'm05-transformer/multi-head-attention',
                                                      'm05-transformer/residuals-layernorm-ffn', 'm05-transformer/the-encoder-block-and-stacking', 'm05-transformer/decoder-masking-and-generation']),
        ('recap', 'the whole transformer on one page', ['m05-transformer/recap-the-transformer']),
        ('lab', 'write an encoder yourself in PyTorch', ['m06l-encoder-lab/the-encoder-in-pytorch']),
    ]),
    ('Model families', [
        ('inside', 'how BERT, GPT and T5 are pretrained', ['m05-transformer/encoder-vs-decoder-vs-both', 'm06-model-families/bert-and-masked-lm', 'm06-model-families/gpt-and-causal-lm',
                                                          'm06-model-families/t5-and-seq2seq-revived', 'm06-model-families/the-model-zoo-map']),
        ('task', 'which family for which task and budget', ['m06-model-families/encoder-only-models', 'm06-model-families/encoder-decoder-models', 'm06-model-families/decoder-only-llms-and-slms']),
        ('recap', 'LLM or small model, on one page', ['m11-llm-era/recap-llms-and-slms']),
    ]),
    ('Embeddings and vector search', [
        ('inside', 'how all-MiniLM turns a sentence into one vector, and how to choose a model', [
            'm09-sentence-embeddings/from-tokens-to-a-sentence-vector', 'm09-sentence-embeddings/siamese-networks-sbert', 'm09-sentence-embeddings/contrastive-training-mnr',
            'm09-sentence-embeddings/evaluating-and-tuning-embeddings', 'm09-sentence-embeddings/embeddings-in-production', 'm09-sentence-embeddings/embedding-models-and-choosing-a-family']),
        ('task', 'similarity and duplicate detection', ['n05-similarity-search/semantic-similarity-and-dedup']),
        ('app', 'choosing and running a vector database', ['a1-llm-applications/vector-databases']),
        ('prod', 'search as a complete service', ['p3-end-to-end-systems/semantic-search']),
    ]),
    ('RAG and retrieval quality', [
        ('inside', 'each stage built from scratch and measured', ['m12-your-stack/rag-internals', 'm12-your-stack/reranking-and-retrieval-quality', 'm12-your-stack/rag-evaluation']),
        ('task', 'answering questions from retrieved text', ['n04-text-to-text/question-answering']),
    ]),
    ('Agents and tool calling', [
        ('inside', 'the agent loop written by hand, without a framework', ['m12-your-stack/tool-calling-and-agents']),
        ('app', 'agent design, memory, and what to put in the context', ['a1-llm-applications/agents', 'a1-llm-applications/context-engineering']),
        ('prod', 'a cheap model first, an LLM only when needed', ['p3-end-to-end-systems/intent-router-with-llm-fallback']),
    ]),
    ('Fine-tuning and LoRA', [
        ('inside', 'what changes inside the model, why LoRA is cheap, and when to fine-tune at all', [
            'm08-fine-tuning/transfer-learning-and-heads', 'm08-fine-tuning/the-finetune-recipe', 'm08-fine-tuning/lora-and-peft', 'm08-fine-tuning/finetune-vs-rag-vs-prompt']),
        ('task', 'training scripts, LoRA on a text task, debugging a run', ['n06-fine-tuning/full-finetune-with-trainer', 'n06-fine-tuning/lora-for-llms-on-text-tasks',
                                                                         'n06-fine-tuning/debugging-and-domain-adaptation']),
    ]),
    ('Speed, memory and cost', [
        ('inside', 'the arithmetic: memory, the KV cache, quantization', ['m07-compute-and-scale/model-memory-math', 'm07-compute-and-scale/inference-economics',
                                                                       'm11-llm-era/context-windows-and-kv-cache', 'm11-llm-era/quantization-and-inference-stack']),
        ('prod', 'serving with a latency target and a budget', ['p2-serving-text-models/serving-encoders', 'p2-serving-text-models/serving-llms-and-cost-control']),
    ]),
    ('Prompts and controlled output', [
        ('inside', 'how the next token is picked', ['m11-llm-era/sampling-temperature-top-p']),
        ('task', 'JSON and SQL output you can trust', ['n03-extraction/structured-extraction-with-llms', 'n04-text-to-text/text-to-sql-and-decoding-control']),
        ('app', 'prompts that return reliable, structured answers', ['a1-llm-applications/prompt-engineering']),
    ]),
    ('Finding entities in text', [
        ('inside', 'how GLiNER matches text spans to label names', ['m10-ner/ner-as-token-classification', 'm10-ner/gliner-architecture', 'm10-ner/fine-tuning-ner-in-practice',
                                                                  'm10-ner/gliner-vs-llm-extraction']),
        ('task', 'extraction pipelines and personal data', ['n03-extraction/ner-and-gliner-pipelines', 'n03-extraction/pii-detection-and-redaction']),
        ('prod', 'whole documents, end to end', ['p3-end-to-end-systems/document-extraction']),
    ]),
    ('Metrics and evaluation', [
        ('tables', 'which number to report, and how to pick a threshold', ['c1-core-toolkit/metrics-and-evaluation']),
        ('inside', 'the same metrics in the Middle, and LLM benchmarks', ['m03-neural-nets/measuring-models', 'm11-llm-era/llm-benchmarks-and-evaluation']),
        ('task', 'test sets, metrics per text task, LLM judges', ['n07-evaluation/eval-design-and-gold-sets', 'n07-evaluation/classification-metrics', 'n07-evaluation/extraction-metrics',
                                                                'n07-evaluation/generation-metrics', 'n07-evaluation/llm-judges-faithfulness-human-eval']),
    ]),
    ('Is the difference real?', [
        ('task', 'significance for model scores, offline and online', ['n07-evaluation/significance-online-and-tooling']),
        ('prod', 'running an A/B test on a model', ['p1-ml-in-production/experiments']),
        ('math', 'confidence intervals and p-values', ['rm-math/sampling-and-confidence', 'rm-math/hypothesis-tests']),
    ]),
    ('Monitoring and drift', [
        ('prod', 'drift, monitoring and retraining for any model', ['p1-ml-in-production/mlops']),
        ('prod', 'the same for text models, with feedback loops', ['p2-serving-text-models/monitoring-drift-and-feedback']),
    ]),
]

BOX = re.compile(r'[ \t]*<aside class="depths".*?</aside>\n\n?', re.S)


def box(topic, groups, here, by_id, indent):
    rows = []
    for kind, what, ids in groups:
        links = []
        for pid in ids:
            p = by_id[pid]
            if pid == here['id']:
                links.append('<strong>this page</strong>')
            else:
                links.append('<a href="../%s">%s (%s)</a>' % (p['href'], html.escape(p['title'], quote=False), p['code']))
        cls = ' class="here"' if here['id'] in ids else ''
        rows.append('%s    <li%s><span class="lvl">%s</span><span><span class="what">%s:</span> %s</span></li>'
                    % (indent, cls, LABELS[kind], html.escape(what[0].upper() + what[1:], quote=False), ', '.join(links)))
    return ('%s<aside class="depths" aria-label="Where else the course teaches this topic">\n'
            '%s  <p class="depths-title">%s across the course</p>\n%s  <ul>\n%s\n%s  </ul>\n%s</aside>\n'
            % (indent, indent, html.escape(topic, quote=False), indent, '\n'.join(rows), indent, indent))


def main():
    check = '--check' in sys.argv
    _, pages = load()
    by_id = {p['id']: p for p in pages}
    where = {}
    for topic, groups in TOPICS:
        for kind, what, ids in groups:
            for pid in ids:
                if pid not in by_id:
                    sys.exit('unknown page in TOPICS: ' + pid)
                if pid in where:
                    sys.exit('page is in two topics: ' + pid)
                where[pid] = (topic, groups)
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
    print('%d pages carry an "across the course" box; %d %s' % (len(where), stale, 'out of date' if check else 'rewritten'))
    sys.exit(1 if check and stale else 0)


if __name__ == '__main__':
    main()
