# Data Explorer

[Open the 50,000-account demo](https://triunalabs.github.io/vizintent/#explorer/data) · [Event explorer and motion hooks](EXPLORERS.md) · [Connected chat](CONVERSATION.md)

## Choose a summary or a record view

[Compare workspaces](https://triunalabs.github.io/vizintent/#explorer/reports) · [Protected reports and downloads](REPORTS.md)

Give summary-only readers `createSummaryExplorer(records, access)` from `vizintent/reports`. It has no record selection, search, filtering or drill API. Use `snapshot()` for a fixed report and `await exportData({format: 'csv'})` on that explorer for a new permission check. A record explorer supports `await view.exportData({format: 'json', all: true})` when the role allows bulk export. Omit `all` for the current page. The 50,000-account sample is an unrestricted synthetic example. Use the Reports tab to test protected downloads.

## Protect the source

[Switch roles in the access demo](https://triunalabs.github.io/vizintent/#explorer/access) · [Read the policy and PII guide](ACCESS-PLAN.md)

Use `createDataExplorer(rows, {...config, access})` on trusted inputs. The controller first scopes records by tenant and claims, projects permitted columns and applies masks. Only the projected records feed search, aggregates, sparkline readings and selection. Use `view.exportPage()` for a fresh export check. The original array remains accessible to its host. Keep private inputs on the server.

## Try a linked investigation

The browser generates 50,000 fictional 2026 sales accounts from a fixed seed. Each has a unique ID, a region, a state, an industry, an annual target and twelve monthly sales readings in whole USD. All accounts, locations and results in the demo are synthetic. The generator runs when you first open Data Explorer. No server, credentials or model are needed.

1. The first page shows 25 of 50,000 accounts. Revenue across all 2,000 pages is **$533,167,013**. Jump to page 2,000 and check that the totals and charts stay put.
2. Choose **West**. The bar chart switches to states, and the other views now describe 12,569 accounts.
3. Choose **Aug** on the line. West revenue for August is **$8,248,475**. Choose the same month again to return to annual data. Each monthly target equals one twelfth of the annual target.
4. With August selected, drill into **Oregon → Retail**. Choose **Below target** and enter **200** as the minimum revenue. The 310 matched accounts generated **$252,197** against a target of **$381,303**.
5. Sort the table, go to page two and open an account. Its details include exact figures for each month. **Export CSV** downloads all 310 matches in the current order, including the full monthly series. Use a breadcrumb to step back or **Reset all** to start again.

The period controls the revenue, target, attainment and performance filters. The main line and individual sparklines always show the full year for the matching accounts. Each sparkline has an independent scale. Compare absolute values in the table or account detail. Small screens keep account, revenue and the trend visible. Additional fields are available through the account name and the sort selector.

## Install and query

```sh
npm install vizintent@0.17.0
```

```js
import {createDataExplorer, renderDataTable} from 'vizintent/data-explorer'
import {sampleAccounts, accountConfig, months} from 'vizintent/examples/accounts'

const view = createDataExplorer(sampleAccounts(), accountConfig)
view.drill('West')
view.filter('status', ['Below target'])
view.range('revenue', 1000)
view.sort('revenue', 'desc')
const page = view.page(2)

console.log(page.matched, page.sums.revenue)
console.table(page.groups.map(g => [g.value, g.count, g.sums.revenue]))

const html = renderDataTable(page, {
  key: 'id',
  caption: 'West accounts below target',
  detail: 'account',
  columns: [
    {field: 'account', label: 'Account', secondary: 'id'},
    {field: 'revenue', label: 'Revenue', format: v => '$' + v},
    {field: 'target', label: 'Target'},
    {series: months, label: 'January to December'}
  ]
})
```

Use `sampleAccounts(count, seed)` for repeatable tests. The defaults are 50,000 and 130. `accountPeriod(rows, 'Aug')` returns new rows with updated revenue, target, attainment and status while retaining all twelve readings. Pass `'Year'` for full-year values.

### Bind your own records

```js
import {createDataExplorer} from 'vizintent/data-explorer'

const tickets = createDataExplorer([
  {id: 1, team: 'Support', title: 'Invoice', hours: 4, channel: 'Email'},
  {id: 2, team: 'Sales', title: 'Estimate', hours: 2, channel: 'Phone'},
  {id: 3, team: 'Support', title: 'Login', hours: 9, channel: 'Email'}
], {
  key: 'id',
  columns: ['id', 'team', 'title', 'hours', 'channel'],
  levels: ['team', 'channel'],
  facets: ['channel'],
  search: ['title', 'team'],
  measures: ['hours'],
  sort: {column: 'hours', direction: 'desc'},
  pageSize: 10
})
const support = tickets.drill('Support')
console.log(support.matched, support.sums.hours) // 2, 13
```

Bind only fields the reader may access. The local provider copies the columns listed in `columns` at construction. Fields must be strings, finite numbers, booleans or nulls. A key is unique after conversion to text. Keys and drill levels must be present. Missing numeric values are excluded from numeric ranges and contribute zero to sums. Only include additive measures in `measures`. Compute ratios from the numerator and denominator totals. The demo divides total revenue by total target.

### Controller and state

Every operation returns a detached `DataPage` with a validated query, total source size, matched count, page count, current rows, next grouping level, group counts and sums, matched sums and selected record. You can use the page directly in your own UI.

| Operation | Behavior |
| --- | --- |
| `snapshot()`, `save()`, `restore(query)`, `reset()` | Inspect the view, persist a JSON-compatible query, restore it or return to initial settings. |
| `search(text)` | Case-insensitive substring search across configured columns. |
| `filter(column, values)` | Match any selected value in a facet. Different facets combine with AND. Pass an empty array to clear. |
| `range(column, min?, max?)` | Inclusive numeric bounds. Omit both bounds to clear. |
| `drill(value)`, `back(depth?)` | Enter a visible group or return to a previous depth. Depth zero clears the path. |
| `sort(column, direction)` | Sort all matching rows with stable ties and nulls last. Directions are `asc` and `desc`. |
| `page(n)`, `pageSize(n)` | Pages start at 1. A page contains 1–500 rows. Oversized page numbers clamp to the last page. Empty results have zero pages and an empty row array. |
| `select(key)` | Look up one matching record by key, including off-page matches. Pass null to clear. |
| `update(patch)` | Apply several changes together. Supplied filter and range maps replace the corresponding maps. |

Changing the sort, page size or population starts at page one and clears the selection unless you explicitly supply those fields in the same update. Store the dataset identity and period alongside saved state. Check access whenever you restore it.

### Rendering

`renderDataTable` returns escaped HTML with a caption, scoped headers, sort direction and native buttons. Pass a field name as `detail` to make its cells openable. Bind the buttons in your application. Replace the table when the view changes and restore focus to the triggering header after sorting.

```js
// Given a table host, the controller above and your render and detail functions
host.addEventListener('click', event => {
  const button = event.target.closest('button')
  if (!button) return
  const {sort, detail} = button.dataset
  if (sort) {
    const current = view.save().sort
    const descending = current?.column === sort && current.direction === 'asc'
    draw(view.sort(sort, descending ? 'desc' : 'asc'))
  } else if (detail !== undefined) {
    showAccount(view.select(detail).selected)
  }
})
```

The standalone `inlineSparkline(values, label)` returns an SVG for up to 2,048 numbers or nulls. Nulls break the line. The accessible label includes the series. Provide a nearby exact-value table for detailed reading. See [the playground implementation](https://github.com/TriunaLabs/vizintent/blob/main/playground/data.mjs) for linked charts, keyboard controls and CSV export.

### Query providers

```ts
import {createDataProvider, dataQuery, type DataProvider} from 'vizintent/data-explorer'
import {sampleAccounts, accountConfig} from 'vizintent/examples/accounts'

const provider: DataProvider = createDataProvider(sampleAccounts(), accountConfig)
const page = await provider.query(dataQuery({
  filters: {segment: ['Retail']},
  path: ['West'],
  sort: {column: 'revenue', direction: 'desc'},
  page: 2, pageSize: 25
}))
```

The local controller and provider run in memory. They keep the last filtered set and sorted order for paging. Only the requested page is rendered. The 500-row limit in the separate conversation module is unchanged.

Applications can implement the `DataProvider` contract with a remote query method that accepts a `DataQuery`, an optional abort signal and returns a `DataPage` or a promise for one. Use `dataQuerySchema.parse` for query shape validation. Apply authorization, column allowlists and parameterized filters on the server. Compute counts, group summaries and sums over the entire filtered set, then sort with a stable key and fetch the requested slice. Use [createQuerySession](QUERY-PROVIDERS.md) to manage asynchronous providers, timeouts, cancellation and response validation. The local and SQLite providers expose `aggregates` on the page and its groups alongside `sums`. Try the [million-order query demo](https://triunalabs.github.io/vizintent/#explorer/queries).
