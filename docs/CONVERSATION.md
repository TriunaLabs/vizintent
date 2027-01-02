# Connected conversations in VizIntent 0.12

[Try connected chat](https://triunalabs.github.io/vizintent/#chat/connected) · [Guided chat](https://triunalabs.github.io/vizintent/#chat) · [Ranking experiments](https://github.com/TriunaLabs/vizintent/blob/main/docs/RANKING.md)

A reader asks a question. The host selects a registered data source. A planner selects an operation using the columns and the previous turn. VizIntent checks the plan, filters, groups, computes an answer and decides which visuals qualify. A ranking plugin can reorder those choices. The selected visual is validated again before rendering.

## Run the demo

The shop example loads 24 synthetic records with one observation per region and month. Follow this sequence.

| Ask | Check |
| --- | --- |
| Which region generated the most revenue? | North leads with 95,700. LAYA chose horizontal bars in both presentations. |
| Show total revenue by month. | Six monthly totals run from 43,200 to 65,900. |
| Only include the West region. | Six rows match. Revenue starts at 9,200 and ends at 16,600. |
| Use a sparkline for that trend. | The filter stays in place. The recorded votes disagree, so the rules choose the sparkline. |

Open the operation under a chart to see the source schema and plan. **View data** shows the projected rows used to render it. **SVG** downloads the image. **JSON** downloads the visualization specification. Click an earlier result to view its snapshot. Follow-ups still refer to the latest turn.

Choose **VizIntent · npm** to request public release metadata from the npm registry. Compare unpacked kilobytes and file counts across stable releases. **Refresh** reads the current source again and repeats the latest question. Imported tables are in-memory snapshots. To update one, import a replacement.

GitHub Pages replays six recorded Qwen plans for matching shop questions and context. It recomputes every answer and visual from the loaded rows. A LAYA recording is used only for the matching plan and choice payload. Other questions use a small, English-language guided parser. This parser can miss qualifiers, so inspect the operation before using a result. The labels identify the planner and the final selector separately.

### Use live models locally

From the repository checkout, install the [tested LAYA environment and English checkpoint](https://github.com/TriunaLabs/vizintent/blob/main/docs/RANKING.md). The recordings use LAYA 0.3.11. Run Ollama locally with an installed Qwen 2.5 7B model. Replace the checkpoint directory with your own local snapshot.

```sh
npm ci
npm ci --prefix playground
npm run build --prefix playground
python playground/chat_server.py --checkpoint /path/to/checkpoint --ollama qwen2.5:7b --port 4187
```

Open `http://127.0.0.1:4187/#chat/connected`. The local server accepts same-origin requests, sends structured planning requests to Ollama on loopback port 11434 and presents eligible visual descriptions to LAYA in two orders. The demo uses CPU inference for Ollama. Add `--device cuda` to use CUDA for LAYA. The server exits after 30 idle minutes or Ctrl+C. The local planner can take a minute on the first turn. Leave out `--ollama` for live ranking with replay and guided planning.

To regenerate the public sample decisions, run the following with the local server still running. Inspect the output before updating the checked-in recordings. Model tags can change. Some questions can produce invalid plans.

```sh
node playground/record-plans.mjs plans.json
node playground/record-connected.mjs plans.json 4187
```

## Use the npm API

```sh
npm install vizintent@0.12.0
```

```js
import {createConversation, tableSource, ollamaPlanner} from 'vizintent/conversation'

const chat = createConversation({
  sources: [tableSource('sales', [
    {region: 'West', revenue: 80, orders: 6},
    {region: 'East', revenue: 50, orders: 4},
    {region: 'West', revenue: 30, orders: 2}
  ])],
  planner: ollamaPlanner({model: 'qwen2.5:7b'})
})
const first = await chat.send('Compare total revenue by region.')
console.log(first.text)
const second = await chat.send('Use total orders instead.')
if (second.status === 'rendered') {
  console.log(second.plan, second.spec, second.engine)
  console.log(second.svg)
}
chat.reset()
```

The built-in adapter uses [Ollama structured outputs](https://docs.ollama.com/capabilities/structured-outputs). It defaults to `http://127.0.0.1:11434/api/chat`. Only loopback HTTP chat endpoints are supported by this adapter. For other providers implement `structuredPlanner(async ({messages, format}, signal) => ...)` on your server. Supply the messages and JSON Schema to your provider, and return its decoded object or JSON string. Keep credentials in the host. You can also implement `ConversationPlanner` directly for a constrained UI or tests. TypeScript exposes `ConversationContext`, `ConversationPlan`, `ConversationOptions`, `ConversationSource` and `ConversationTurn`.

### Connect other data

```js
import {createConversation, jsonSource, ollamaPlanner} from 'vizintent/conversation'
import {sqliteSource} from 'vizintent/sqlite'

const sources = [
  jsonSource({
    id: 'releases', url: 'https://registry.npmjs.org/vizintent',
    select: data => Object.entries(data.versions)
      .filter(([, p]) => Number.isFinite(p.dist.fileCount))
      .map(([version, p]) => ({version, files: p.dist.fileCount}))
  }),
  sqliteSource({
    id: 'sales', file: './report.db', table: 'monthly_sales',
    columns: ['date', 'region', 'revenue']
  })
]
const chat = createConversation({sources, planner: ollamaPlanner({model: 'qwen2.5:7b'})})
const result = await chat.send('Compare files by version.', {source: 'releases', refresh: true})
console.log(result.text)
```

- `jsonSource` issues a GET to a host-configured HTTPS or loopback URL. It rejects redirects and stops reading after 2 MB. Use `headers` only in trusted server code. `select` is a trusted projection. Let the user choose a source ID from a permitted list.
- `sqliteSource` uses the built-in Node SQLite module on Node 22.13+ and a read-only handle. Specify simple table and column identifiers. Prepare a reporting view for joins or access limits. The connector rejects more than 500 rows. Use a trusted, bounded database because the read is synchronous.
- For an application database, register `{id, label, read: async signal => rows}`. Authorize the reader and project permitted columns **before** returning data. A single conversation belongs to one reader and permission scope. Reset it on logout or an access change.
- A successful turn caches one source snapshot. A source change starts a fresh context. A failed read leaves the previous successful turn intact. Pass a source ID explicitly when switching. Use `refresh: true` to reread. There is no polling or persistence. Concurrent sends are rejected. Reset cancels a pending turn.
- The default turn budget is 90 seconds. The ranker gets up to 12 seconds within that budget. Use `timeoutMs` and `rankingTimeoutMs` to tune these. Respect the abort signal in custom sources and planners.

### Planning and ranking

A complete plan uses all eight keys. Use empty strings for unused fields.

```json
{"view":"trend","dimension":"date","measure":"revenue","aggregate":"sum","filterColumn":"region","operator":"eq","value":"West","clarify":""}
```

| Field | Contract |
| --- | --- |
| view | compare, rank, trend, monitor, sparkline, distribution, relationship, steps, handoffs, connections or clarify |
| dimension, measure | Exact source fields. Use X and Y for a relationship, step and owner for handoffs, or source and destination for connections. Steps follow numeric order or input order. |
| aggregate | none, sum, mean or count. Count counts rows. Sum and mean ignore missing numeric cells. An all-missing group stays missing. |
| filterColumn, operator, value | One filter applied before grouping. Use none, eq, gt, gte, lt or lte. Text equality ignores case. Include the literal in your question or reuse the previous filter. |
| clarify | A short question when more information is needed. |

Groups use **exact field values**. For calendar bucketing, precompute the desired period in the connector. Monitoring recognizes target, threshold, critical, low, high and stdDev columns. No joins, free-form calculations, generated code or model-authored queries are executed.

The deterministic selector works without a ranking service. For live LAYA, pass a prediction function that takes the question and the choice object and returns the answer for that object.

```js
import {consensusLaya} from 'vizintent/ranking'

export function withLaya(options, predict) {
  return {...options, ranker: consensusLaya(predict)}
}
```

Use the LAYA answer for the `visual` key from `agent.predict(question, {"visual": choice})["answers"]["visual"]`. The adapter validates probabilities, reverses the option order and compares the winning visual. A single candidate skips the model. Review requests, disagreement, invalid rankings, errors and ranker timeouts preserve deterministic order. Use `laya(predict)` when your bridge already checks both orders, as the local demo does. Predictions are experimental. See the [benchmark and order-sensitivity results](https://github.com/TriunaLabs/vizintent/blob/main/docs/RANKING.md).

The planner sees the user question, column names and types, and one previous turn. The ranker sees only the question and eligible descriptions. Questions, names and filter values can themselves be sensitive. The host receives projected rows and rendered values. Treat planner output as untrusted plain text. Show the operation to the reader and review it before relying on the result. The validator rejects unknown properties and incompatible fields. A valid plan can still misinterpret intent. A `needs-input` turn returns a clarification. Malformed responses, source failures and timeouts reject the promise.

Use 1–500 flat rows, up to 24 columns and at most one million combined characters across field names and values. Column names are limited to 80 characters and string cells to 1,000. Questions are limited to 600 characters. Keep the local demo on loopback. No model weights, server credentials or Python runtime are bundled in npm.
