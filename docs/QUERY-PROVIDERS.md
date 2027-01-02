# Query providers

[Open the million-order demo](https://triunalabs.github.io/vizintent/#explorer/queries) · [Local Data Explorer](DATA-EXPLORER.md) · [Access and PII guide](ACCESS-PLAN.md)

## Aggregate-only readers

Use the [separate summary and download contracts](REPORTS.md) for fixed reports, minimum group sizes and controlled file responses. Use `createSummaryProvider` for arrays, `sqliteSummaryProvider` for SQL or `createSummaryAdapter` for another trusted source. Serve them with `createSummaryHandler`. Mount `createExportHandler` separately for summary or record downloads. The existing row endpoint continues to require record access.

## Apply an access policy

Use the [role and PII guide](ACCESS-PLAN.md) and [interactive demo](https://triunalabs.github.io/vizintent/#explorer/access). Pass `access` to `createDataProvider` or `sqliteProvider` on the server. `createAccessProvider` takes a trusted adapter for another database. It checks returned rows against the authorized scope. The adapter must enforce that scope in storage, including totals and groups.

## Pick a provider

| Data location | Entry point | Where the work runs |
| --- | --- | --- |
| Small, already authorized array | `createDataProvider` from `vizintent/query` | In process. Uses the same projected fields as the local explorer. |
| Existing service | `httpProvider` from `vizintent/query` | A Fetch-compatible server handles one JSON POST per query. |
| SQLite file | `sqliteProvider` from `vizintent/query-sqlite` | A Node worker opens a read-only connection per request. Requires Node 22.13+ with SQLite enabled. |
| Other database | Implement `DataProvider.query(query, signal?)` | Your backend returns a page or promise. Keep access rules, aggregation and paging at the source. |

`vizintent/query` works in the browser and on Node 20.19+. Import the SQLite provider only in your Node service. It uses Node's built-in [synchronous database API](https://nodejs.org/api/sqlite.html) inside a [worker thread](https://nodejs.org/api/worker_threads.html).

## Run the same data two ways

The public playground generates 1,000,000 synthetic orders in a browser worker, stores compact columns and caches the last population and ordering. Only the page, summaries and optional selected record travel to the UI. Leaving this tab releases the worker.

For HTTP and a real SQLite database, run the following on Node 22.13+.

```sh
npx --yes --package=vizintent@0.17.0 vizintent-query
```

Open `http://127.0.0.1:4190/` after setup. Pass `--port 4191` to use another port. The CLI builds and indexes a temporary database from `sampleOrder(id)` in `vizintent/examples/orders`. It accepts same-origin browser requests on loopback, with up to four active requests. Stop it with Ctrl+C. It attempts to remove its temporary directory on normal exit. This synthetic demo has no user accounts. Keep it local.

- At 25 rows per page, the first query spans 40,000 pages and $2,094,641,227 in revenue. Jump to page 40,000 to see orders 999,976 through 1,000,000.
- Select **Online**, **Jul** and a minimum of **750**. All 22,566 matches contribute to revenue of $56,499,816. Choose a different aggregate in the chart. The page stays put.
- Choose **West → Online → Audio**. The 954 orders total $1,469,914. Sort revenue descending to see order 6436 at $2,700. The ID breaks ties.
- Open **Inspect request and result** for a preview with a single sample row. In the server demo the browser network panel also shows the complete POST and response, including the requested page.
- Enable **Add 1s delay**, refresh, then cancel. This adds a client-side delay so cancellation is easy to see even when the query is fast.

## Serve an existing database

Mount the returned Fetch handler on a fixed route such as `POST /api/query`. Supply your application's session verifier and a trusted database path at startup. The example assumes a reporting view with a tenant column and a unique non-null order key.

```js
import {createQueryHandler} from 'vizintent/query'
import {sqliteProvider} from 'vizintent/query-sqlite'

export function ordersHandler({verifySession, file}) {
  return createQueryHandler(async request => {
    const principal = await verifySession(request)
    if (!principal?.permissions?.includes('orders:read') ||
        typeof principal.tenantId !== 'string' || !principal.tenantId.trim()) return null
    return sqliteProvider({
      file, table: 'reporting_orders', key: 'id',
      columns: ['id', 'month', 'region', 'channel', 'product', 'units', 'revenue'],
      scope: {tenant_id: principal.tenantId},
      levels: ['region', 'channel', 'product'],
      facets: ['month', 'region', 'channel', 'product'],
      measures: ['units', 'revenue'], search: ['id'],
      maxGroups: 100, timeoutMs: 15000
    })
  })
}
```

`verifySession` belongs to the host. Derive access from authenticated server state on every request. The resolver receives the original request before its body is read. Return `null` to deny. Do not consume the body in the resolver. Apply transport protection, origin and CSRF checks for your authentication model, rate limits and concurrency limits in your application. Use a least-privilege reporting view. Keep raw identifiers and sensitive columns outside that view where possible.

The provider combines all `scope` equalities with AND **before** computing the source count. Scope columns can be omitted from `columns`. Without either `scope` or `access`, the entire configured source is available. An explicitly empty object is rejected. For complex policies use a restricted database view or a custom provider that enforces the same rules across every operation. The handler cannot infer whether a custom provider included unauthorized data.

## Query a page

```js
import {createQuerySession, httpProvider} from 'vizintent/query'

const session = createQuerySession(httpProvider({url: '/api/query'}), {
  initial: {pageSize: 25, sort: {column: 'id', direction: 'asc'}},
  timeoutMs: 20000
})
const first = await session.refresh()
const july = await session.update({
  filters: {month: [7], channel: ['Online']},
  ranges: {revenue: {min: 750}}
})
const west = await session.drill('West')
const next = await session.page(2)
console.log(first.total, july.matched, west.aggregates.revenue, next.rows)
```

The client accepts an HTTPS or loopback URL. Relative paths work in browsers. Node needs an absolute URL. Use `headers`, `credentials` or a custom `fetch` to integrate with your application. Requests default to same-origin credentials, disable caching and reject redirects.

| Operation | Behavior |
| --- | --- |
| `refresh()`, `update(patch)` | Fetch the desired query, or merge a patch. Nested filter and range objects are replaced as a whole. |
| `search(text)`, `filter(field, values)`, `sort(field, direction)`, `pageSize(n)` | Return to page one and clear the selection. An empty value list removes that facet. |
| `drill(value)`, `back(depth?)` | Choose a completed group, step up one level or return to a given depth. |
| `page(n)`, `select(key)` | Pages start at 1. Changing the page clears selection. A selected record must still match all predicates. Pass `null` to close it. |
| `pending()`, `cancel()`, `snapshot()` | Inspect activity, cancel work or read a copy of the last accepted page. Before the first success the snapshot is undefined. |
| `save()`, `restore(query)`, `reset()` | Copy the desired query, submit a full query or rerun initial settings. Search strings, paths and keys can be sensitive. |

A session has one active request. A superseded or canceled promise rejects with `AbortError`. Handle this in the event that launched it. The default deadline is 30 seconds, configurable from 1 to 300,000 ms. A timeout rejects with `TimeoutError`. Ordinary errors preserve the last accepted result. Access denials and HTTP 401/403 clear the page and query. Call `session.clear()` to cancel pending work and drop the page and initial query. Late responses cannot overwrite it. Each independent view should use its own session. Discard the entire session and clear its display on a change of identity, permission or tenant.

```js
async function search(text) {
  try {
    const page = await session.search(text)
    console.log(page.matched)
  } catch (error) {
    if (error.name !== 'AbortError') throw error
  }
}
await Promise.all([search('64'), search('6436')])
```

Pass cancellation through to the database driver. The SQLite provider requests worker termination on abort or timeout. A client deadline bounds waiting for a result. Native database work may continue until the underlying call returns.

## Wire format and provider requirements

The JSON request is `{schema: 'vizintent-query/1', query}`. Build the full query with `dataQuery(patch)`. The response is `{schema: 'vizintent-query/1', page}`. The handler reads at most 64 KiB of request body. The client reads at most 8 MiB of response body. Bound field sizes and group cardinality on your server as well.

```json
{
  "schema": "vizintent-query/1",
  "query": {
    "page": 2, "pageSize": 25,
    "sort": {"column": "revenue", "direction": "desc"},
    "filters": {"channel": ["Online"], "month": [7]},
    "ranges": {"revenue": {"min": 750}},
    "search": "", "path": ["West"], "selected": null
  }
}
```

1. Validate with `dataQuerySchema`. Restrict operations to server-approved columns. Bind values as parameters. Combine values within a facet with OR. Combine facets, inclusive ranges, the path and search with AND.
2. Return `total` after server scope and `matched` after the user's predicates. Include `sums` and optional `aggregates` keyed by measure. Both built-in providers supply these statistics. Numeric measures skip nulls. With no values, count and sum are zero and min, max and mean are null.
3. Return the next `level` and `groups` for the entire matching population. Each group contains its value, row count, sums and measure statistics. At the leaf use `level: null` and an empty array. Use non-null scalar levels and a unique numeric or string key.
4. Apply stable ordering and slice only after filtering. `pageSize` defaults to 25 and accepts 1–500. `pages` is the ceiling of matched rows divided by page size. Clamp the returned `query.page` to the last page. Empty results use page 1, zero pages and zero rows. Return a scoped `selected` row or clear both selection fields.
5. The session checks response shape, row count, page count, group coverage and effective query with `validateDataPage`. The handler masks failures. Status 400 means invalid input, 403 denied scope, 405 unsupported method, 415 wrong media type and 422 unavailable query.

## Scale and trade-offs

SQLite accepts simple identifiers, up to 64 names per column list, 500 filter values in total and 250 groups by default. Set `maxGroups` from 1 to 1,000. Excess groups fail explicitly so a chart never presents a truncated total. Store measures as numeric columns and identifiers within JavaScript's safe integer range or as text. SQLite uses its native collation and ASCII case folding for substring search. The local provider uses a JavaScript collator. For identical ordering across sources, normalize text and bind an explicit stable key.

One read transaction covers counts, summaries, next-level groups, detail and the page. SQLite orders nulls last, breaks ties by ascending key and uses `LIMIT` and `OFFSET`. Separate requests can see intervening writes. For changing datasets pin a reporting snapshot or implement versioned paging in your application. Deep offsets and exact counts can be expensive. Index common filter and sort paths, measure with representative data and consider pre-aggregated views. For high concurrency use a provider with bounded worker or connection pools. Measure latency on your own workload before choosing a deployment configuration.
