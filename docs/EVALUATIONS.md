# Evaluate a visualization agent

[Open Agent evaluations](https://triunalabs.github.io/vizintent/#evals) · [Connect the tools](AGENTS.md) · [Inspect the full dataset](../evaluations/cases.json)

For the 309 additional visual ranking cases, see the [ranking experiment](RANKING.md) and [interactive comparison](https://triunalabs.github.io/vizintent/#rankings). The original suite below continues to use the same answer format.

VizIntent ships 40 synthetic cases under the repository's MIT license. Use them to compare a prompt, a skill or a tool integration against the same expectations. The case format is `vizintent-eval/1` and the dataset version is `1.0.0`. Record the package and dataset versions alongside the model, settings, skill revision and tool access.

| Task | Cases | What earns a pass |
| --- | ---: | --- |
| Selection | 16 | An accepted visual and its exact field bindings, or a clarification with a nonempty question in the five cases with missing evidence |
| Authoring | 12 | An accepted visual, exact field bindings and the requested JSON, YAML, SVG or HTML format |
| Review | 12 | The exact set of error and warning IDs, including an empty set for clean examples |

Use the 30 development cases while iterating. Reserve the 10 holdout cases for comparison after a change. Both splits and their answers are public. Use a private independent test set for claims about generalization.

## Run the reference

```sh
npm install vizintent@0.11.0
npx vizintent-eval
npx vizintent-eval --split holdout --json
```

The local replay supplies curated intents, roles and facts to the same handlers used by the MCP server. Selection calls `vizintent_recommend`. Authoring creates and validates a plan, then renders SVG or HTML when requested. Review creates a plan and calls `vizintent_lint` with the supplied evidence. The reference score measures reproducibility of these calls. It tells you nothing about how accurately a model interprets a prompt. Running the CLI requires no API key.

## Test your agent

1. Pick one of the [selection](../skills/vizintent/SKILL.md), [authoring](../skills/vizintent-author/SKILL.md) or [review](../skills/vizintent-review/SKILL.md) workflows, or let your agent choose. Keep the same configuration when comparing runs.
2. Export prompts and the schema for **one** answer. Pass each prompt, task and input separately to your agent. Keep the ID in the caller so descriptive IDs do not give the agent hints. Give it the schema and any allowed tools. Do not expose the full dataset, replay results or answer key.
3. Collect a JSON object keyed by ID. Save it as `answers.json` and score the same split. Review the failed checks before changing the agent.

```sh
npx vizintent-eval --prompts --split development > prompts.json
npx vizintent-eval --schema > answer.schema.json
npx vizintent-eval --answers answers.json --split development --json > report.json
```

For stdin, use `--answers -`. Exit codes are 0 for a successful run, 1 for failed checks and 2 for an invalid command, file or submission envelope. Omitting the split selects all 40 cases.

### Answer examples

Each answer has exactly the keys shown for its decision. This abbreviated file illustrates all four decisions across both splits. Scoring it against all cases leaves 36 unanswered.

```json
{
  "order-trend": {
    "decision": "recommend",
    "visual": "line",
    "fields": { "time": "month", "value": "orders" }
  },
  "no-policy": {
    "decision": "clarify",
    "question": "Can you share the policy defining which transitions are allowed?"
  },
  "target-svg": {
    "decision": "author",
    "visual": "target-line",
    "fields": { "time": "month", "value": "orders", "target": "plan" },
    "format": "svg"
  },
  "text-contrast": {
    "decision": "review",
    "findings": ["accessibility.contrast.text"]
  }
}
```

Use actual column names in `fields`. Additional roles fail the case. Some cases accept multiple visual IDs. Review compares distinct rule IDs in any order, ignoring manual review reminders. Extra warnings count as false positives. Unknown or out-of-split IDs invalidate a batch. Missing and malformed answers count as failures in the denominator.

### Programmatic use

```js
import {
  evaluationPrompts, answerSchema, gradeAnswers, runReference
} from 'vizintent/evals'

export async function evaluateAgent(ask) {
  const split = 'holdout'
  const answers = {}
  for (const { id, ...task } of evaluationPrompts(split)) {
    answers[id] = await ask(task, answerSchema)
  }
  return gradeAnswers(answers, split)
}

const run = runReference('target-svg')
console.log(run.tools, run.score, run.artifact?.length)
```

The adapter `ask` belongs to your application and returns one parsed JSON answer. Use `gradeAnswer(id, answer)` for a single case, `runEvaluations(split)` for the reference report and `evaluationVersion` for version logging. `evaluationCases()` and the `vizintent/evaluations.json` export include the reference inputs, allowed answers and rationale. Only `evaluationPrompts()` strips them.

## Inspect the result

In the [playground](https://triunalabs.github.io/vizintent/#evals), select a task and case. Inspect **Input**, change **Try an answer** and compare **Checks** with **Reference**. **Score answers** accepts a pasted JSON object for the selected split. **Get report** includes each result's source so a mix of edited answers and reference replays is visible. **Run reference** resets the selected split. Scoring stays in the browser.

The grader measures structured decisions. It cannot assess how useful a clarification is, whether a delivered graphic matches the proposed plan, the quality of an explanation, or accessibility in a real environment. Inspect the actual artifact, test keyboard and assistive technology behavior, and review descriptions and proposed fixes with a person. See [quality checks](QUALITY.md).
