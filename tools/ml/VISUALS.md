# Infographics and interactive charts for the AI & Machine Learning course

Files: `cb-ml/assets/viz/viz.css` and `viz.js`. No libraries. They follow the page theme, light and dark.
Working examples: `cb-ml/c1-core-toolkit/regression.html` (both charts and most infographics) and `cb-ml/s1-foundations/overfitting-and-generalization.html`.

Link them in `<head>` (lesson pages sit one folder below `cb-ml/`):

    <link rel="stylesheet" href="../assets/viz/viz.css">      after the page's own stylesheets
    <script src="../assets/viz/viz.js"></script>              only on pages with an interactive chart

## Infographics (HTML only)
Wrap in `<div class="ig" role="group" aria-label="...">`, optional `<p class="ig-title">`, `<p class="ig-sub">`, `<p class="ig-note">`.
Inside, `.ig-h` is a short heading and `.ig-d` one or two short sentences.

| Use it for | Markup |
|---|---|
| 2 to 4 numbers worth remembering | `.ig-tiles > .ig-tile > .ig-num + .ig-h + .ig-d` |
| Comparing 2 to 4 things; what / when / catch | `.ig-cards > .ig-card.t-1 > .ig-h (icon + name) + ul` or `.ig-d` |
| Steps in order (3 to 5) | `ol.ig-flow > li > div > .ig-h + .ig-d` (add `.ig-col` to keep it vertical) |
| "Which one should I use?" | `ul.ig-decide > li > div(.ig-h + .ig-d) + span.ig-pick` |
| Layers built on each other | `.ig-stack > .ig-layer.t-1 > .ig-h + .ig-d` |
| History or order over time | `ol.ig-time > li > .ig-when + .ig-h + .ig-d` |
| Comparing sizes | `.ig-bars > .ig-bar[style="--v:72"] > span + b` (--v is 0 to 100) |
| Four cases from two yes/no questions | `.ig-2x2 > div.t-good` x 4 |

Tones: `t-1 t-2 t-3` for different things, `t-good t-bad t-warn` for judgments (always with an icon or words, never color alone).
Icons: `<i class="ig-i i-check" aria-hidden="true"></i>`; check x warn target bulb data chart clock money gear tree user layers search shield repeat split doc eye.

Rules: an infographic must show something the text needs: a comparison, an order, a choice or a size. Do not repeat a paragraph in boxes.
One or two per page, three at most. Few words. Mark made-up numbers "illustrative".

## Interactive charts
    <div class="viz" id="my-chart" data-viz="my-chart"></div>
and at the end of `<body>`, `<script>(function () { CBViz.define('my-chart', {...}); })();</script>`. The comment at the top of `viz.js` shows the full definition.

- controls: `range`, `select`, `buttons` (actions with `run(ui)`, or a choice when it has an `id`; items `{text, value}`).
- plot drawing: `line area dots bar rect seg arrow vline hline text`, all in data units, chainable. Colors 1 2 3 `good bad warn acc ink ink2 line`.
  An axis may be a function of the values, `hide: true` removes it. `click(x, y, ui)` on a plot lets the reader add points.
- `ui.read({...})` shows 2 to 4 numbers, `ui.say('...')` one or two sentences that explain what the reader sees **now**. `say` must change with the state.
- `CBViz.rng(seed)` gives repeatable random numbers (`r()`, `r.normal(mean, sd)`, `r.int(n)`).
- Compute for real (fit the line, run k-means). Never draw invented results. Say "simulated" when the data is.
- Start in a state that raises a question. Every control must change something visible. Step players: a "Next step" and a "Start again" button.
- Different groups need different shapes as well as colors (`circle square triangle cross ring`). Label lines directly with `text`.
- Text inside a chart stays short enough for a 330 px wide phone. Look at a screenshot at 390 and 900 px, in light and dark.

Check with `node tools/ml/render_check.cjs <page>`: it uses every control and fails on errors, NaN and sideways scroll.

## Guides: every interactive thing says what to do with it
A reader must never have to guess what a chart or an animation is for, what to press, or what to look at.
Reference: the chart `fit-line` in `cb-ml/c1-core-toolkit/regression.html` and the animation `fig-soft` in
`cb-ml/m03-neural-nets/softmax-and-cross-entropy.html`. Check: `node tools/ml/guide_check.cjs [-v] <pages>`.

### Interactive charts (`CBViz.define`)
Add `guide: { goal, read, steps, takeaway }` to the definition, and `help: '...'` to every control.

- `goal`: one sentence, the question the chart answers.
- `read`: 2 to 4 short lines. What one dot, bar or line stands for, what the axes are, what each number under the chart means.
- `steps`: 3 to 5, in an order that tells a story. Each has
  - `change`: exactly what to do, with the control's label in quotes and a target value ("Drag \"Tree depth\" to 9.").
  - `why`: what this control stands for in the real world and why this move is worth trying.
  - `watch`: where to look and what happens there, with the numbers the chart really shows.
  - `set: { controlId: value }`, `press: 'Button text'` (or a list, pressed in order) or `run: function (ui) {}`.
    With any of these the reader gets a "Do it for me" button. Make each step complete: set every control that matters, so the
    step gives the same picture whatever the reader did before. Leave them out only for free play ("click in the chart").
  - The first step may be "change nothing yet, look at ...". The last may be free play.
- `takeaway`: one or two sentences, the thing to remember.
- `help` on a control: what the control stands for, in plain words, in under 15 words.

`watch` must be true. Run `node tools/ml/guide_check.cjs -v <page>`: it presses "Do it for me" for every step and prints the numbers
and the sentence the chart shows. Copy the numbers from there. Never write them from memory.

### Step animations (`figure.anim`)
Inside the figure, right after `.fig-title`:

    <div class="fig-guide">
      <p><b>What this shows:</b> one sentence.</p>
      <p><b>How to read it:</b></p>
      <ul><li>what each shape, color, arrow and number in the picture stands for</li></ul>
      <p><b>What to watch:</b></p>
      <ul><li><b>Step 1:</b> where to look, and what changes there</li></ul>
    </div>

and after the `.sp-caption` paragraph, still inside the figure:

    <div class="fig-after"><p><b>What it means:</b> the conclusion, in one or two sentences.</p></div>

"What to watch" has one line per step, or one line for a run of steps ("Steps 2 to 4"), and must match the step captions and the
picture: read the `steps` list in the page's script and the SVG before writing. The player itself explains its buttons.
