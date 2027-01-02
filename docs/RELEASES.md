# Scheduled report releases

[Try the demo](https://triunalabs.github.io/vizintent/#explorer/releases) · [Summary policies and exports](REPORTS.md) · [Access controls](ACCESS-PLAN.md)

A weekly sales report has a short review window. The publisher wants every reviewer to see the same approved numbers, even as orders arrive. A release captures one protected summary. The chart and all five file formats use that capture.

## Create once on the server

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

Only a protected `createSummaryProvider`, `createSummaryAdapter` or `sqliteSummaryProvider` from the same package instance can supply the snapshot. The protected loader runs once at creation, including when the opening time is in the future. The release holds only the suppressed result for delivery. Keep the source binding available to recheck authorization. Use an approved service grant for the source with the intended reader role and tenant.

- Pick a unique release ID. Use opaque identifiers matching `[A-Za-z0-9_-]{1,96}` for release IDs and reader subjects. Everyone needs a stable pseudonymous subject. Do not use names, email addresses, tokens or raw account numbers.
- Use Unix milliseconds. The window includes `opensAt` and excludes `expiresAt`. A trusted optional `clock()` supports simulation. Identity expiry always uses wall time. `state()` reports `scheduled`, `open`, `expired` or `revoked`. A changed publisher binding or policy invalidates delivery.
- The host verifies a session for every request. Its synchronous resolver must return the current grant or null on logout. The reader needs the approved dataset, role, tenant and all row scope equalities. A link or an entry in `readers` alone is insufficient.
- Use a new reader binding for each request. Revocations and session changes while a reservation, audit callback or file encoder runs prevent delivery. Use `release.revoke()` to close the report permanently. Clear previously rendered results and pending requests on the client when access changes.

## Share with one recipient

Run the next step only after the host has authorized the publisher and approved this recipient. This example continues from the release above.

```js
const share = release.issueShare({
  recipient: 'reader_2', baseURL: 'https://reports.example.test/weekly',
  expiresAt: now + 1800000
})
const guest = release.open(() => ({...session(), subject: 'reader_2'}), share.id)
console.log((await guest.summary()).status) // partial
release.revokeShare(share.id)
// Future reads using this reference will be rejected.
```

The host distributes `share.url` through its approved channel. Supply an absolute HTTPS page URL without credentials, query or fragment. HTTP loopback is accepted for development. The fragment has the form `#share=<opaque ID>`. The page extracts the reference and sends it to the authenticated handler. It contains no role, subject, policy or source data. Forwarding it to a different reader does not transfer access. Issue a separate approval for each recipient. Revoking a share leaves independently authorized links and direct access intact.

## HTTP

Mount the existing POST handlers on a trusted server. Resolve the release from a host-controlled registry. The reader cannot supply its policy or session in the body. The optional header selects only an existing share. Missing and invalid references are distinct.

```js
import {createSummaryHandler, createExportHandler} from 'vizintent/reports'

export function routes(release, authenticate, currentGrant) {
  async function bind(request) {
    const session = await authenticate(request)
    if (!session) return null
    const ref = request.headers.get('X-Report-Share') ?? undefined
    return release.open(() => currentGrant(session), ref)
  }
  return {
    report: createSummaryHandler(bind),
    download: createExportHandler(bind)
  }
}
```

On the recipient page, read the fragment once. Use same-origin endpoints. The host remains responsible for authentication, transport, origin and CSRF checks, request size and rate limits. Do not log the share header or fragment. [OWASP authorization guidance](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html)

```js
import {httpSummaryProvider, requestExport} from 'vizintent/reports'
import {ReleaseLimitError} from 'vizintent/releases'

const ref = new URLSearchParams(location.hash.slice(1)).get('share')
const headers = ref === null ? {} : {'X-Report-Share': ref}
const api = httpSummaryProvider({url: '/weekly/report', headers})
try {
  const summary = await api.summary()
  console.log(summary.status)
} catch (error) {
  console.log(error instanceof ReleaseLimitError ? 'Read limit reached' : 'Report unavailable')
}
const downloadCSV = () => requestExport({url: '/weekly/download', headers}, {format: 'csv'})
```

Both handlers use the [existing wire protocols](REPORTS.md#http) and return private, non-cacheable responses. Invalid access returns 403. An exhausted allowance returns 429 and the HTTP clients raise `ReleaseLimitError`. After a denial, clear the view and discard cached data. Retrying a limit error will not replenish a release allowance.

## Budgets and audit

`readLimit` and `exportLimit` are nonnegative integers per subject for this release. Zero blocks that action. The summary grant still controls allowed formats and maximum group count. Reads and exports reserve independently, including across tabs, regenerated links and direct access. A download consumes one export regardless of format. Work reserved before an abort, encoding failure or revocation can consume an allowance. There are no automatic refunds.

The default counters are synchronous and local to a single release instance. To coordinate counters, pass `reserve(request)` to the constructor. The host must atomically check and increment a counter keyed by the unique release ID, actor and action, retaining it through expiry. Return a boolean or a promise of one. A store error or any other response denies delivery. For example, adapt the following callbacks to a host that provides an atomic counter and a restricted audit sink.

```js
export function deliveryHooks(store, sink) {
  return {
    reserve: ({releaseId, actor, action, limit, expiresAt}) =>
      store.incrementIfBelow([releaseId, actor, action], limit, expiresAt),
    audit: event => sink.append(event)
  }
}
```

The optional delivery audit receives `requestId`, `releaseId`, `dataset`, `revision`, `actor` (nullable), `action` (`read` or `export`), `decision` (`allow`, `deny`, `limit` or `aborted`), `startedAt` and `durationMs`. It records authorization decisions before the final delivery check. It cannot confirm a client received the bytes. If the sink throws or rejects, delivery fails. The host handles authentication failures, invalid HTTP requests, share issuance, administrative revocations and retention separately. Use non-sensitive policy metadata. [OWASP logging guidance](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html)

## Deployment limits

- Keep one authoritative instance per release. Creating a release per request would refresh the data and reset local allowances. Restarts lose in-memory snapshots, counters, links and revocations. A shared counter alone does not synchronize snapshots or links. Route requests to the owning process and fail closed on loss of its state.
- Guard the management API on the server. Expose only the authenticated report and download handlers. Disable alternate live report, row, chat or file routes for this audience unless each is separately authorized.
- A fixed snapshot limits changes within one release. Review overlaps, known totals and differences across releases, audiences and other reports before sharing. There is no automatic cross-release suppression or differential privacy guarantee. Revocation cannot recall an earlier download.
