# Access control and PII protection

[Switch roles in the demo](https://triunalabs.github.io/vizintent/#explorer/access) · [Data Explorer](DATA-EXPLORER.md) · [Query providers](QUERY-PROVIDERS.md)

## Where the policy runs

Version 0.16.0 adds opt-in role-based access control (RBAC) to `createDataExplorer`, `createDataProvider` and `sqliteProvider`. Use `createAccessProvider` for a trusted storage adapter. Existing configurations without `access` keep their original behavior. An explicitly missing or invalid binding, including `access: undefined`, fails closed.

**Your application authenticates users.** Verify the active session and its entitlement to the dataset, tenant, purpose and one active role. Resolve that identity on the trusted side for each request. Never pass policy or identity in the query, accept role headers from an untrusted client, or send a private source array to a browser. The public demo has two browser paths and uses synthetic orders throughout. [OWASP authorization guidance](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html)

## Run a protected local query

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

In TypeScript, annotate the policy with `satisfies AccessPolicy`, or parse it with `accessPolicySchema.parse(input)`. Import `AccessPolicy`, `DataAccess`, `AccessIdentity`, `AccessEvent`, `AccessPlan`, `AccessAction`, `AccessDeniedError` and the schema from `vizintent/access`. The schema checks the shape. Provider construction also checks the grant against the actual columns and identity.

## Set the permissions

- Give each policy a dataset, revision, tenant column, field classifications and named role grants. Revise the policy when its meaning changes. Grant one active role per binding. Permissions from multiple roles are never combined.
- The identity supplies the same dataset, the active role and a tenant value. Optional `subject` is a non-sensitive session subject reference. A change to it invalidates the binding. `claims` contains additional row constraints. Configure `where: {owner_id: 'agent', region: 'territory'}` to require both matching claims in addition to the tenant. Missing claims deny access. Values must be nonblank strings or safe integers. Use consistent column types. Do not rely on implicit conversions.
- A role needs `read`, an explicit column list and a unique public key within the permitted scope. Use opaque order or account references. Tenant fields stay outside the returned projection. Only the configured columns granted to this role are released. Missing classifications and `private` fields are excluded. Trying to grant one of them rejects the binding.
- Choose the smallest set of operations. The local controller checks its initial sort too. Give each role a permitted initial sort or omit it.

| Action | Result when granted |
| --- | --- |
| `read` | Read projected pages and exact scoped counts. Required for all roles using this API. |
| `sort` | Sort by visible public columns. |
| `search` | Search the intersection of the configured search fields and visible public fields. |
| `filter` | Use allowed public facets. Numeric ranges also require an allowed measure and `aggregate`. |
| `aggregate` | Return sums, statistics and groups from visible public measures and levels. The first excluded level ends the hierarchy. |
| `drill` | Supply a path through the allowed grouping hierarchy. |
| `select` | Request details for a matching key within the filtered population. This returns the same projection. |
| `reveal` | Allow explicitly listed, unmasked PII for a grant with a matching purpose and unexpired identity. |
| `export` | Authorize a fresh query for a single page of approved rows with `exportPage`. |

The policy does not create an aggregate-only view. Every permitted reader sees individual rows and exact counts. Deny access or use an independently reviewed reporting view if even a single record or small group could be sensitive.

## Classify and minimize

Use `public` for fields approved for this audience, `pii` for personally identifiable information and `private` for data that must stay out of the result. Assess free text and combinations of indirect identifiers as well as names. Classification is explicit. VizIntent does not infer it from field names. [NIST SP 800-122](https://csrc.nist.gov/pubs/sp/800/122/final)

```ts
import type {AccessPolicy} from 'vizintent/access'

const contacts = {
  dataset: 'orders', revision: 'r3', tenant: 'workspace',
  fields: {ref: 'public', phone: 'pii', email: 'pii', notes: 'private'},
  roles: {
    analyst: {
      columns: ['ref', 'phone', 'email'], actions: ['read'],
      masks: {phone: 'last4', email: 'redact'}
    },
    billing: {
      columns: ['ref', 'email'], actions: ['read', 'reveal'],
      where: {agent_id: 'agent'}, purpose: 'invoice-correction'
    }
  }
} satisfies AccessPolicy
```

- `redact` replaces non-null values with `••••`. `last4` emits `•••• 0123` for a string of 8–32 ASCII digits ending in 0123. Other non-null inputs are fully redacted. Both preserve nulls.
- Raw PII needs all of `reveal`, a purpose declared on the role, that exact purpose on the identity and a future `expiresAt` in Unix milliseconds. The host grants and caps the duration. Expiry on any identity is enforced. Masks still apply when configured.
- PII cannot be a query key, sort, search, facet, drill or measure field, including for readers with raw access. Map approved buckets to separate public fields in storage. Treat masked values as potentially identifying.
- In-memory providers project and mask before indexing. SQLite masks the projected rows inside its worker before returning them to the parent. The handler cannot recall data already delivered or erase an array held by the caller.

## Serve SQLite over HTTP

The following host integration assumes a trusted session store. `authenticate` and `currentGrant` belong to the application. `authenticate` verifies the original request asynchronously. `currentGrant` reads current, trusted state synchronously and returns an `AccessIdentity` or null. For remote entitlement services, refresh that state before constructing the provider and propagate revocations while a query is pending.

```js
import {createQueryHandler} from 'vizintent/query'
import {sqliteProvider} from 'vizintent/query-sqlite'

export function ordersEndpoint({file, policy, authenticate, currentGrant, audit}) {
  return createQueryHandler(async request => {
    const session = await authenticate(request)
    if (!session) return null
    return sqliteProvider({
      file, table: 'sales', key: 'ref',
      columns: ['ref', 'revenue', 'email'], measures: ['revenue'],
      scope: {archived: 0},
      access: {policy, resolve: () => currentGrant(session), audit}
    })
  })
}
```

For the first example's policy, the table also needs `workspace`, `region` and `archived`. The SQL worker intersects the fixed scope and all policy equalities before counting, filtering, grouping, paging and selection. Conflicting bindings are rejected. Use exact column names. Protected SQLite scope checks use binary string comparison and check storage types, including on columns declared with a case-insensitive collation. The worker requires SQLite support on Node 22.13 or newer.

The wire schema remains `vizintent-query/1`. Scope, tenant, role and policy are server configuration. Unsupported client keys fail validation. Access denial returns HTTP 403 with a generic body. The HTTP client converts 401 and 403 to `AccessDeniedError`. Protect the transport, session cookies, CSRF boundary, rate limits and storage permissions in the host.

## Other databases

`createAccessProvider({...config, access}, execute)` calls `execute(plan, query, signal)` only for an authorized operation. The plan includes the key, columns, scope equalities, masks and reduced lists of levels, measures, facets, sortable and searchable fields. Implement the [page contract](QUERY-PROVIDERS.md) on a trusted server. Bind values as parameters and allow only known identifiers.

1. Apply **every** `plan.scope` equality before counts and all user-controlled predicates. Apply the approved fields and the validated query to this restricted source.
2. Compute totals, measures, next-level groups, stable pages and optional selected detail on that population. Never use a hidden column as a secondary group or search field.
3. Return a `DataPage` to the adapter. Each row and selection must contain precisely the projected fields plus the scope columns. The adapter checks scope and shape, strips non-projected fields and applies masks. Pass the original values to this trusted adapter for masking. Do not send that intermediate page over a client connection.

A page validator cannot reconstruct the rows behind a count, group label or average. A broken custom backend can leak data through summaries. Test the source queries separately. Avoid raw query or result logging.

## Revocation, auditing and exports

The resolver runs at binding and during operations. A missing, changed or expired identity or changed policy invalidates that binding. Recreate the provider when switching grants. A changed role during an asynchronous query prevents the old result from being returned. On logout or a permission change, call `session.clear()`, clear the rendered view and application caches, and discard the controller. HTTP clients learn about changes through their next request or host notifications. Already delivered copies remain with their recipients.

An optional synchronous `audit(event)` callback receives dataset, revision, role, operation (`query` or `export`) and decision. It receives no rows, user claims, queries, filter values or credentials. Host code records authentication failures and binding failures separately. Use non-sensitive policy labels and restrict audit retention and access. [OWASP logging guidance](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html)

`view.exportPage()` and `await provider.exportPage(query, signal)` recheck the export action and return only the projected rows for that page, up to 500. The method is optional on a generic `DataProvider`. The HTTP query endpoint has no export action. Bind a separate authenticated server route if needed. An export permission cannot prevent a reader from copying visible rows, iterating pages or saving a screenshot. Protect any independent download, chart, tooltip, accessibility label, LLM or MCP integration in the host.

## Follow-up work

- Add a versioned aggregate-only response with no raw rows, record selection or exact source counts by default. Distinguish suppressed values from zero, missing and empty results. Retain accurate accessible text for suppressed values.
- Configure minimum distinct subjects per group. Apply suppression to totals, subtotals, extrema, group labels, tooltips and drill paths. Address complementary groups and differencing across repeated queries. For higher-risk datasets restrict dimensions, filter combinations and query frequency. A threshold alone does not guarantee anonymity.
- Extend page export checks to bulk downloads and apply the same restrictions to CSV, JSON, YAML, SVG, HTML, chart metadata, accessibility descriptions, downloads and share links. Recheck permissions before delivering an asynchronous export.
- Extend host audit records with a request ID, pseudonymous actor reference, action, dataset, policy revision, decision code and timing. Avoid logging raw rows, query values, tokens, prompts and free text. Limit access and retention for audit records. [OWASP Logging Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html)

## Before 1.0 — consistent decisions across interfaces

Use the same policy decision for the query API, visualization specs, chat, MCP tools, skills, evaluation fixtures and ranking plugins. Route each model or tool through a host-approved identity with delegated permissions limited to the current user. Give planners a sanitized schema and approved aggregates by default. Review incoming prompts separately for user-entered PII. Restrict model destinations and retention. Keep customer content out of training, evaluation and telemetry by default.

### Release checks

- Test two tenants with overlapping record keys. Attempt access through direct selection, sorting, counts, filters, paths, bookmarks and imports. Check every output for a fixture identifier from the other tenant.
- Revoke a role during an in-flight query and export. Confirm late responses and old caches cannot repopulate the view.
- Probe small groups, subtractable totals, rare labels, hidden sort fields, autocomplete and differences between filtered counts. Verify suppression remains consistent.
- Inspect rendered markup, ARIA labels, descriptions, raw specs, traces, server errors, audit records, chat context and outbound tool payloads for seeded sensitive values.
- Reject unclassified columns and missing identity. Require explicit authorization tests for every new provider or output format.
