# Explorer plugin guide

For paginated records, inline sparklines and linked sales charts, see [Data Explorer](DATA-EXPLORER.md).

[Open the playground](https://triunalabs.github.io/vizintent/#explorer) · [Example source](../src/events.mts) · [Plan schema](../schema.json) · [State schema](../explorer.schema.json)

An Explorer is a visualization plugin with a typed interaction contract. The host owns the records and UI. The engine checks the bindings, computes the visible rows, handles selection and emits changes. It runs synchronously in Node or a browser.

## Try the service log

The sample contains 55 fictional service events across four teams. Try filtering to incidents, opening a team and selecting a service. The timeline shows only UTC dates that have matches. Marks are ordered within each date. Equal spacing does not imply equal time between events. Circles indicate releases, squares indicate incidents and crosses indicate maintenance. Use the log for the exact start time.

Use **Data** to paste up to 500 local records in the demo, formatted as CSV, TSV or a JSON array. Use a unique text ID, an ISO date or timestamp with offset, a team, a service, one of the three supported event types, a title and nonnegative minutes. A CSV example follows.

```csv
id,time,team,service,type,title,minutes
e1,2026-05-12T09:20Z,Web,Search,Incident,Delayed results,28
e2,2026-05-12T13:00Z,Web,Search,Release,Updated indexing,10
e3,2026-05-13T08:00Z,Web,Checkout,Maintenance,Database restart,5
```

The demo processes pasted records in the current tab. Download the saved state with **View state → Save view JSON**. Reopen **View state** and paste a saved view to restore it after loading the corresponding data. The demo accepts the subset of views represented by its controls, including whole UTC days and a minimum duration. The library also supports arbitrary inclusive bounds.

## Register an Explorer

Install `vizintent@0.8.0`. Register trusted code on one engine. The example module is an optional import. The following TypeScript example adapts it to local field names and different search fields.

```ts
import { createVizIntent, type ExplorerPlugin } from 'vizintent'
import { eventExplorer } from 'vizintent/examples/events'

const incidents: ExplorerPlugin = {
  ...eventExplorer,
  id: 'example.operations',
  version: '1.0.0',
  explorer: {
    key: 'id',
    levels: ['team', 'service'],
    facets: ['team', 'type'],
    ranges: ['time', 'minutes'],
    search: ['title', 'service'],
    motion: { duration: 200, easing: 'ease-out' }
  }
}
const data = [
  { ref: 'A1', at: '2026-05-12T09:20Z', owner: 'Web', app: 'Search',
    kind: 'Incident', summary: 'Delayed results', elapsed: 28 }
]
const engine = createVizIntent()
const remove = engine.registerExplorer(incidents)
const plan = engine.specify({
  family: 'explorers', prefer: incidents.id,
  fields: { id: 'ref', time: 'at', team: 'owner', service: 'app',
    type: 'kind', title: 'summary', minutes: 'elapsed' }
})
const session = engine.explore(plan, data)
session.filter('type', ['Incident'])
session.range('minutes', { min: 15 })
session.drill('Web')
session.select('A1')
console.log(session.snapshot().selected)
console.log(session.render({ format: 'html' }))
remove()
```

Omit records at planning time for a metadata-only plan. Supply records when opening a session. An interactive plugin implements the [same lifecycle as a visualization plugin](QUALITY.md), including validation, recommendation, accessible descriptions and a renderer. A static plugin can still use the explorers family without a contract.

All contract entries are role names from `accepts`. Use empty arrays to disable unused capabilities.

| Property | Behavior |
| --- | --- |
| `key` | String or numeric role, unique across the full input. Keys normalize to strings. |
| `levels` | Ordered drill roles. Groups preserve first appearance and count visible records. |
| `facets` | Roles that support exact value matching. |
| `ranges` | Number or date roles. Date bounds use ISO strings. A date alone means midnight UTC. |
| `search` | Roles searched for a case-insensitive substring, after trimming the query. |
| `motion` | Optional duration of 0–5000 integer milliseconds and easing of `linear`, `ease-in`, `ease-out` or `ease-in-out`. |

Write your own renderer using `ctx.rows`, `ctx.fields`, `ctx.width` and the optional `ctx.view`. Read a value with `row[ctx.fields[role]]`. Session renders receive just the visible rows and their bound columns. Regular static rendering has no view. A mark can supply a string `key`, emitted as an escaped SVG `data-key`. The example uses `event-` followed by the ID. Supply keyboard equivalents for pointer targets.

## Session operations

Each data operation returns a snapshot. Read `state`, original `total`, visible `rows` and `keys`, the next `level`, `groups` and the `selected` record or null. Snapshots and callback values are detached copies. Only bound columns appear in snapshots. Registration hooks can inspect original inputs, so run only trusted plugins.

| Operation | Result |
| --- | --- |
| `filter(role, values)` | OR within a facet, AND across facets and other constraints. An empty list matches nothing. Pass null to remove that facet. |
| `range(role, { min, max })` | Inclusive bounds. Supply one or both, or pass null to remove the range. |
| `search(text)` | Match any search role. An empty query clears search. |
| `drill(value)` | Enter one visible group. Filters retain the current path even if it becomes empty. |
| `back()`, `back(depth)` | Ascend one level or return to a breadcrumb. Depth zero returns to the root. |
| `select(key)` | Inspect a visible record. Pass null to clear. A filter that hides the record also clears the selection. |
| `reset()` | Clear filters, search, drill path and selection. |
| `snapshot()`, `save()` | Read the current result or just its portable state. |
| `restore(value)` | Validate state against the plugin, roles, data, ordered path and visible selection before applying it. |
| `render()` | Produce SVG. Request HTML with `{ format: 'html' }`. When no rows match, show an empty state before calling this method. |

Use `engine.serialize(plan, 'yaml')` or JSON for a portable plan. Load with `engine.parseSpec(text)` after registering the same plugin version. The engine verifies capabilities and bindings. Store the separate `vizintent-view/1` document with `JSON.stringify(session.save())`. Restore with `session.restore(JSON.parse(text))`. The exported `explorerStateJSONSchema` describes the wire format. Runtime validation checks the actual capabilities and data.

The plan and view exclude raw row arrays. A view may reveal search terms, filters, paths and IDs. Review it before sharing. Keep a dataset reference in your own application when exact replay matters. The session operates on the records supplied by its host.

## Change and motion hooks

```js
const media = matchMedia('(prefers-reduced-motion: reduce)')
const syncMotion = () => session.setReducedMotion(media.matches)
syncMotion()
media.addEventListener('change', syncMotion)

const stopUpdates = session.subscribe(({ action, previous, view }) => {
  console.log(action, previous.selected, view.keys)
})
const stopMotion = session.onMotion(({ entered, retained, exited, duration, easing }) => {
  console.log({ entered, retained, exited, duration, easing })
})

// On teardown
stopUpdates()
stopMotion()
media.removeEventListener('change', syncMotion)
```

You can also pass `onChange`, `onMotion` and `reducedMotion` as the third argument to `engine.explore`. Change callbacks run after commit, followed by motion callbacks. Motion includes the action and previous and current selection keys. Callbacks are synchronous. Avoid dispatching another action inside a callback. Invalid state and unchanged state emit no notifications.

The host decides how to animate retained, entering and exiting marks. The demo uses the Web Animations API. Reduced motion, zero duration or an omitted motion contract suppresses motion callbacks while data updates continue. HTML and SVG exports contain no animation scripts.
