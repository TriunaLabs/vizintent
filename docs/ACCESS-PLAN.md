# Access control and PII protection

[Query provider guide](QUERY-PROVIDERS.md) · [Data Explorer](DATA-EXPLORER.md) · [Conversation layer](CONVERSATION.md) · [Agent tools](AGENTS.md)

**Status** — Proposed roadmap. Version 0.14.0 provides a per-request resolver, fixed SQL projections and equality scopes. It does not authenticate users, assign roles, classify PII, mask data, suppress small groups or certify compliance. Use synthetic or already authorized data in the public playground.

## What you can enforce now

An application can use [a server-owned provider](QUERY-PROVIDERS.md#serve-an-existing-database) for each authenticated request. Return `null` when access is missing. Bind a trusted tenant ID in `scope` and an explicit list of releasable columns. Use a restricted view for more complex entitlements. A provider without a scope can query the full configured table or view.

For example, grant an order analyst the fields `order_ref`, `region`, `month` and `revenue` on a tenant-specific reporting view. Use an opaque reference. Keep names, addresses, email and free text out of the projection, including hidden search and filter fields. A tenant predicate must affect the source total, summaries, groups, every page and selected row. If even a single projected record would be sensitive, withhold this endpoint. The current page contract exposes rows and exact counts.

Do not send restricted data to the local provider or worker. A user can inspect what their browser receives. The query preview and CSV demo are intended for synthetic data. Only expose saved queries and detailed traces after a separate review of their contents.

## Proposed 0.15 milestone — policy at the query boundary

Keep identity in the host application. Recheck authorization for each operation, denying by default. [OWASP Authorization Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html)

1. **Verify identity.** Resolve the session or service identity in the host. Determine tenant membership, roles, allowed datasets, purpose and expiry from trusted records. The browser or LLM can request an operation. Neither supplies authoritative roles or tenant scope.
2. **Resolve permissions.** Map roles to allowed actions. Intersect these with tenant, ownership, account, geography and purpose restrictions. Deny on missing context, unclassified fields or policy errors. Give each decision a policy revision.
3. **Plan a restricted query.** Bind row predicates, allowed projections, measures, drill levels, search, group, sort and filter fields before hitting storage. Reject a forbidden predicate even if the field would be hidden in the output. Use protected database views or native row policies where available.
4. **Minimize the response.** Apply approved masking or bucketing at the data source. Validate the returned columns for page rows, details, IDs, groups and measures against the decision before returning any bytes. Disable unnecessary query previews.
5. **Reauthorize each interaction.** Check restored queries, page changes, direct lookups and background jobs. Invalidate sessions, caches, pending responses, selection and visible results on tenant switch or permission revocation. Include policy revision and scope in any authorized cache key.

### Example grants

| Role | Typical access | Default restriction |
| --- | --- | --- |
| Viewer | Approved aggregate reports within one tenant | No raw rows, drill to an individual or export |
| Analyst | Projected order rows, grouping and drill-down in assigned regions | No direct identifiers, bulk export or external model calls |
| Data steward | Time-limited sensitive detail for a documented purpose | No blanket cross-tenant access |
| Administrator | Configure policies and review audit events | No automatic access to customer data |

Give export, sensitive detail, external model processing and policy administration separate permissions. The viewer example needs the aggregate-only response planned below. Until it exists, use a curated rollup view with safe groups or deny the request.

### PII handling

Classify fields by the context in which they could identify someone, including combinations of otherwise ordinary fields. [NIST SP 800-122](https://csrc.nist.gov/pubs/sp/800/122/final)

| Class | Examples | Proposed default |
| --- | --- | --- |
| Approved measure | Recognized product totals | Allow named aggregations for authorized groups |
| Direct identifier | Email, phone, customer number | Omit. If linking is needed, use an opaque reference scoped to the tenant and purpose |
| Indirect identifier | Precise date, postal code, unusual job title | Generalize, bucket or omit before querying |
| Sensitive or unclassified | Notes, health details, credentials, newly added columns | Deny until reviewed. Exclude secrets entirely |

Treat masked values and stable tokens as potentially identifying. Keep token mappings and any key material in a separately controlled host service. Do not expose them to the chart renderer.

## Proposed 0.16 milestone — safe summaries and sharing

- Add a versioned aggregate-only response with no raw rows, record selection or exact source counts by default. Distinguish suppressed values from zero, missing and empty results. Retain accurate accessible text for suppressed values.
- Configure minimum distinct subjects per group. Apply suppression to totals, subtotals, extrema, group labels, tooltips and drill paths. Address complementary groups and differencing across repeated queries. For higher-risk datasets restrict dimensions, filter combinations and query frequency. A threshold alone does not guarantee anonymity.
- Require a fresh export permission, cap output and apply the same restrictions to CSV, JSON, YAML, SVG, HTML, chart metadata, accessibility descriptions, downloads and share links. Recheck permissions before delivering an asynchronous export.
- Record a request ID, pseudonymous actor reference, action, dataset, policy revision, decision code and timing. Avoid logging raw rows, query values, tokens, prompts and free text. Limit access and retention for audit records. [OWASP Logging Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html)

## Before 1.0 — consistent decisions across interfaces

Use the same policy decision for the query API, visualization specs, chat, MCP tools, skills, evaluation fixtures and ranking plugins. Route each model or tool through a host-approved identity with delegated permissions limited to the current user. Give planners a sanitized schema and approved aggregates by default. Review incoming prompts separately for user-entered PII. Restrict model destinations and retention. Keep customer content out of training, evaluation and telemetry by default.

### Release checks

- Test two tenants with overlapping record keys. Attempt access through direct selection, sorting, counts, filters, paths, bookmarks and imports. Check every output for a fixture identifier from the other tenant.
- Revoke a role during an in-flight query and export. Confirm late responses and old caches cannot repopulate the view.
- Probe small groups, subtractable totals, rare labels, hidden sort fields, autocomplete and differences between filtered counts. Verify suppression remains consistent.
- Inspect rendered markup, ARIA labels, descriptions, raw specs, traces, server errors, audit records, chat context and outbound tool payloads for seeded sensitive values.
- Reject unclassified columns and missing identity. Require explicit authorization tests for every new provider or output format.
