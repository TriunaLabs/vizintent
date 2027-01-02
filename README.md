# VizIntent

**Choose a chart, diagram or sparkline from your data. Explore large tables with linked charts, drill-down and inline sparklines. Review its data, design and accessibility. Export a typed JSON or YAML spec, or render SVG or standalone HTML.**

### [Report releases →](https://triunalabs.github.io/vizintent/#explorer/releases) · [Protected reports →](https://triunalabs.github.io/vizintent/#explorer/reports) · [Access controls →](https://triunalabs.github.io/vizintent/#explorer/access) · [Diagram gallery · 54 types →](https://triunalabs.github.io/vizintent/#mappings/diagrams/architecture/architecture) · [Query Explorer · 1 million orders →](https://triunalabs.github.io/vizintent/#explorer/queries) · [Data Explorer · 50,000 rows →](https://triunalabs.github.io/vizintent/#explorer/data) · [Open the interactive playground →](https://triunalabs.github.io/vizintent/) · [Connected chat →](https://triunalabs.github.io/vizintent/#chat/connected) · [Compare rules and LAYA →](https://triunalabs.github.io/vizintent/#rankings) · [Evaluate an agent →](https://triunalabs.github.io/vizintent/#evals) · [Try agent tools →](https://triunalabs.github.io/vizintent/#agents) · [Try the event explorer →](https://triunalabs.github.io/vizintent/#explorer) · [Try the spec editor →](https://triunalabs.github.io/vizintent/#studio)

## Scheduled report releases in 0.18.0

[**Try a release →**](https://triunalabs.github.io/vizintent/#explorer/releases) · [Host integration and HTTP examples](docs/RELEASES.md) · [Report policy](docs/REPORTS.md)

[![Weekly revenue report showing a release window, read and download allowances, recipient controls and a delivery log](https://raw.githubusercontent.com/TriunaLabs/vizintent/main/docs/report-releases.png)](https://triunalabs.github.io/vizintent/#explorer/releases)

Add a $500 order, then read the report again. The published numbers stay fixed. **Create link for Sam** and switch to **Lee** to try a forwarded link. Advance the clock to close the link at noon or the entire report at 13:00. **Reset demo** starts before opening. The playground simulates the host and sessions in your browser using synthetic data.

```sh
npm install vizintent@0.18.0
```

```js
import {createSummaryProvider} from 'vizintent/reports'
import {createReportRelease} from 'vizintent/releases'

const policy = {
  dataset: 'sales', revision: 'r18', tenant: 'workspace',
  fields: {customer: 'private', channel: 'public', revenue: 'public'},
  roles: {
    viewer: {
      columns: ['channel', 'revenue'], actions: ['aggregate', 'export'],
      summary: {subject: 'customer', groupBy: 'channel', measures: ['revenue'], minSubjects: 3},
      download: {formats: ['csv', 'json'], maxRows: 20}
    }
  }
}

// The host supplies a publisher grant and verifies each reader separately.
const access = {policy, resolve: () => ({dataset: 'sales', tenant: 'A', role: 'viewer'})}
const rows = ['Online', 'Online', 'Online', 'Online', 'Retail', 'Retail', 'Retail', 'Other']
  .map((channel, i) => ({workspace: 'A', customer: 'c' + i, channel, revenue: 10}))

const now = Date.now()
const release = await createReportRelease(createSummaryProvider(rows, access), {
  id: 'weekly_01', opensAt: now, expiresAt: now + 3600000,
  readers: ['reader_1'], readLimit: 3, exportLimit: 1
})

// Demo session. Replace with a live, authenticated server-side resolver.
const session = () => ({dataset: 'sales', tenant: 'A', role: 'viewer', subject: 'reader_1'})
const reader = release.open(session)
const result = await reader.summary()
console.log(result.status, result.groups[0].label, result.groups[0].sums.revenue)
console.log((await reader.exportData({format: 'csv'})).filename)
```

This prints `partial Online 40` and `vizintent-summary.csv`. The small group and one additional group are withheld. Reads and exports use the same snapshot, with separate per-reader limits. A release also accepts a protected SQLite or custom summary provider.

Create the release once on a trusted server. Reuse it across requests and call `open` with the current session each time. The built-in counters and links live in one process. See the [deployment limits](docs/RELEASES.md#deployment-limits) before using multiple workers or publishing overlapping snapshots.

## Protected summaries and exports in 0.17.0

[**Explore the summary viewer →**](https://triunalabs.github.io/vizintent/#explorer/reports) · [Policy and provider guide](docs/REPORTS.md) · [Record access](docs/ACCESS-PLAN.md)

[![Summary viewer showing approved channel revenue and the six-customer threshold](https://raw.githubusercontent.com/TriunaLabs/vizintent/main/docs/protected-reports.png)](https://triunalabs.github.io/vizintent/#explorer/reports)

Try **Test row access** in Harbor. The summary viewer can see published groups, and the server rejects an attempt to read individual orders. Compare Cedar to see a workspace where every group meets the threshold. Download a summary or switch to **Sales manager** to export a page or all permitted matches. Both paths in this demo run locally with synthetic data.

```sh
npm install vizintent@0.18.0
```

```js
import {createSummaryExplorer} from 'vizintent/reports'

const policy = {
  dataset: 'sales', revision: 'r17', tenant: 'workspace',
  fields: {customer: 'private', channel: 'public', revenue: 'public'},
  roles: {
    viewer: {
      columns: ['channel', 'revenue'], actions: ['aggregate', 'export'],
      summary: {subject: 'customer', groupBy: 'channel', measures: ['revenue'], minSubjects: 3},
      download: {formats: ['csv', 'json'], maxRows: 20}
    }
  }
}

// Replace this demo identity with trusted server session state.
const access = {policy, resolve: () => ({dataset: 'sales', tenant: 'A', role: 'viewer'})}
const rows = ['Online', 'Online', 'Online', 'Online', 'Retail', 'Retail', 'Retail', 'Other']
  .map((channel, i) => ({workspace: 'A', customer: 'c' + i, channel, revenue: 10}))

const report = createSummaryExplorer(rows, access)
const result = report.snapshot()
console.log(result.status, result.groups[0].label, result.groups[0].sums.revenue)
const csv = await report.exportData({format: 'csv'})
console.log(csv.filename)
```

The example prints `partial Online 40`. Only one customer used Other. The report also withholds Retail, the smallest qualifying group, to reduce the risk of reconstructing Other by subtraction. The output omits both labels, their values, grand totals and underlying rows.

- **Fixed reports** use distinct subjects per group and per contributing measure. Use an array, SQLite or a trusted adapter behind HTTP.
- **Controlled exports** recheck authorization and apply configured formats, field projection, masking and size limits. Choose CSV, JSON, YAML, HTML or SVG.
- **Deployment** requires server-side identity and policy enforcement. The threshold is an example. Review other reports, external totals and releases over time before sharing.

## Access controls in 0.16.0

[**Try the role switcher →**](https://triunalabs.github.io/vizintent/#explorer/access) · [Policy guide and SQLite example](docs/ACCESS-PLAN.md)

[![Regional analyst viewing 24 West orders with masked contact details and a chart of order status](https://raw.githubusercontent.com/TriunaLabs/vizintent/main/docs/access-controls.png)](https://triunalabs.github.io/vizintent/#explorer/access)

Switch from **Regional analyst** to **Sales manager** to see the same workspace expand from 24 orders to 72. Try **Test private sort**, select a status bar or revoke access. **Billing support** can see contact email for assigned orders for five minutes. **Policy admin** has no order access. Compare Data Explorer with an in-browser HTTP handler. All demo data is synthetic.

```sh
npm install vizintent@0.18.0
```

The same optional `access` configuration works with Data Explorer, in-memory query providers and SQLite. Run protected queries on a trusted server. Resolve identity from the host session. Keep roles, scope and policy out of the client request.

```js
import {createDataExplorer} from 'vizintent/data-explorer'

const policy = {
  dataset: 'orders', revision: 'v1', tenant: 'workspace',
  fields: {ref: 'public', revenue: 'public', email: 'pii', notes: 'private'},
  roles: {
    analyst: {
      columns: ['ref', 'revenue', 'email'],
      actions: ['read', 'aggregate', 'sort'],
      where: {region: 'territory'},
      masks: {email: 'redact'}
    }
  }
}

// This fixture stands in for verified server session state.
const identity = {dataset: 'orders', role: 'analyst', tenant: 'A', claims: {territory: 'West'}}
const access = {policy, resolve: () => identity}
const rows = [
  {workspace: 'A', region: 'West', ref: 'R1', revenue: 90, email: 'a@example.test'},
  {workspace: 'A', region: 'East', ref: 'R2', revenue: 60, email: 'b@example.test'},
  {workspace: 'B', region: 'West', ref: 'R1', revenue: 40, email: 'c@example.test'}
]
const view = createDataExplorer(rows, {
  key: 'ref', columns: ['ref', 'revenue', 'email'], measures: ['revenue'], access
})
const page = view.snapshot()
console.log(page.total, page.sums.revenue, page.rows[0].email) // 1 90 ••••
```

Row restrictions apply before totals, filters, group summaries and pagination. The policy controls which columns are returned and which actions are allowed. Personally identifiable information (PII) requires explicit masking or a time-limited grant for a named purpose. Classify the fields yourself. Previously configured providers without `access` retain their behavior. [Review the limits and adapter requirements](docs/ACCESS-PLAN.md) before processing sensitive records.

## Diagram gallery in 0.15.0

[**Explore 54 examples →**](https://triunalabs.github.io/vizintent/#mappings/diagrams/architecture/architecture) · [TypeScript and diagram options](docs/DIAGRAMS.md) · [Compact view](https://triunalabs.github.io/vizintent/#mappings/diagrams/architecture/architecture?mode=compact)

[![The checkout architecture groups two clients, a gateway, order services and fulfillment consumers. Solid lines represent requests and dashed lines represent queued work.](https://raw.githubusercontent.com/TriunaLabs/vizintent/main/docs/diagram-gallery.png)](https://triunalabs.github.io/vizintent/#mappings/diagrams/architecture/architecture)

Trace how a paid order reaches the warehouse. Switch between **Compact** and **Presentation** using the same records. Choose **Expand** for a larger drawing, **Spec** to edit JSON or YAML, or **SVG** to save the current view. Use the arrows to browse all 54 examples. The **All diagrams** filter includes eight additional examples.

- [Sequence](https://triunalabs.github.io/vizintent/#mappings/diagrams/sequence/sequence) shows requests, queued work and responses across five participants.
- [Order dispatch](https://triunalabs.github.io/vizintent/#mappings/diagrams/process/process) labels transfers between teams. Uncheck **Output** to see a swimlane view.
- [Library data model](https://triunalabs.github.io/vizintent/#mappings/diagrams/er/er) and [UML classes](https://triunalabs.github.io/vizintent/#mappings/diagrams/uml-class/uml-class) preserve multiple attributes and methods for the same object.
- [Pickup board](https://triunalabs.github.io/vizintent/#mappings/diagrams/kanban/kanban) identifies blocked work, team limits and completed tasks.

```sh
npm install vizintent@0.18.0
```

```js
import { diagramExample, diagramTypes, specify, render, serialize } from 'vizintent'

const example = diagramExample('architecture')
const spec = specify(example)
const presentation = render(spec, example.rows)
const compact = render(spec, example.rows, {mode: 'compact'})
const yaml = serialize(spec, 'yaml')
console.log(diagramTypes().length) // 54
```

The gallery uses original synthetic records and drawings by Triuna Labs. The list of 54 types follows [Diagram Design](https://github.com/cathrynlavery/diagram-design) by Cathryn Lavery. See [attribution](ATTRIBUTION.md).

## Query Explorer in 0.14.0

[**Explore 1,000,000 orders →**](https://triunalabs.github.io/vizintent/#explorer/queries) · [Provider guide](docs/QUERY-PROVIDERS.md) · [Access and PII guide](docs/ACCESS-PLAN.md)

[![Query Explorer showing total sales for a million orders, a regional chart and the first 25 rows of 40,000 pages](https://raw.githubusercontent.com/TriunaLabs/vizintent/main/docs/query-explorer.png)](https://triunalabs.github.io/vizintent/#explorer/queries)

Choose **Online** and **Jul**, then set minimum revenue to **750**. The 22,566 matches earned **$56,499,816**. Drill into **West → Online → Audio** for 954 orders worth **$1,469,914**. Sort revenue high to low, page through the results and select an order. Switch on **Add 1s delay**, refresh and cancel to keep the last completed page. Open **Inspect request and result** to see the query, group summaries and a sample row.

The hosted demo generates synthetic orders in a browser worker. For real HTTP pagination and SQL aggregation over the same million orders, run the local demo on Node 22.13+ and open the URL it prints.

```sh
npm install vizintent@0.18.0
npx vizintent-query
```

To query your own endpoint, connect a session to a [server handler](docs/QUERY-PROVIDERS.md#serve-an-existing-database). The server computes count, sum, minimum, maximum and mean across every matching row, then returns one page and the next drill-down groups.

```js
import {createQuerySession, httpProvider} from 'vizintent/query'

const orders = createQuerySession(httpProvider({url: '/api/query'}))
const matches = await orders.update({
  filters: {channel: ['Online'], month: [7]},
  ranges: {revenue: {min: 750}},
  sort: {column: 'revenue', direction: 'desc'}
})
console.log(matches.matched, matches.aggregates.revenue.sum)
const page = await orders.page(2)
console.log(page.rows, page.groups)
```

The server owns the source, allowed columns and row scope. [Apply a policy](docs/ACCESS-PLAN.md) inside the resolver for each authenticated request. Chat, MCP and other tools require their own authorized inputs.

## Data Explorer in 0.13.0

[**Explore 50,000 sales accounts →**](https://triunalabs.github.io/vizintent/#explorer/data) · [Query API and examples](docs/DATA-EXPLORER.md) · [Demo source](playground/data.mjs)

[![Data Explorer showing monthly revenue against target, regional drill-down and a paginated account table with inline sparklines](https://raw.githubusercontent.com/TriunaLabs/vizintent/main/docs/data-explorer.png)](https://triunalabs.github.io/vizintent/#explorer/data)

**Try it** — Select **West → Oregon → Retail** in the bars, choose **Aug** on the line, set performance to **Below target** and enter **200** for minimum revenue. The 310 matching accounts earned **$252,197**. Sort by revenue, jump to another page, then open a name to see all twelve monthly readings. **Export CSV** includes every match in the current sort order.

The browser generates 50,000 synthetic records locally. Filters, totals and charts cover the entire matching population across all pages. The table renders only the requested slice. A month selection changes the reporting period while the inline sparklines retain the full year.

```sh
npm install vizintent@0.18.0
```

```js
import {createDataExplorer, renderDataTable} from 'vizintent/data-explorer'
import {sampleAccounts, accountConfig, months} from 'vizintent/examples/accounts'

const view = createDataExplorer(sampleAccounts(), accountConfig)
view.drill('West')
view.filter('status', ['Below target'])
view.sort('revenue', 'desc')
const page = view.page(2)

console.log(page.matched, page.sums.revenue, page.groups)
const html = renderDataTable(page, {
  key: 'id', detail: 'account', caption: 'West accounts below target',
  columns: [
    {field: 'account', label: 'Account', secondary: 'id'},
    {field: 'revenue', label: 'Revenue'},
    {series: months, label: 'Jan–Dec'}
  ]
})
```

The TypeScript controller supports search, facets, numeric ranges, hierarchical drill-down, page navigation, selection and saved queries. Use the [provider contract](docs/DATA-EXPLORER.md#query-providers) for your own backend. This example uses the in-memory provider. [Async sessions](docs/QUERY-PROVIDERS.md) support HTTP and SQLite.

## More playground examples

[**Review a visualization**](https://triunalabs.github.io/vizintent/#review) · [**Try a custom plugin**](https://triunalabs.github.io/vizintent/#plugins) · [**Explore all mappings**](https://triunalabs.github.io/vizintent/#mappings) · [**Pick from inputs**](https://triunalabs.github.io/vizintent/#sparklines/inputs/5) · [**Try charts**](https://triunalabs.github.io/vizintent/#charts/revenue/0) · [**Try diagrams**](https://triunalabs.github.io/vizintent/#diagrams/orders/0) · [**Try sparklines**](https://triunalabs.github.io/vizintent/#sparklines/orders/0) · [**Explore a missing-evidence case**](https://triunalabs.github.io/vizintent/#diagrams/logs/1)

[![VizIntent rendering three violin plots from the 90 sample observations](https://raw.githubusercontent.com/TriunaLabs/vizintent/main/docs/playground.png)](https://triunalabs.github.io/vizintent/#mappings/charts/samples/violin)

- **Charts** — Switch store revenue from *Trend over time* to *Share of total* and watch the monthly series become annual totals. Select an alternative to compare it with the top pick.
- **Diagrams** — Follow an order across teams, explore message sequences or inspect how components connect. Switch from observed paths to permitted paths to see when more evidence is needed.
- **Sparklines** — [Compare five stores over 21 days](https://triunalabs.github.io/vizintent/#sparklines/orders/0). Switch from *Spot the trend* to *Measure the gap* or *Find streaks* to see why the recommendation changes. Try [weekly signups with gaps](https://triunalabs.github.io/vizintent/#sparklines/signups/2) or [match results with ties](https://triunalabs.github.io/vizintent/#sparklines/matches/4).
- **Your own data** — Import CSV, TSV or a JSON array, or paste one process step per line. Confirm field roles and assumptions, inspect scoring details, then export SVG, PNG, Markdown, selector JSON or runnable JavaScript. The editor keeps imported data in the current tab.

## Connected chat in 0.12.0

[**Try connected chat →**](https://triunalabs.github.io/vizintent/#chat/connected) · [Run live Ollama and LAYA locally](docs/CONVERSATION.md) · [Use the TypeScript API](docs/CONVERSATION.md#use-the-npm-api)

Start with **“Which region generated the most revenue?”** Then choose **Monthly revenue → West only → Sparkline**. VizIntent filters the same 24 shop records, computes the totals and redraws the result at each turn. Open the plan to check the source fields and filter. Choose **VizIntent · npm** to chart live package sizes and file counts, or import your own table.

[![Local connected chat showing North leading at 95,700, the Ollama grouping plan and the LAYA choice of horizontal bars](https://raw.githubusercontent.com/TriunaLabs/vizintent/main/docs/connected.png)](https://triunalabs.github.io/vizintent/#chat/connected)

The screenshot shows live local inference. GitHub Pages replays six recorded Ollama plans and matching LAYA decisions for sample questions. Other prompts use guided rules. Both modes compute results from the loaded data. The local server runs new questions through your installed models.

```js
import {createConversation, tableSource, ollamaPlanner} from 'vizintent/conversation'

const chat = createConversation({
  sources: [tableSource('shop', [
    {region: 'North', revenue: 120}, {region: 'South', revenue: 95},
    {region: 'North', revenue: 30}
  ])],
  planner: ollamaPlanner({model: 'qwen2.5:7b'})
})
const turn = await chat.send('Compare total revenue by region.')
console.log(turn.text)
if (turn.status === 'rendered') console.log(turn.svg)
```

This example needs a running local Ollama model. Use `structuredPlanner` for another provider, `jsonSource` for a fixed endpoint or `vizintent/sqlite` for a read-only SQLite table on Node 22.13+. Register `consensusLaya(predict)` from `vizintent/ranking` to compare two presentations of the eligible choices. VizIntent keeps its deterministic pick on disagreement or ranking failure. The planner receives column names and types, your question and the previous turn. Keep sensitive values out of questions.

## Guided chat

[Try weekly orders](https://triunalabs.github.io/vizintent/#chat) · [Start with your data](https://triunalabs.github.io/vizintent/#chat/new) · [Run live LAYA locally](docs/CHAT.md)

Paste a table or a list of numbers, answer a follow-up and watch the visual change. Try **“Are we meeting our target?”**, send **14, 21, 16, 34, 29**, then answer **20**. Ask for a sparkline or change the bounds. Each chart explains its selection and can be downloaded as SVG or a JSON plan.

[![A chat about weekly orders showing the threshold line selected from three eligible visuals](https://raw.githubusercontent.com/TriunaLabs/vizintent/main/docs/chat.png)](https://triunalabs.github.io/vizintent/#chat)

GitHub Pages runs the rules on your data and replays LAYA only for matching recorded questions and candidate descriptions. The optional local Python server ranks new questions with LAYA. If the model changes its mind when the options are reversed, VizIntent falls back to its rules.

## Compare recommendations

[Open the ranking lab](https://triunalabs.github.io/vizintent/#rankings) · [Experiment guide](docs/RANKING.md) · [Ranking dataset](evaluations/ranking.json)

How much does the reader’s question change a recommendation? Compare 309 questions across 85 groups of chart, diagram and sparkline inputs. Pick a case, inspect both rendered visuals, switch the order shown to LAYA or hide the engine names and export your preferences.

[![Ranking lab comparing a doughnut chart and a treemap for the same category counts](https://raw.githubusercontent.com/TriunaLabs/vizintent/main/docs/rankings.png)](https://triunalabs.github.io/vizintent/#rankings/r047)

The experiment uses two **recorded local LAYA runs**. In the original order LAYA matched 161 of 309 synthetic targets. Rules matched 85. Each group assigns one question to each eligible visual, so a fixed ranking gets one match per group by construction. LAYA also sees the question. Reversing the options changed 133 first picks. These results measure agreement with authored targets. Human preferences still need testing. The deterministic engine remains the default.

```sh
npx vizintent-eval --compare deterministic,laya
npx vizintent-eval --compare deterministic,laya --split holdout --markdown
npx vizintent-eval --compare deterministic,laya --family sparklines --reverse --json
```

Try a [diagram](https://triunalabs.github.io/vizintent/#rankings/r237) or [sparkline](https://triunalabs.github.io/vizintent/#rankings/r274) comparison. The [ranking plugin contract](docs/RANKING.md) supports local models and custom rankers. Plugins can reorder eligible visuals. Missing evidence, explicit preferences, invalid rankings, timeouts and abstentions preserve the rules’ decision. No model download or Python installation is needed for replay.

## Explore the mappings

[**Browse the full catalog**](https://triunalabs.github.io/vizintent/#mappings) · [Every example and visual](docs/MAPPINGS.md) · [Download the JSON](https://triunalabs.github.io/vizintent/mappings.json)

Search by visual, field or data shape. The explorer offers **291 mappings across 97 examples**. It covers the six data families and 39 chart gallery entries in [From Data to Viz](https://www.data-to-viz.com/) by Yan Holtz and Conor Healy and all 54 types in [Diagram Design](https://github.com/cathrynlavery/diagram-design) by Cathryn Lavery. See [credits and licenses](ATTRIBUTION.md).

- [Repeated measurements](https://triunalabs.github.io/vizintent/#mappings/charts/samples/violin) — Compare violin, box and ridgeline plots. Clear **Region** to examine one pooled distribution.
- [Geographic rates and totals](https://triunalabs.github.io/vizintent/#mappings/charts/regions/choropleth) — Clear **Rate** to explore a cartogram. Remove the boundary assumption to see which options still work.
- [Process handoffs](https://triunalabs.github.io/vizintent/#mappings/diagrams/process/process) — Remove **Output**, then **Owner**, to go from a process diagram to swimlanes to ordered steps.
- [Schedule dependencies](https://triunalabs.github.io/vizintent/#mappings/diagrams/schedule-network/schedule-network) — Remove **Days** to keep the prerequisite graph without implying a critical path.

**All 291 mappings run through the npm decision engine.** Check or clear fields to rerank the eligible visuals. The playground draws the selected visual from its mapped data and shows the reasoning, assumptions and sample rows. Download **SVG** for the graphic or **JSON** for the decision, including a replayable `request`. The numbers above count individual combinations of a shape and a visual. A chart such as a heatmap can fit several shapes.

## Install

Use Node.js 20.19 or later. Install the [npm package](https://www.npmjs.com/package/vizintent) in your project.

```sh
npm install vizintent@0.18.0
npx vizintent --vocabulary
npx vizintent-eval
```

Version 0.18.0 installs one runtime dependency, Zod. The rendering, document parsing and MCP libraries ship in separate [bundles with license notices](runtime/NOTICES.txt). The selection-only entry point `vizintent/core` skips those bundles. The original agent cases load through `vizintent/evals`. The ranking benchmark loads separately through `vizintent/benchmarks`.

Save this example as `pick.mjs` and run `node pick.mjs`.

```js
import { recommend } from 'vizintent'

const result = recommend({
  family: 'sparklines',
  rows: [
    { time: 1, value: 48, low: 40, high: 60, target: 50 },
    { time: 2, value: 63, low: 40, high: 60, target: 50 }
  ]
})

console.log(result.recommendation?.id)  // spark-range-band
console.log(result.alternatives[0]?.id) // spark-target-line
console.log(result.basis)
```

To install directly from this repository, use `npm install github:TriunaLabs/vizintent`.

[![Calculated critical path and task slack for the schedule network](https://raw.githubusercontent.com/TriunaLabs/vizintent/main/docs/schedule-network.png)](https://triunalabs.github.io/vizintent/#mappings/diagrams/schedule-network/schedule-network)

## Evaluate an agent

[Open the evaluation playground](https://triunalabs.github.io/vizintent/#evals) · [Evaluation guide](docs/EVALUATIONS.md) · [Three agent skills](#agent-skills)

Would your agent ask for an approval policy before treating observed transitions as rules? Can it distinguish a sales target from a range, or flag a missing SVG description? Test 40 synthetic cases covering 16 selection decisions, 12 authoring requests and 12 reviews.

[![Evaluation playground showing an SVG of monthly orders against a target and the checks for each binding](https://raw.githubusercontent.com/TriunaLabs/vizintent/main/docs/evaluations.png)](https://triunalabs.github.io/vizintent/#evals)

Try changing `target` from `plan` to `orders` in **Try an answer**. The field check shows exactly what changed. **Score answers** accepts a batch of your own agent’s responses. The default reference replay exercises the tools with curated inputs. Only submitted answers measure your agent.

```sh
npx vizintent-eval --split development
npx vizintent-eval --prompts --split holdout > prompts.json
npx vizintent-eval --schema > answer.schema.json
```

Collect one structured response per prompt in an object keyed by ID. Run `npx vizintent-eval --answers answers.json --split holdout --json` to score it. The [guide](docs/EVALUATIONS.md) covers TypeScript, example answers, missing submissions and the limits of automated grading.

## Connect an AI agent

[Try the agent tools](https://triunalabs.github.io/vizintent/#agents) · [MCP and function calling guide](docs/AGENTS.md) · [Portable skill](skills/vizintent/SKILL.md)

[![Agent tools playground showing the request for monthly orders, a line chart and its field bindings](https://raw.githubusercontent.com/TriunaLabs/vizintent/main/docs/agent.png)](https://triunalabs.github.io/vizintent/#agents)

Try **Monthly orders**, edit a value and select **Run tool**. Inspect the JSON result, MCP call and schema. Choose **Create plan** to continue through validation, linting, accessibility and SVG rendering. Try **Missing evidence** to see when the agent should ask a question. The browser runs the same handlers locally with no model or API key.

For clients that accept `mcpServers`, add this entry to your existing configuration. It starts a local stdio server.

```json
{
  "mcpServers": {
    "vizintent": {
      "command": "npx",
      "args": ["-y", "--package=vizintent@0.18.0", "vizintent-mcp"]
    }
  }
}
```

> Compare these readings with their targets. Use VizIntent to explain the strongest visual, check accessibility and render an SVG.

The server offers nine tools, two prompts and two schema resources. For sensitive datasets, send field bindings and a profile. Review what your agent client shares with its provider.

You can also call the tools directly from JavaScript or TypeScript.

```js
import { callTool, functionTools } from 'vizintent/agent'

const tools = functionTools() // JSON Schema definitions for your agent
const args = {
  family: 'sparklines',
  data: [{ time: 1, value: 45, target: 50 }, { time: 2, value: 56, target: 50 }]
}
const result = callTool('vizintent_recommend', args)
if (result.status === 'recommended') {
  const { spec } = callTool('vizintent_specify', args)
  const { content } = callTool('vizintent_render', { spec, data: args.data })
  console.log(spec.visualization.id, content.slice(0, 4)) // spark-target-line <svg
} else {
  console.log(result.question)
}
```

## Interactive Explorer plugins

**Interactive views** · [Open the event explorer](https://triunalabs.github.io/vizintent/#explorer) · [Plugin contract and motion hooks](docs/EXPLORERS.md) · [View state schema](explorer.schema.json)

[![Service event explorer showing a seven-day timeline, filters, team drill-down buttons and a selected release](https://raw.githubusercontent.com/TriunaLabs/vizintent/main/docs/explorer.png)](https://triunalabs.github.io/vizintent/#explorer)

Try **Incident** alone to narrow 55 fictional events down to 17. Choose **Payments** to see three incidents, drill into a service, then select a mark or log entry for details. Use **Data** to paste a local event log. The timeline uses a different shape for each event type and respects reduced-motion settings.

```js
import { createVizIntent } from 'vizintent'
import { eventExplorer, eventRequest } from 'vizintent/examples/events'

const app = createVizIntent()
app.registerExplorer(eventExplorer)
const plan = app.specify(eventRequest)
const session = app.explore(plan, eventRequest.data)
session.filter('type', ['Incident'])
const payments = session.drill('Payments')
console.log(payments.groups) // services and their counts
session.select(payments.keys[0])
const view = JSON.stringify(session.save())
const html = session.render({ format: 'html' })

// Replay the view in another session with the same plugin and rows.
const replay = app.explore(app.parseSpec(app.serialize(plan)), eventRequest.data)
replay.restore(JSON.parse(view))
console.log(replay.render({ format: 'html' }) === html) // true
```

Keep the **plan**, **view state** and **records** separate. Plans carry field bindings and capabilities. Saved views contain filters, search text, drill path and selection, which can be sensitive. HTML includes the filtered data table. SVG and HTML exports are static. Your app controls interaction and animation through the session hooks.

## Review a visualization or add a plugin

**Quality checks and plugins** · [Live review](https://triunalabs.github.io/vizintent/#review) · [Goal Bars demo](https://triunalabs.github.io/vizintent/#plugins) · [API and rule guide](docs/QUALITY.md)

[![Review the Goal Bars plugin, change a goal and inspect accessibility findings](https://raw.githubusercontent.com/TriunaLabs/vizintent/main/docs/review.png)](https://triunalabs.github.io/vizintent/#plugins)

Select **Review** on a chart, sparkline or diagram. Try low contrast, enable the JSON row limit, then download the findings. In **Goal Bars plugin**, clear **Include the Goal field** to see the built-in column chart take over.

```js
import { specify, lint, checkAccessibility } from 'vizintent'

const data = [{ time: 1, value: 38 }, { time: 2, value: 51 }]
const spec = specify({ family: 'charts', data })
const report = lint(spec, data)
console.log(report.summary, report.findings)
console.log(checkAccessibility(spec, data, {
  contrast: [{ foreground: '#777777', background: '#fff', role: 'text' }]
}).contrast) // Below the threshold for normal text
```

`lint` checks the plan, data and rendered HTML with its SVG. `checkAccessibility` focuses on accessible names, descriptions, HTML structure and supplied contrast pairs. Reports separate errors, warnings and human review. A clean automated result cannot establish WCAG conformance. [Read the coverage and limits](docs/QUALITY.md).

```sh
npx vizintent --lint node_modules/vizintent/examples/monitor.json
npx vizintent --wcag plan.yml records.json
npx vizintent --lint plan.yml records.json --rules=team.json --strict
```

Create an isolated registry for your application. Preferences apply only to eligible visuals. Use the same registry to validate, serialize, parse, review and render plugin plans.

```js
import { createVizIntent } from 'vizintent'
import { goalBars, goalRequest } from 'vizintent/examples/goal-bars'

const app = createVizIntent()
app.registerVisualization(goalBars)
app.registerPreference({
  id: 'team.goals', family: 'charts', prefer: goalBars.id,
  reason: 'Compare each store with its own goal.'
})
const plan = app.specify(goalRequest)
const rows = goalRequest.data
console.log(plan.visualization.id) // team.goal-bars
console.log(app.lint(plan, rows).summary)
const svg = app.render(plan, rows)
```

See the [complete plugin](examples/goal-bars.mjs) and [example JSON policy](examples/policies/report.json). Plugin code runs locally and must be trusted. Portable plans contain the plugin ID and version. The built-in selector and all 291 mappings work without registration.

## Render your data as SVG or HTML

Version **0.6.0** adds local rendering for charts, sparklines, diagrams and the 291 mapping rules. It runs in Node without a browser. The [spec editor](https://triunalabs.github.io/vizintent/#studio) uses the same renderer.

[![Editing YAML, previewing a chart and reviewing its accessible description](https://raw.githubusercontent.com/TriunaLabs/vizintent/main/docs/spec-editor.png)](https://triunalabs.github.io/vizintent/#studio)

Save this as `report.mjs` and run `node report.mjs` after installing VizIntent.

```js
import { writeFileSync } from 'node:fs'
import { specify, serialize, parseSpec, render, visualize } from 'vizintent'

const data = [
  { stage: 'Receive', team: 'Sales', position: 1 },
  { stage: 'Pack', team: 'Warehouse', position: 2 },
  { stage: 'Ship', team: 'Delivery', position: 3 }
]
const request = {
  family: 'diagrams',
  title: 'Order fulfillment',
  fields: { step: 'stage', owner: 'team', order: 'position' }
}
const plan = specify({ ...request, data })
const yaml = serialize(plan, 'yaml')
writeFileSync('order.yml', yaml)
writeFileSync('order.svg', render(parseSpec(yaml), data))
writeFileSync('order.html', visualize({ ...request, data, output: 'html' }))
```

Use `visualize({ ...request, data, output })` for a single call. Choose `spec` for a typed object, `json` or `yaml` for portable text, or `svg` or `html` for the finished graphic. A metadata-only plan can be rendered later with `render(plan, data, {format:'html'})`. Rendering validates the selected visual against the records and fails if its requirements no longer hold.

SVG includes a title and description. Standalone HTML has a figure, caption and expandable data table. **HTML contains data values.** Check the file before sharing. JSON and YAML plans keep rows separate. The playground processes imported data in your browser. Select **Import** to map new columns or **Spec → Data** to replace rows with the same columns.

```sh
npx vizintent --svg node_modules/vizintent/examples/monitor.json > monitor.svg
npx vizintent --html node_modules/vizintent/examples/monitor.json > monitor.html
npx vizintent --html plan.yml records.json > report.html
```

Use finite numeric measures and numeric or ISO dates for time roles. Prepare one observation per point at the intended grain. Some layouts require complete grids, hierarchies or series. Regional boundary examples support WA, OR, CA and NV. See [rendering constraints](SPEC.md) for details.

## Profile data and create a portable spec

Version 0.5.0 introduces a typed request, [JSON Schema](schema.json) and JSON/YAML round trips. Use the same API for charts, sparklines, diagrams and the full mapping catalog. The spec contains field bindings, layout, accessible descriptions, the selection rationale and its caveats. Raw records stay separate.

```ts
import { profile, specify, serialize, parseSpec, validate } from 'vizintent'

interface Reading { day: string; orders: number; goal: number }
const data: Reading[] = [
  { day: '2026-04-01', orders: 44, goal: 52 },
  { day: '2026-04-02', orders: 51, goal: 52 },
  { day: '2026-04-03', orders: 56, goal: 52 }
]
const request = {
  family: 'sparklines',
  fields: { time: 'day', value: 'orders', target: 'goal' },
  title: 'Daily orders against target'
} as const

const plan = specify<Reading>({ ...request, data })
const yaml = serialize(plan, 'yaml')
const restored = parseSpec(yaml)
console.log(restored.visualization.id) // spark-target-line
console.log(validate(restored, data).valid) // true
console.log(serialize(plan, 'json'))
```

Use TypeScript 5.5+ for column autocomplete and numeric role checks. With a typed row, a misspelling like `ordres` or assigning `day` to `target` fails at compile time. Plain JavaScript can omit the interface, type arguments and `as const`.

### Accessible descriptions before the data arrives

```ts
const metadata = specify<Reading>({
  ...request,
  profile: { timeCount: 3 },
  accessibility: {
    shortDescription: 'Daily orders and goal',
    longDescription: 'Orders by day. The dashed line shows the daily goal.'
  }
})
console.log(metadata.data.mode) // metadata
console.log(metadata.accessibility)
console.log(profile(data)) // column types, missing and distinct counts, ranges and means
```

Omit the overrides to generate descriptions from the roles. With metadata alone, VizIntent describes the intended comparison. A reviewer should check the actual takeaway, labels, units and text equivalent when data arrives. See [W3C guidance for complex images](https://www.w3.org/WAI/tutorials/images/complex/). Generated text alone cannot guarantee WCAG conformance.

```sh
npx vizintent --profile records.json
npx vizintent --spec node_modules/vizintent/examples/monitor.json
npx vizintent --yaml node_modules/vizintent/examples/monitor.json > plan.yml
npx vizintent --validate plan.yml
```

Use an array of flat records for `--profile` and a selection request for `--spec` or `--yaml`. Validate AI-generated plans with `validate(plan, rows)` before use. The [specification](SPEC.md) documents the format and constraints.

## Use the 291 mappings

The mapping API is available in **vizintent 0.4.0**. The existing `family` and `intent` calls continue to work.

```js
import { mappingCatalog, mappingExample, recommend } from 'vizintent'

console.log(mappingCatalog().length) // 291
const sample = mappingExample('diagrams/process')
console.log(recommend(sample).recommendation.id) // process
delete sample.fields.output
console.log(recommend(sample).recommendation.id) // swimlane
delete sample.fields.owner
console.log(recommend(sample).recommendation.id) // steps
```

For your own data, name a shape and map its roles onto your columns. The selector checks the values and uses only the assumptions you supply.

```js
import { recommend } from 'vizintent'

const result = recommend({
  mapping: 'charts/three',
  rows: [
    { hours: 2, cost: 35, units: 42 },
    { hours: 6, cost: 85, units: 90 },
    { hours: 4, cost: 58, units: 35 }
  ],
  fields: { x: 'hours', y: 'cost', size: 'units' },
  facts: ['volume']
})

console.log(result.recommendation.key) // charts/three/bubble
console.log(result.recommendation.mapping)
console.log(result.exclusions)
```

Use `mapping: 'auto'` to search across shapes by matching role names. Add `family: 'charts'` or `family: 'diagrams'` to narrow that search. `mappingFacts()` lists supported assumptions. A candidate must pass all required fields, facts and value checks. Eligible options rank by number of requirements met, with ties resolved in catalog order. Use `prefer` for an eligible alternative.

### Try it from the CLI

```sh
npx vizintent --mappings
npx vizintent --example=charts/samples | npx vizintent -
npx vizintent --example=diagrams/schedule-network | npx vizintent -
```

For a JSON selection downloaded from Mappings, call `recommend(download.request)`. The [complete index](docs/MAPPINGS.md) links to every live example. Use `render(specify(download.request), download.request.rows)` to reproduce the visual locally. For a new dataset, update the field bindings and supply your own rows.

## Pick from inputs

Choose **Pick from inputs** and a starting example. Check or clear a field to update the preview and rankings immediately. **Data meaning** lets you confirm facts the values alone can’t establish, such as whether categories are parts of a whole. **Reset** restores the starting selection.

- [Charts](https://triunalabs.github.io/vizintent/#charts/inputs/3) — Clear **Series**. The 40 cells of the heatmap become eight bars, one total per request type.
- [Sparklines](https://triunalabs.github.io/vizintent/#sparklines/inputs/0) — Check **Target**, then **Standard deviation**. Compare the target line with the band showing variation around the mean. Try [the same references on a chart](https://triunalabs.github.io/vizintent/#charts/monitor/5).
- [Diagrams](https://triunalabs.github.io/vizintent/#diagrams/inputs/0) — Check **Owner** to organize the steps into swimlanes. Add **Start** and **End** to see a Gantt chart.

Expand **Data shape** to inspect the selected fields, types, distinct counts, missing values and ranges. **Why this fits** explains how the data supports the selected visual. If a required field is missing, the preview tells you what to add. Copy the URL to share a built-in example with your checkboxes selected. Imported data stays in the current tab.

In the package, use `family` to let VizIntent select a goal or `intent` if you already know the reader’s question. Both paths use the same scoring rules.

| With these inputs | The examples select |
| --- | --- |
| Eight request types and a count | Horizontal bar chart |
| Five stages known to be parts of a whole | Donut |
| Month and count | Line |
| Request type, stage and count | Heatmap |
| Month, source and count, with confirmed parts | Stacked area |
| The same monthly series without confirmed parts | Multiple lines |
| Time and value, then a target | Line → target line |
| Warning and critical cutoffs | Threshold line |
| Low and high limits | Range band |
| Mean and standard deviation | Mean ± one standard deviation |
| Ordered steps, then owners, then dates | Process → swimlane → Gantt |
| Endpoints, then ordered and labeled messages | Network → sequence diagram |

When all references are available, the default order is supplied range, thresholds, standard deviation, then target. Use `limit: 4` to see all four. Each recommendation shows one reference set. The scores are design choices. A standard deviation describes spread, and a target describes a goal.

Run the [31 tested examples](examples/decisions.mjs) from an installed package.

```sh
node node_modules/vizintent/examples/check-decisions.mjs
npx vizintent node_modules/vizintent/examples/monitor.json
npx vizintent node_modules/vizintent/examples/matrix.json
npx vizintent node_modules/vizintent/examples/messages.json
```

## Library and skills

VizIntent is a TypeScript library, CLI, MCP server and set of portable agent skills. It ranks visual options, explains its choices and maps fields to visual elements. It can also recommend a table, a sentence, or a question that needs answering first.

The original intent catalog contains **24 charts, 17 diagrams, 9 sparklines, 2 text alternatives and 36 intents**. The mapping catalog adds **291 selection rules for 97 data shapes and examples**. The selector-only entry point `vizintent/core` has no runtime imports outside the package. The spec API uses [Zod](https://zod.dev/) and [YAML](https://eemeli.org/yaml/).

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

## A sparkline for each question

[![The sparkline menu comparing five stores with daily order goals](https://raw.githubusercontent.com/TriunaLabs/vizintent/main/docs/sparklines.png)](https://triunalabs.github.io/vizintent/#sparklines/orders/3)

Use the [sparkline example](examples/sparklines.json) to try each intent on the same store data. For a row of compact visuals, map time, value and optionally series. Map a numeric target in the same units for the last three questions.

| Question | Intent | Default for this example |
| --- | --- | --- |
| Which way are orders moving? | `spark-trend` | Line sparkline |
| How many orders came in each day? | `spark-volume` | Column sparkline |
| When did orders cross the goal? | `spark-target` | Target line |
| How far did we miss or beat the goal? | `spark-deviation` | Deviation bars |
| How long is the current run above or below goal? | `spark-streak` | Win/loss marks |

An area sparkline is another option for nonnegative, additive quantities. Keep the shared scale to compare magnitudes. Use per-row scales to inspect changes within each store.

## Choose by reader intent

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

Field inference is deliberately narrow. Supply explicit roles for multiple measures, numeric IDs, joins and diagrams. The library works locally, performs no network requests and expects records at the intended level of aggregation.

## Command line

After installing the package, use `npx vizintent request.json` or pipe a JSON request into `npx vizintent -`. From a repository checkout, try these commands directly.

```sh
node skills/vizintent/scripts/cli.mjs examples/branches.json
node skills/vizintent/scripts/cli.mjs examples/sparklines.json
node skills/vizintent/scripts/cli.mjs examples/transitions.json
node skills/vizintent/scripts/cli.mjs examples/ambiguous.json
node skills/vizintent/scripts/cli.mjs --vocabulary
node skills/vizintent/scripts/cli.mjs --catalog
```

## Agent skills

| Skill | When to use it | Example request |
| --- | --- | --- |
| [vizintent](skills/vizintent/SKILL.md) | Choose a visual, explain alternatives or ask for evidence | “Should I use a sequence diagram or a swimlane to show who owns each step?” |
| [vizintent-author](skills/vizintent-author/SKILL.md) | Produce a portable plan, accessible description or graphic | “Render monthly orders and the target as an SVG, with a text description.” |
| [vizintent-review](skills/vizintent-review/SKILL.md) | Audit a plan or graphic and prioritize fixes | “Check the chart’s bindings, contrast and accessible name before release.” |

Install the skills you want with a compatible client, or copy the corresponding folders under [skills](skills) into your host’s skills directory. Keep each folder intact.

```sh
npx skills add TriunaLabs/vizintent --skill vizintent
npx skills add TriunaLabs/vizintent --skill vizintent-author
npx skills add TriunaLabs/vizintent --skill vizintent-review
```

The skills guide the agent. [Connect the MCP server](docs/AGENTS.md) or use the CLI to execute deterministic checks and generate artifacts. Installing the npm package alone leaves your host's skill configuration unchanged.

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

The [specification](SPEC.md) describes the input contract, scoring and contribution process. Commit the generated catalog, bundles, scripts and type declarations with rule changes so a copied skill is runnable. CI rebuilds them, exercises the package and checks for drift.

### Run the playground locally

```sh
npm ci --prefix playground
npm run dev --prefix playground
```

Open `http://127.0.0.1:4185/`. Run `npm run build --prefix playground` to build the static site under `playground/dist`. GitHub Actions deploys that folder to Pages after the library checks pass on main.

The playground bundles [D3](https://d3js.org/), [d3-sankey](https://github.com/d3/d3-sankey), [Dagre](https://github.com/dagrejs/dagre), [US Atlas](https://github.com/topojson/us-atlas), [TopoJSON Client](https://github.com/topojson/topojson-client) and [DM Sans](https://github.com/googlefonts/dm-fonts). The npm renderer shares these drawing libraries with the playground. The font is specific to the demo. View the [bundled licenses](https://triunalabs.github.io/vizintent/third-party.txt) and [font license](https://triunalabs.github.io/vizintent/dm-sans-license.txt).

## Credit

VizIntent draws on [From Data to Viz](https://www.data-to-viz.com/) by **Yan Holtz and Conor Healy**, the [D3 Graph Gallery](https://d3-graph-gallery.com/) by **Yan Holtz**, and [Diagram Design](https://github.com/cathrynlavery/diagram-design) by **Cathryn Lavery**. Sparkline references include **Edward Tufte** and **Microsoft**. See [attribution and license notices](ATTRIBUTION.md) for the source of each contribution.

Released under the [MIT license](LICENSE) by Triuna Labs.
