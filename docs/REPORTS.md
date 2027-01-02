# Protected reports and downloads

[Interactive demo](https://triunalabs.github.io/vizintent/#explorer/reports) · [Role policies](ACCESS-PLAN.md) · [Data Explorer](DATA-EXPLORER.md) · [Query providers](QUERY-PROVIDERS.md)

## What to try

1. In Harbor, start as **Summary viewer**. Three channels qualify for release after suppression. **Test row access** attempts a record read with this identity. It should be denied.
2. Download the report as CSV, JSON, YAML, HTML or SVG. The withheld groups have no names, counts, sums, marks or individual rows in those files.
3. Choose **Compare Cedar**. All five groups in that workspace qualify. Switch **Run through** to compare the local explorer with the HTTP handler.
4. Switch to **Sales manager** to export a page or all matching records. This grant allows six fields, masks phone numbers and caps downloads at 100 rows. Try a filter and compare the file with the visible results.

All demo data and roles are synthetic. The HTTP example in the playground calls a Fetch-compatible handler in memory. Keep identity, policy, raw records and intermediate buckets on a trusted server for production data.

## Create a fixed report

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

Use `satisfies AccessPolicy` from `vizintent/access` to type the policy in TypeScript. A summary role needs `aggregate` and a `summary` grant. The only other permitted action is `export`. `read`, other record actions and masks are rejected. A summary grant cannot open the ordinary record APIs, even with the same dataset. Roles without `summary` retain their existing behavior.

The server chooses the report. The identity binds the tenant and optional `where` claims as in the [access guide](ACCESS-PLAN.md). There is no client-supplied query, filter, minimum, dimension, sort, key, group selection, drill path or page. Do not build a browser-controlled resolver that varies the policy to answer arbitrary queries.

| Policy field | Meaning |
| --- | --- |
| `subject` | A stable, canonical person or entity ID classified as `private` or `pii`. Exclude it from the role columns. Use a single type of nonblank text or safe integer. Missing and mixed-type identifiers fail closed. |
| `groupBy` | One approved public text dimension. Values are nonblank labels up to 256 characters. Limit the input to 1,000 groups. SQLite defaults to 250. |
| `measures` | Up to 12 distinct, approved public numeric fields. Use `[]` for distinct counts alone. The columns must be exactly the dimension and measures. Reserve `subjects` and `Disclosure` for output. |
| `minSubjects` | Required integer from 2 to 1,000,000. Choose a threshold appropriate to the data and intended audience. The example values are illustrative. |

### Suppression rules

- Scope the population first. Use a canonical subject ID that represents the unit being protected. Different IDs for the same person can inflate counts. Many orders by one customer count as one customer in that group.
- Withhold the entire group if too few distinct subjects contributed to it. Check the distinct contributors with non-null values for **each** measure as well. A group with ten members and a single reported salary cannot publish that salary sum.
- If exactly one group is withheld, withhold the smallest remaining group too. Break ties by ascending label. This reduces simple subtraction risk if someone knows a total. See the [CDC discussion of complementary suppression](https://stacks.cdc.gov/view/cdc/13109/cdc_13109_DS1.pdf#page=607).
- Emit no source counts, grand totals, extrema, subtotals, hidden labels or number of excluded groups. Every published group includes its distinct subject count and per-measure sums. People can appear in more than one group. Adding the counts does not give the distinct population. A sum includes every non-null observation, including repeat orders.
- A numeric zero remains zero. If nobody supplied a measure, its sum is `null`. A group with some contributors below the threshold is withheld entirely. A withheld group has no placeholder value in the numeric data.

| Status | What to display |
| --- | --- |
| `empty` | There are no matching records in the authorized scope. |
| `complete` | Every group qualified. |
| `partial` | Display only released groups and a withholding notice. |
| `suppressed` | Nothing can be released. Explain that values were withheld. |

Render charts, text descriptions, screen-reader alternatives and tooltips using only `report.groups` and its status. Never reconstruct a suppressed category from an external list of possible values. Use `validateSummary` to check a report's shape. It cannot verify a backend's subject counts.

**Limits.** A fixed report and small-group suppression do not guarantee anonymity or differential privacy. A dominant contributor, overlapping cohorts, known totals, multiple roles, repeated releases or changes over time can reveal information. Review all available releases together. Use a [scheduled release](RELEASES.md) to serve one captured result with per-reader limits. Restrict other queries, recipients and onward sharing in the host.

## Providers

- `createSummaryExplorer(records, access)` exposes synchronous `snapshot()` and asynchronous `exportData({format})`. `createSummaryProvider(records, access)` exposes `summary(signal?)`. Both read the current authorized input again. The original array remains accessible to its owner.
- `sqliteSummaryProvider({file, table, access, scope?, maxGroups?, timeoutMs?})` from `vizintent/query-sqlite` uses the read-only SQLite worker on Node 22.13+. SQLite intersects the fixed scope with the policy scope and computes grouped sums and distinct counts. No per-person records cross the worker boundary. Individual group statistics remain internal until suppression is applied.
- `createSummaryAdapter(access, load)` accepts a trusted server adapter. The callback receives a plan with `scope`, `subject`, `groupBy`, `measures` and `minSubjects`, plus an optional abort signal. Return a full array of `SummaryBucket` objects or a promise. Each has `label`, `subjects` and `measures` keyed by measure. Each measure contains `{subjects, sum}` where the count is distinct non-null contributors. Return zero contributors and a null sum for all-missing data. Include every group, including small ones, so complementary suppression works.

The custom backend must scope every row **before** grouping, validate identifiers, bind parameters and return true counts in one consistent snapshot. Never send intermediate statistics to the client, log them or prefilter the list to approved groups. The adapter cannot detect an omitted bucket or an incorrect tenant predicate from totals alone.

## HTTP

Mount the handlers on separate authenticated POST routes. The resolver owns the data source. Return null for an unauthorized request. This example uses the policy above and a table with `workspace`, `customer`, `channel` and `revenue` columns.

```js
import {createSummaryHandler, createExportHandler} from 'vizintent/reports'
import {sqliteSummaryProvider} from 'vizintent/query-sqlite'

export function endpoints({file, policy, authenticate, currentGrant}) {
  const resolve = async request => {
    const session = await authenticate(request)
    if (!session) return null
    return sqliteSummaryProvider({
      file, table: 'sales',
      access: {policy, resolve: () => currentGrant(session)}
    })
  }
  return {
    report: createSummaryHandler(resolve),
    download: createExportHandler(resolve)
  }
}
```

`authenticate` and `currentGrant` are application functions. Verify identity, membership and purpose before binding. The synchronous grant resolver must reflect revocation and expiration while work is pending. Apply TLS, session and CSRF protection, origin checks, rate limits and least-privilege database access in the host. See [OWASP authorization guidance](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html).

```js
import {httpSummaryProvider, requestExport} from 'vizintent/reports'

const summary = await httpSummaryProvider({url: '/api/report'}).summary()
const file = await requestExport({url: '/api/report/download'}, {format: 'json'})
console.log(summary.status, file.filename)
```

The summary message is exactly `{"schema":"vizintent-summary/1"}`. The response has the same schema, plus `groupBy`, `measures`, `minSubjects`, `status` and `groups`. The download message is `{"schema":"vizintent-export/1","request":{"format":"csv"}}` for a report. A row file request also requires the validated `query` and may specify `all: true`. Use `createExportHandler` with a server-owned row provider for record downloads.

Clients use HTTPS or loopback, disable redirects and request no caching. Responses use private no-store caching and fixed attachment filenames. Download responses also set a sandboxed content security policy and disable content sniffing. The resolver must supply an authorized provider for this endpoint. Denials never include rows or policy details. On role change, abort pending work and clear displayed results, file buffers and object URLs. Previously delivered copies cannot be recalled.

## Row downloads

```js
import {createDataExplorer} from 'vizintent/data-explorer'

const policy = {
  dataset: 'sales', revision: 'r17', tenant: 'workspace',
  fields: {ref: 'public', channel: 'public', email: 'pii', revenue: 'public'},
  roles: {
    manager: {
      columns: ['ref', 'channel', 'email', 'revenue'],
      actions: ['read', 'filter', 'export'], masks: {email: 'redact'},
      download: {formats: ['json', 'csv'], maxRows: 500, bulk: true,
        columns: ['channel', 'email', 'revenue']}
    }
  }
}
const access = {policy, resolve: () => ({dataset: 'sales', role: 'manager', tenant: 'A'})}
const records = [{workspace: 'A', ref: 'R1', channel: 'Online', revenue: 44, email: 'a@example.test'}]
const view = createDataExplorer(records, {
  key: 'ref', columns: ['ref', 'channel', 'email', 'revenue'], facets: ['channel'], access
})
view.filter('channel', ['Online'])
const file = await view.exportData({format: 'json', all: true})
console.log(file.body) // Only channel, redacted email and revenue
```

A record explorer uses its current query and clears detail selection for the file. A provider takes `await provider.exportData({format, query, all}, signal)` with a validated query whose `selected` is null. Omit `all` for one page. Use a stable, unique key and consistent ordering. The ordinary 0.16 `exportPage` operation remains available to record roles with `export`. When a download grant is configured, its field projection and row cap also constrain that operation.

- Require the `export` action and an explicit `download` grant for files. Configure `formats` and `maxRows` from 1 to 10,000. The optional `columns` subset may include only approved public or masked columns. Exclude any visible raw PII from that list. A summary grant uses its fixed report fields, without `columns` or `bulk`.
- `bulk: true` permits record exports across matching pages. Exceeding the cap, a repeated record key, changed match count, failed page, denied access or revocation stops the file. There is no silent truncation. Multiple reads do not guarantee a single database snapshot. Use a consistent immutable view for changing data.
- All files are limited to 4 MiB, with an additional conservative input-size check on row downloads. SVG allows up to 100 displayed rows including notices, 16 columns and a width of 8,192 units. Unsupported files are denied. CSV rejects control characters and formula-like text, including in headers. Use JSON for untrusted spreadsheet inputs and review downstream import settings. See [OWASP CSV injection guidance](https://community.owasp.org/attacks/CSV_Injection).
- JSON and YAML preserve structured summaries. CSV, HTML and SVG use a generic disclosure marker when groups are withheld. HTML and SVG escape data and supply accessible labels. The export API returns `{filename, contentType, body}`. User-controlled filenames, supplied row arrays and policies are never accepted in a download request.
- Export limits govern the built-in download operation. Readers can still copy visible results or repeat authorized queries. Set cumulative budgets and audit delivery in the host. Other application exports, public synthetic examples, chat and MCP tools need independent authorization.
