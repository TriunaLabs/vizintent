# VizIntent

**Choose a chart or diagram from the reader's question and the evidence you actually have.**

VizIntent is a small TypeScript library, CLI and portable agent skill. It ranks visual options, explains its choices and maps fields to visual elements. It can also recommend a table, a sentence, or a question that needs answering first.

**20 charts · 17 diagrams · 2 text alternatives · 29 intents · zero runtime dependencies**

[Try an example](examples) · [Selection specification](SPEC.md) · [Visual catalog](skills/vizintent/references/catalog.md) · [Agent skill](skills/vizintent/SKILL.md) · [Credits](ATTRIBUTION.md)

## One library, four questions

A library has a checkout log. The same rows call for different visuals depending on the question.

| Reader's question | What to supply | VizIntent's choice |
| --- | --- | --- |
| Which book status changes happened? | Previous and next status from the log | State diagram of observed paths |
| Which changes are allowed? | Only the same log | Ask for the policy or configuration |
| Which transitions happen most? | Count per transition, with a readable label | Ranked horizontal bars |
| How did weekly expirations vary across nine branches? | Weekly counts by branch | Small multiples with a common scale |

Try the [missing policy](examples/ambiguous.json) and [documented policy](examples/transitions.json) examples side by side. A requested visual cannot override missing evidence.

## Install from GitHub

Use Node.js 20 or later. The repository includes the compiled package and TypeScript declarations. This command uses GitHub directly.

```sh
npm install github:TriunaLabs/vizintent
```

```js
import { recommend } from 'vizintent'

const result = recommend({
  intent: 'trend',
  fields: { time: 'week', value: 'expirations', series: 'branch' },
  profile: { seriesCount: 9, timeCount: 12 }
})

console.log(result.recommendation?.id)       // small-multiples
console.log(result.recommendation?.mapping)  // { x: 'week', y: 'expirations', panel: 'branch' }
console.log(result.recommendation?.reasons)
```

For a diagram, name the roles and identify the evidence behind them.

```js
import { recommend } from 'vizintent'

const result = recommend({
  intent: 'handoffs',
  fields: { step: 'action', order: 'position', owner: 'team' },
  facts: ['handoffs']
})

console.log(result.recommendation?.id)  // swimlane
```

For simple tabular data, try two columns directly.

```js
import { recommend } from 'vizintent'

const result = recommend({
  intent: 'rank',
  rows: [{ branch: 'North', visits: 84 }, { branch: 'West', visits: 108 }]
})

console.log(result.recommendation?.mapping)  // { x: 'visits', y: 'branch' }
```

Field inference is deliberately narrow. Supply explicit roles for multiple measures, numeric IDs, joins and diagrams. The library works locally, performs no network requests and leaves aggregation and rendering to your application.

## Command line

After installing the package, use `npx vizintent request.json` or pipe a JSON request into `npx vizintent -`. From a repository checkout, try these commands directly.

```sh
node skills/vizintent/scripts/cli.mjs examples/branches.json
node skills/vizintent/scripts/cli.mjs examples/transitions.json
node skills/vizintent/scripts/cli.mjs examples/ambiguous.json
node skills/vizintent/scripts/cli.mjs --vocabulary
node skills/vizintent/scripts/cli.mjs --catalog
```

## Agent skill

Install with a compatible skills client or copy [skills/vizintent](skills/vizintent) into the host's skills directory. Keep its references and scripts together.

```sh
npx skills add TriunaLabs/vizintent --skill vizintent
```

> Use $vizintent to choose between a flowchart, a swimlane and a sequence diagram for our returns process. I want to see where responsibility changes hands.

The skill interprets the request. The selector evaluates the structured input. Without Node the agent can still consult the Markdown rules. The selected plan can be handed to a charting library or a diagram authoring tool.

## How it works

1. [Map the question to an intent](skills/vizintent/references/contract.md) and name the evidence.
2. Check each relevant [Markdown rule](skills/vizintent/references/catalog.md) for required roles, facts and disqualifying conditions.
3. Rank eligible choices using visible point contributions. The points express a preference under the current rules.
4. Read the mapping, caveat and excluded options. Re-run with a profile or result rows when the actual data arrives.

## Develop

```sh
npm ci
npm run check
npm pack
```

The [specification](SPEC.md) describes the input contract, scoring and contribution process. Commit the generated catalog, scripts and type declarations with rule changes so a copied skill is runnable. CI rebuilds them, exercises the package and checks for drift.

## Credit

VizIntent draws on [From Data to Viz](https://www.data-to-viz.com/) by **Yan Holtz and Conor Healy**, the [D3 Graph Gallery](https://d3-graph-gallery.com/) by **Yan Holtz**, and [Diagram Design](https://github.com/cathrynlavery/diagram-design) by **Cathryn Lavery**. See [attribution and license notices](ATTRIBUTION.md) for the source of each contribution.

Released under the [MIT license](LICENSE) by Triuna Labs.
