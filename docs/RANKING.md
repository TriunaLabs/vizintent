# Ranking experiments

[Open the ranking lab](https://triunalabs.github.io/vizintent/#rankings) · [Agent evaluation guide](EVALUATIONS.md) · [Case definitions](../evaluations/ranking.json)

VizIntent 0.11.0 adds an experimental second opinion. The existing deterministic selector still decides which visuals are eligible and remains the default everywhere. None of the existing engine, CLI, MCP, or skill calls automatically send data to a model.

## What we measured

Each of 85 input groups has between 2 and 10 eligible visuals. We wrote a different question for each eligible visual. For the same category counts, one question asks for frequencies against zero and another asks for rectangular tiles sized by frequency. The target answers are synthetic design judgments. They include explicit encoding requests and can favor one reasonable visual over others.

The rules receive fields, facts and data. Their first choice stays the same across a group. By construction the rules can hit exactly **one target per group**. LAYA also gets the reader's question and a description of every eligible option. It does not receive the answer key, raw rows, scores, or original ranking. The experiment tests whether language adds useful information to a fixed set of choices. It cannot establish that a model beats a human, a rule system given the same explicit intent, or the full VizIntent agent workflow.

The [309 cases](../evaluations/ranking.json) are separate from the [40 structured agent cases](../evaluations/cases.json) introduced in 0.10.0. There are 75 mapping groups from the catalog and 10 time series scenarios with target, threshold, range and standard deviation fields. All questions from the same group stay in the same split. Development has 227 questions. The public holdout has 82. Similar visual families and wording can recur across splits. No training or parameter fitting was performed.

### Recorded results

| Group | Questions | Rules first | LAYA first | LAYA first after reversing options |
| --- | ---: | ---: | ---: | ---: |
| Charts | 181 | 35 | 84 | 78 |
| Diagrams | 88 | 40 | 58 | 63 |
| Sparklines | 40 | 10 | 19 | 27 |
| All | 309 | 85 | 161 | 168 |
| Holdout only | 82 | 22 | 43 | 40 |

In the original run, there were 222 disagreements. LAYA alone matched the target 110 times. The rules alone matched 34 times. Both picks were wrong in 78 disagreements. The other 87 first choices agreed. Over all 309 questions, the target landed in the first three positions 220 times for rules and 266 times for LAYA. Groups with three or fewer options automatically get a top-three hit. Mean reciprocal rank (the average of one divided by the target's position) was 0.524 for rules and 0.703 for LAYA.

**Choice order matters.** The original run assigns letters to candidates sorted by stable visual key. The second run reverses the descriptions and translates each predicted letter back to its original key. The first choice changed on 133 of 309 questions, including 33 of 82 holdout questions. This sensitivity is one reason to keep the experiment opt-in. The model probabilities are ranking signals. Do not interpret them as guarantees of correctness.

[Original predictions](../evaluations/laya.json) and [reversed predictions](../evaluations/laya-reversed.json) came from two local passes using LAYA 0.3.11 with the [English checkpoint](https://huggingface.co/convaiinnovations/laya/tree/55cf4c4ebb4ebe31b2550e8bdf3bd21b99753851), Transformers 5.17.0 and PyTorch 2.9.1 on an RTX 3060 Laptop GPU. In the original run single-call latency was 38.55 ms at the median and 59.19 ms at the 95th percentile, excluding model loading. Hardware, runtime and caching affect these numbers. The checkpoint loader warns about calibration for 11 or more options. This suite caps the choice count at 10. Neither run reported abstentions. The npm package ships the predictions and scripts. It contains no model weights.

## Replay or reproduce

```sh
npm install vizintent@0.11.0
npx vizintent-eval --compare deterministic,laya
npx vizintent-eval --compare deterministic,laya --split holdout --markdown
npx vizintent-eval --compare deterministic,laya --family sparklines --reverse --json
```

These commands recompute rule rankings and score recorded predictions. The report identifies the model, revision, split, order and source. Use `--family charts|diagrams|sparklines` and `--split development|holdout` independently. Use `--json` for rows or `--markdown` for a summary. Comparisons exit successfully when scoring completes, even when choices differ. Invalid inputs exit with code 2.

For fresh inference, use a separate Python 3.11 environment with [LAYA](https://github.com/NandhaKishorM/laya), the compatible versions above and the checkpoint stored locally. The runner operates offline. The checkpoint folder should be named with its revision so the output records the provenance. Run these commands in a project where VizIntent is installed. Replace the path with your local checkpoint folder.

```sh
npx vizintent-eval --compare deterministic,laya --requests > choices.json
python node_modules/vizintent/experiments/run_laya.py choices.json predictions.json --checkpoint /path/to/55cf4c4ebb4ebe31b2550e8bdf3bd21b99753851
npx vizintent-eval --compare deterministic,laya --predictions predictions.json --json > report.json
```

The runner defaults to CPU. Use `--device cuda` for an available CUDA GPU. For the second experiment, pass `--reverse` to **Python**, save to another file, and pass that file to `--predictions`. The CLI's own `--reverse` selects the bundled second run. When exporting a subset, select the same subset for scoring. Requests contain IDs for joining results. The runner passes only the question and choice definition to the model. UTF-8 redirection is required. For Windows PowerShell 5, pipe to `Set-Content -Encoding utf8 choices.json` instead of using `>`.

## Use a ranking plugin

```ts
import { mappingExample } from 'vizintent'
import { compareRecommendations, type RankingPlugin } from 'vizintent/ranking'
import { benchmarkPlugin } from 'vizintent/benchmarks'

const quartiles: RankingPlugin = {
  id: 'quartiles',
  rank({ question, candidates }) {
    if (!/quartile|median/i.test(question)) return { abstain: true, order: [] }
    const ordered = [...candidates].sort((a, b) =>
      Number(b.id === 'boxplot') - Number(a.id === 'boxplot'))
    return { order: ordered.map(c => c.key) }
  }
}

const result = await compareRecommendations({
  question: 'Compare the median and quartiles.',
  request: mappingExample('charts/single'),
  plugins: [quartiles],
  timeoutMs: 2000
})
console.log(result.baseline, result.results)
console.log(await benchmarkPlugin(quartiles, { split: 'holdout' }))
```

A request uses the same structured input as `recommend()` with an additional, separate reader question. The comparison expands the display limit to consider every eligible candidate. Plugins receive isolated copies of the question and candidate metadata in key order. Mapping candidates use the full key because a visual can occur under multiple shapes. Every accepted result must be a complete permutation of eligible keys. Plugin IDs must be unique, start with a lowercase letter and contain at most 64 lowercase letters, digits or hyphens. The name `deterministic` is reserved.

An explicit preference, missing evidence or one eligible option skips ranking. Exceptions, malformed permutations, abstention and timeouts preserve the original order. Inspect `status` on each result and `fallbacks` in a plugin benchmark. The default timeout is 5 seconds. The timer bounds waiting for asynchronous responses. It cannot interrupt synchronous code or cancel work in another process. Run only trusted plugins. The question itself may contain sensitive data.

To use an existing LAYA bridge, pass `laya(async (question, choice) => ...)` as a plugin. Return the single answer corresponding to `agent.predict(question, {"visual": choice})["answers"]["visual"]`, including the chosen letter and probabilities for all letters. Review or abstention signals preserve the baseline. The adapter supports at most ten candidates. It opens no connection itself.

## Collect preferences

In the [ranking lab](https://triunalabs.github.io/vizintent/#rankings), choose **Hide answers** before judging a new case. The view randomizes sides, hides the model labels and target, and offers **Tie** and **Neither**. Export the votes before reloading. Votes are stored in memory only. They do not update the benchmark or train a model. For a stronger test, collect independent ratings on private questions written before seeing the options and compare against rules with explicit intent.
