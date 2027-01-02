# Diagram guide

[Explore 54 examples](https://triunalabs.github.io/vizintent/#mappings/diagrams/architecture/architecture) · [All mappings](MAPPINGS.md) · [Specification](../SPEC.md)

## Choose a view

Use **Compact** for an embedded diagram with less surrounding text. Choose **Presentation** for a standalone graphic with the title, record count, optional subtitle and note. Presentation can also add system boundaries, role descriptions, a connection key, activation bars and schedule details. The data, selected type and field bindings stay the same.

In the gallery, use the arrows for the 54 guide examples or **All diagrams** for the full set of 62. Change the available fields to see which alternatives still fit. The example-specific note and annotations are removed if you change the field selection or choose a different visual. Reset to restore them. The URL retains the selected example, available fields and mode. Expand opens an enlarged diagram with fit and actual-size controls. On a small display, scroll the figure horizontally.

## Render or export

```ts
import { diagramExample, diagramTypes, specify, render, serialize, parseSpec } from 'vizintent'
import type { DiagramMode } from 'vizintent'

const mode: DiagramMode = 'presentation'
const example = diagramExample('schedule-network', mode)
const plan = specify(example)
const svg = render(plan, example.rows)
const html = render(plan, example.rows, {format: 'html', mode: 'compact'})
const yaml = serialize(plan, 'yaml')
const restored = parseSpec(yaml)
const json = serialize(restored, 'json')
console.log(diagramTypes(), svg.length, html.length, json.length)
```

`diagramTypes()` returns a fresh list of guide IDs. `diagramExample(id, mode?)` returns a fresh request with the mapping, fields, facts, preferred type, title, synthetic rows and diagram options. Its default mode is presentation. Pass the request to `specify` or `visualize`. For a bare selection request use `mappingExample('diagrams/architecture')` with `recommend`.

SVG and HTML are rendered from the same plan. HTML includes a table of the bound source values. A serialized spec stores the selection and authored context separately from the rows. The gallery JSON download includes both the rows and the spec. To reproduce that view, call `render(download.spec, download.rows)`. Review captions and labels before sharing, even when a spec has no records attached.

## Use your own records

```ts
import { specify, render, type DiagramOptions } from 'vizintent'

const data = [
  {client: 'Store', server: 'Orders', transport: 'HTTPS'},
  {client: 'Orders', server: 'Dispatch', transport: 'Pick request'},
  {client: 'Orders', server: 'Receipts', transport: 'Mail job'}
]

const diagram: DiagramOptions = {
  mode: 'presentation',
  subtitle: 'Checkout and fulfillment',
  note: 'The order service queues both jobs after checkout.',
  focus: 'Orders',
  nodes: [
    {id: 'Store', group: 'Clients', detail: 'Web checkout'},
    {id: 'Orders', group: 'Core', detail: 'Order API'},
    {id: 'Dispatch', group: 'Consumers', detail: 'Warehouse'},
    {id: 'Receipts', group: 'Consumers', detail: 'Customer email'}
  ],
  links: [
    {from: 'Orders', to: 'Dispatch', kind: 'async', label: 'Pick request'},
    {from: 'Orders', to: 'Receipts', kind: 'async', label: 'Mail job'}
  ]
}
const plan = specify({
  mapping: 'diagrams/architecture',
  fields: {component: 'client', peer: 'server', interface: 'transport'},
  title: 'Following a new order', diagram, data
})
const slide = render(plan, data)
const embedded = render(plan, data, {mode: 'compact'})
```

## Options and limits

The optional `diagram` object belongs on a visualization request or its serialized plan. Existing plans without it use compact output. The render override affects one export and leaves the plan unchanged. These options apply to catalog mappings in the diagrams family. They do not alter selection criteria or the plugin drawing vocabulary.

| Option | Meaning |
| --- | --- |
| `mode` | `compact` or `presentation`. |
| `subtitle`, `note` | Authored context and takeaway. The note allows up to 360 characters. Both also contribute to the accessible description. |
| `focus` | Exact node or label text to emphasize. A focus label must correspond to displayed text. |
| `hub` | A shared resource at the center of a loop. Supply it only when it really participates in the cycle. |
| `nodes` | Up to 500 entries with an `id` and optional `group` and `detail`. Use the node's displayed name. Graphs and layers use these details where applicable. |
| `links` | Up to 1,000 connections with `from`, `to`, `kind` and optional `label`. Available kinds are `request`, `async`, `return` and `batch`. Use a matching label to distinguish multiple messages between the same pair. |

Use plain text for all labels, up to 160 characters. Compact diagrams can still contain meaningful edge styles and labels. The richer layout draws a key for distinct connection styles. The specialized architecture layout fits complete groups connected in successive tiers. Partial groups, cycles and skipped tiers fall back to graph layout. For high-level and deployment maps, the rows describe an inventory. Supply explicit links between unique service names for a traffic diagram. Inventories alone do not establish network traffic.

The renderer binds records by role. It never inserts example rows or infers an authored conclusion for your data. When reusing a spec with different records, review any title, focus, link annotations, node details and narrative text. They are supplied by the author and are not recalculated from replacement data. Verify unusual label lengths or large graphs at their final display size. The included examples illustrate layouts and do not certify conformance to formal diagram notations.

## Examples to inspect

| Reader question | Example | What to look for |
| --- | --- | --- |
| Which call waits for a response? | [Sequence](https://triunalabs.github.io/vizintent/#mappings/diagrams/sequence/sequence) | Timing order, lifelines, response and asynchronous styles |
| What is handed to the next team? | [Process](https://triunalabs.github.io/vizintent/#mappings/diagrams/process/process) | Outputs and labeled handoffs |
| Which attributes belong together? | [ER model](https://triunalabs.github.io/vizintent/#mappings/diagrams/er/er) and [UML](https://triunalabs.github.io/vizintent/#mappings/diagrams/uml-class/uml-class) | Repeated rows contribute distinct members without duplicating the same relationship |
| Which tasks have slack? | [Schedule network](https://triunalabs.github.io/vizintent/#mappings/diagrams/schedule-network/schedule-network) | Earliest finish, latest finish and total float. The example takes 11 working days |
| Where can customers see the process? | [Service blueprint](https://triunalabs.github.io/vizintent/#mappings/diagrams/service-blueprint/service-blueprint) | A line separates visible activity from backstage work |
| Where does work pile up? | [Kanban](https://triunalabs.github.io/vizintent/#mappings/diagrams/kanban/kanban) | Explicit blocked work, actual card status and capacity by column |

The 54-type checklist is derived from [Diagram Design](https://github.com/cathrynlavery/diagram-design) by Cathryn Lavery. Triuna Labs created the examples, selection rules, layouts and SVGs. See [credits and licenses](../ATTRIBUTION.md).
