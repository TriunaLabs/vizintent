# VizIntent selection specification

**Version 0.18.0** · [Input guide](skills/vizintent/references/contract.md) · [Rule catalog](skills/vizintent/references/catalog.md)

## Aggregate-only reports and exports

[Scheduled releases](docs/RELEASES.md) reuse the summary and export protocols. The host fixes one suppressed snapshot, a half-open delivery window, an audience and separate per-actor read and export limits. Resolve the authenticated reader independently of the share reference. Require the source role, dataset and complete row scope. Recheck access after asynchronous work. The server rejects an unavailable release with 403 and an exhausted allowance with 429. The request body cannot supply a policy, actor, clock, threshold or budget.

[Protected reports](docs/REPORTS.md) use `vizintent-summary/1`. A single fixed policy specifies the tenant, any claim constraints, grouping dimension, subject identifier, measures and minimum distinct subjects. The response contains only the public group field name, measure names, minimum, disclosure status and released groups with distinct subject counts and sums. Suppress any group with too few subjects or too few non-null contributors to a measure. With exactly one suppressed group, also suppress the smallest qualifying group. No grand totals, input rows, selection keys, individual drill paths or withheld labels are permitted.

`vizintent-export/1` requests a freshly authorized file via a separate POST handler. Permit only the configured format, scope, columns, masks and row limit. Build output from authorized data on the server. Apply suppression identically to the screen and the files. Reject changes of authorization before delivery. See the [wire protocol](docs/REPORTS.md#http).

## Data Explorer contract

With [access controls](docs/ACCESS-PLAN.md), resolve the server-owned dataset, active role, tenant and required claims. Enforce the row scope before computing any counts. Intersect the configured projection and query operations with the role grant. Mask PII before release. Forbid PII as a query dimension, search field, sort key, measure or record key. Revalidate the binding before releasing results. A denied HTTP operation returns 403 and clears the session page. Policy, role, identity and scope are never part of `vizintent-query/1`.

[Data Explorer](docs/DATA-EXPLORER.md) binds projected, keyed records to a validated query. Apply search, facets, numeric ranges and a hierarchy path before computing group and population totals. Sort all matches before paging. Each response includes the requested row slice, the effective query, counts, totals, next groups and an optional matching record. A page change preserves aggregates. The local controller and the provider contract are available from `vizintent/data-explorer`.

[Query providers](docs/QUERY-PROVIDERS.md) use `vizintent-query/1` for JSON over HTTP. `vizintent/query` exposes an async session with a single active request. Accept only the latest valid completion. Preserve the previous page on ordinary failures or cancellation. Clear it on access denial. Compute `total` after server-side access restrictions and `matched` after all user predicates. Group summaries and optional measure statistics (`count`, `sum`, `mean`, `min`, `max`) cover every match. A selected row must satisfy the same projection and predicates. The optional `vizintent/query-sqlite` provider runs the reads for one page in one transaction. The host supplies authorization on every request. See the [access and PII roadmap](docs/ACCESS-PLAN.md).

## Conversation contract

[Connected conversations](docs/CONVERSATION.md) accept a host-selected source and a planner. Each turn binds a validated operation to exact source fields before selecting a visual. A rendered result includes the plan, source schema, projected rows, eligible candidates, final engine, specification, SVG and computed answer. A clarification returns `needs-input`. The model cannot supply executable queries or introduce a new visual.

## Optional ranking contract

`vizintent/ranking` accepts a structured selection request, a reader question and trusted ranking plugins. It first runs the deterministic engine without truncating the eligible set. A plugin receives copies of key-sorted options with titles, descriptions and families. It must return every eligible key exactly once or abstain. A mapping key includes the shape and visual ID. Explicit preferences, empty and single-option decisions bypass plugins. Invalid results, exceptions, abstentions and asynchronous timeouts retain the baseline order with an explicit status. Existing `recommend()` and MCP behavior is unchanged.

`vizintent/benchmarks` scores [309 ranking questions](docs/RANKING.md) independently of the agent evaluation contract. The `vizintent-ranking/1` dataset groups questions by shape and split. Every eligible option is targeted once per group. The `vizintent-choices/1` model input omits the targets. Recorded `vizintent-predictions/1` results map case IDs to a letter choice, probabilities and elapsed milliseconds. Reports include the ordering, source, top-one and top-three counts, mean reciprocal rank, disagreements and fallback counts.

## Agent evaluation contract

Version 0.10.0 adds the [evaluation API](docs/EVALUATIONS.md) at `vizintent/evals`. A `vizintent-eval/1` dataset has its own version and cases with unique IDs, tasks, splits, prompts, inputs, reference parameters, expected answers and rationales. Prompt export includes only ID, task, prompt and input. Submitted answers are keyed by case ID. Each case passes when all decision, field, format and finding checks that apply to it pass. Missing answers stay in the denominator. Report reference replays separately from model runs.

## Agent interface

Version 0.9.0 exposes [nine deterministic agent tools](docs/AGENTS.md) over local MCP stdio and two programmatic interfaces. The portable plan and view versions remain `vizintent/1` and `vizintent-view/1`. Tool definitions include JSON input and output schemas. Each successful call returns the structured result and a JSON text representation. An unmet evidence requirement is a successful recommendation with `status: "needs-input"`. Invalid arguments return a tool error. Calls are stateless and use a fixed list of handlers. The optional skill guides interpretation. No model is needed for selection.

## Interactive views

Version 0.8.0 adds [Explorer plugins](docs/EXPLORERS.md). A `vizintent/1` plan may include an `explorer` contract for a registered plugin in the `explorers` family. The ID, version, role bindings and declared capabilities must match. A stable, unique key identifies each row. Contract roles refer to the plugin’s `accepts` map. Capabilities include ordered drill levels, categorical facets, inclusive number and date ranges, search fields and optional motion timing.

The separate [`vizintent-view/1` document](explorer.schema.json) records the plugin ID and version, filters, ranges, query, ordered path and selected key. Validate it against the active session with `restore`. The host provides the underlying records. Notifications, animation preferences and executable code stay local. Existing static plugins and plans remain supported.

## Quality and plugins

Version 0.7.0 adds [lint and accessibility reports, custom policies and scoped visualization plugins](docs/QUALITY.md). Existing `vizintent/1` plans remain supported. A plugin plan includes a `plugin` object with the ID and version. The selection stores its intent (or plugin ID), field roles and facts. The encoding must match the plugin’s declared roles. Loading and rendering require the same registration in a local registry. Registry settings and executable functions stay outside the plan.

## Portable visualization plan

`specify<T>(request)` accepts the selection or mapping arguments below. Supply `data` or `rows` with flat JSON records, or use role bindings alone for a metadata plan. An optional intent profile or the result of `profile(rows)` can guide intent selection. Mapping eligibility uses declared roles and facts until records are available. The selector never fetches the optional `source` string. A request with no eligible choice or an ineligible explicit preference throws. Use `recommend()` for a detailed list of exclusions.

The [machine-readable schema](schema.json) is generated from the same runtime definition as the TypeScript type `VisualizationSpec`. Schema version `vizintent/1` is independent of the engine version. Selection stores the chosen shape or intent, roles and facts. Encoding maps the selected visual's channels to columns. Layout declares a width of 300–4096, a unit label and shared or independent sparkline scales. Accessibility supplies a short name and a longer description, both overridable. Decision text and row count describe the original selection. Refresh them with `specify` when changing datasets.

`serialize(plan, 'json' | 'yaml' | 'yml')` and `parseSpec(text)` use this schema. The parser accepts JSON or a single YAML 1.2 document, rejects aliases and unknown tags and limits input to one million characters. `validate(value, rows?)` returns a discriminated result with either a checked spec or error strings. Validate with records to check eligibility against actual values. The spec omits the records. Check column names, titles, descriptions and counts for sensitive metadata before sharing.

`profile(rows)` counts distinct nonmissing values and absent, blank or null cells per column. It distinguishes finite numbers, booleans, ISO dates and zoned timestamps, strings, mixed and empty columns. Numeric text stays text. It computes numeric ranges and means, date ranges and maximum string lengths. The profiler scans all records and tracks distinct values in memory.

## Rendering plans

`render(plan, rows, {format:'svg' | 'html'})` returns a string. The default is standalone SVG. `visualize({ ...request, output })` combines selection and export. Its default is the specification object. JSON, YAML and YML return serialized specifications. SVG and HTML require flat records. A previously saved metadata-only plan can be used with records. Rendering rechecks the declared visual, its eligibility, field bindings and supplied facts without silently changing the choice. Refresh the plan after a change of meaning.

The two render paths share code with the playground. Intent layouts use the selected channels. Mapping layouts project each source column onto the role expected by that mapping, then compute its statistics and geometry. Supply complete values for mapping layouts, except nullable root predecessors and unlinked requirement tests. Use one row per cell or point where required, valid dependencies for a schedule and compatible boundaries for geographic joins. The regional layouts currently include Washington, Oregon, California and Nevada by postal code. For crowded layouts, inspect labels at the intended width and aggregate or filter as necessary.

The SVG has a short name and a longer description with observed summaries. HTML adds a visible caption and an expandable table of source columns bound by the encoding. Table and single-fact alternatives use the supplied record columns. Text labels are escaped. HTML includes the underlying values and works offline without scripts. The author is responsible for verifying the message, context, units and accessible equivalent of each visual. See [WAI complex images](https://www.w3.org/WAI/tutorials/images/complex/).

## Diagram options

A `vizintent/1` plan with a diagram mapping may include a top-level `diagram` object. The [diagram guide](docs/DIAGRAMS.md) describes modes, label limits, group membership and link semantics. The optional `mode` is `compact` or `presentation`. Omitted mode means compact. `render(plan, rows, {mode})` can override the layout for one export. Selection, eligibility and field bindings remain unchanged.

Use `diagramTypes()` to enumerate the 54 reference IDs and `diagramExample(id, mode?)` for a ready-to-render request with synthetic data and editorial context. Examples default to presentation. `mappingExample` continues to return a selection request without display options. Treat title, note, group labels, link details and descriptions as authored content when reusing a plan with new data.

## Mapping requests

A request with a `mapping` property selects the extended catalog. The [mapping index](docs/MAPPINGS.md) lists the shape and visual combinations. Calls without `mapping` use the intent and family contract below.

- `mappingCatalog()` returns a new list of 291 rules with stable `family/shape/visual` keys. Each rule declares its field types, facts, purpose, rationale, caveat and source.
- `mappingExample('charts/three')` returns an independent request with example rows, explicit field bindings and the fixture's assumptions. Caller data never inherits assumptions from a fixture. `mappingFacts()` gives the fact vocabulary.
- `mapping` selects one `family/shape` or `auto`. In automatic mode, matching uses the supplied role bindings or exact column names. An optional family narrows the candidates. A field used as an identifier in one shape can have a different meaning in another. Select a shape explicitly when semantics matter.
- With `fields` supplied, only those role-to-column pairs participate. Without it, the selector uses matching row keys. Duplicate role bindings, empty required columns, type mismatches and failed value checks exclude candidates. Metadata-only requests return a warning. Facts are names such as `volume`. The catalog download uses a leading plus sign to distinguish a required fact from a field.
- Specificity is the number of required roles plus required facts. Rank eligible candidates by decreasing specificity, then stable catalog order. A preference can promote an eligible visual ID or a full rule key. `limit` counts the recommendation and alternatives together. Exclusions include the rule key, missing terms and reasons. A request with no eligible mapping returns `needs-input`.
- The playground uses this API to select its visual and projects rows onto that option's required fields. The browser performs visualization-specific transforms and layout. A selection download contains a replayable `request` including the selected preference.

## 1. Scope

A recommendation connects a question to a supported visual form and a plan for its elements. The caller supplies the meaning of the data. The selector ranks choices for one question at a time. The renderer receives a plan, never permission to invent facts.

An application can call the selector before a query using field metadata. It can call it again with result rows to replace estimates with observed counts. An agent can first resolve the intent from prose. Only the structured selection step is deterministic.

## 2. Public interface

The package exports `recommend(request)`, `catalog()` and `vocabulary()`. The latter two return independent copies. TypeScript users can import `Request`, `Result`, `Candidate`, `Intent`, `Role`, `Fields`, `Profile`, `Fact`, `Family`, `Visual`, `Row` and `Rule` as types.

| Request member | Meaning |
| --- | --- |
| `intent` | One [reader goal](skills/vizintent/references/contract.md). Omit to select automatically with a family. |
| `family` | Choose from charts, sparklines or diagrams using input roles and evidence. Give either family or intent. Omit both for a clarification. |
| `fields` | Map semantic roles to nonempty source names, for instance `{"time":"week","value":"visits"}`. |
| `facts` | Array of supported evidence tokens. Absence of a fact means it is unconfirmed. |
| `rows` | Nonempty array of record objects. Supply prepared data at the desired grain. |
| `profile` | Summary information when raw rows are unavailable. Mutually exclusive with rows. |
| `prefer` | Visual ID to use if eligible. The original point total remains visible. |
| `limit` | Positive integer counting the winner and alternatives. Defaults to three. |

Do not include data in this call that you would not expose to your application. The selector runs in memory, makes no requests, and returns field names and profile statistics rather than rows. When using a hosted agent, its own handling of input is separate.

### Selecting from inputs

With a family, map fields explicitly or supply rows using exact role names. Unknown columns are ignored. The first supported shape selects a goal. Evaluate the rules for that goal within the family. The result includes a plain-language `basis`, field mappings and exclusions. Unsupported inputs yield `needs-input`. Preferences cannot override eligibility.

- Charts and sparklines first look for time plus value. Reference columns select monitoring. Ordinary time series select trend. Stacking requires evidence that the series are parts of a whole.
- Other chart inputs are considered in order of measured flows, numeric pairs, individual observations, categorical pairs with a value, then one category and a value. Confirmed parts select composition for a single category field. Cardinality and label length can change the ranking after the query runs.
- Diagrams first check steps for a schedule, dates, ownership or order. For endpoints, the precedence is states, messages, branching, reporting, hierarchy, prerequisites, payloads, components, then connections. A state log requires observed-event evidence. Only authoritative rules support permitted transitions.

The [shared examples](examples/decisions.mjs) include expected choices for regression tests. The selector receives just each request. Profiles can provide estimates before a query. Replace them with rows after it runs.

### Monitoring references

`monitor` and `spark-monitor` require unique periods within each series. Rank supplied ranges (99), warning thresholds with an optional critical cutoff (98), dispersion (97) and targets (96). These defaults prioritize explicit bounds. One candidate maps one reference set. Each mapped reference needs a numeric value at every measured point. An invalid pair excludes its own rule. Never assume a missing cutoff is zero. The [input guide](skills/vizintent/references/contract.md) defines roles and units.

### Profiling

With explicit fields, validate each mapped column against supplied rows. Nulls, empty strings and absent keys count as missing. Every mapped field needs at least one usable value. Numeric roles require finite numbers. Use ISO dates, timestamps with an explicit offset, or one consistent numeric unit for temporal positions. Supply a unique row per plotted cell or aggregate it upstream. The selector does not join, count events, bin, normalize, sort or resample the data.

With a reader intent and no explicit fields, inference is limited to at most two columns and the intents compare, rank, composition, trend, change, distribution, spark-trend and spark-volume. A single numeric column is a value. An unambiguous second string column becomes a category or ISO time. Multiple numeric columns, numeric identifiers and multi-column datasets deserve explicit roles. Inspect the returned fields before drawing.

Metadata profiles can specify positive integer counts `categoryCount`, `seriesCount`, `timeCount`, a nonnegative integer `maxLabelLength`, and booleans `hasNegative` and `hasMissing`. A profile cannot prove that paths are acyclic, task dates are ordered, flows are balanced or parts cover an entire population. With multiple reported series, requests for trend, comparison, composition, rank, matrix, change or sparklines must identify the series field.

### Compact time series

Choose the `sparklines` family with a [sparkline intent](skills/vizintent/references/contract.md). Map one numeric `value` per `time` and optional `series`. A series occupies one row. Require two measured periods per row. An explicit `target` is a numeric field in the value's units and can vary by series or time. Repeat a known constant as a separate column. See the [store example](examples/sparklines.json).

Align rows on the union of timestamps and use the same vertical scale for comparisons across rows. Label independent scales. A missing reading breaks the line and ends a streak. To show an interval missing from all rows, supply explicit nulls. A latest value refers to the last aligned period, even when missing. Change is the last reading minus the first. The gap is actual minus target. A streak counts consecutive positive or negative gaps ending at the latest period. A tie ends the run. Above target can be undesirable for measures such as defects.

## 3. Rules as Markdown

Each [chart](skills/vizintent/references/charts), [diagram](skills/vizintent/references/diagrams), [sparkline](skills/vizintent/references/sparklines) or [text option](skills/vizintent/references/alternatives) has one Markdown file. Its opening paragraph describes the fit. The next sections give an example, caveat, alternative and a JSON rule. Example entries include [line](skills/vizintent/references/charts/line.md), [state diagram](skills/vizintent/references/diagrams/state-diagram.md) and [table](skills/vizintent/references/alternatives/table.md).

| Rule member | Interpretation |
| --- | --- |
| `id` | Stable identifier matching the filename stem. The directory determines the family. |
| `intents` | A base score per supported intent. Omitted intents are outside this rule. |
| `mapping` | Output channel to field role. A trailing question mark makes a role optional. |
| `requires` | Evidence required for every supported intent. |
| `byIntent` | Extra evidence required for a particular question. |
| `exclude` | Signal to reason. A matching signal prevents selection. |
| `adjust` | Ordered triples of signal, signed points and explanation. |

Several channels may share the same role. Two different roles mapped to the same source field within one candidate are rejected. Incomplete or contradictory evidence cannot be repaired by a high score.

## 4. Selection and scoring

1. Validate the input and build the set of facts and derived signals.
2. Evaluate every rule for the intent and any requested preference. Collect all missing roles, missing facts and disqualifications for each rejected option.
3. For each eligible candidate, start with the intent's base points and add every matching adjustment once. The returned contributions sum to its score. The current rules use a 0–100 preference scale. These are design heuristics without statistical calibration.
4. Sort by descending score and then by ascending identifier. Honor an eligible explicit preference even when it scores lower. Warn on a tied winner or an ineligible preference.
5. Return the winner and at most `limit - 1` other eligible options. Exclusions are independent of that limit. If nothing qualifies, return a question and a null recommendation.

### Signals

| Signal | Trigger |
| --- | --- |
| grouped, records | A category is mapped, or records are available, respectively. Rows or named fields imply records. |
| singleCategory, fewCategories | One distinct category, or one through five, respectively. |
| tooManySlices, manyCategories | More than six categories, or more than twelve, respectively. |
| longLabels | Longest category label exceeds 16 Unicode code points. |
| multipleSeries, manySeries | A series field with unknown count or more than one series, or a known count above five, respectively. |
| singleTime, twoTimes | One or two distinct time positions, respectively. |
| denseTime | More than 48 distinct periods. This heuristic penalizes some tightly packed bars. |
| duplicatePeriod, incompleteKey | Repeated period within a monitored or sparkline series, or a missing time or mapped series identifier. |
| shortHistory, unpairedTarget | A monitored or sparkline series has fewer than two readings, or a measured reading lacks its mapped target. |
| invalidRange | A measured point lacks a bound, or low exceeds high. |
| invalidThreshold | A warning or mapped critical cutoff is missing, or critical is below the warning level. |
| invalidSpread | A standard deviation is missing or negative, or either endpoint is nonfinite. |
| negative, zeroTotal | A negative value exists, or all measured values are zero. Negative values also revoke the parts assumption. |
| emptyGroup, invalidSize | A group has no positive component for normalization, or a bubble size is nonpositive. |
| notTree | A directed cycle or more than one parent for a child. |
| reversedDates | A task ends before it begins. |

An unknown statistic does not activate a threshold. The one conservative exception is a mapped series with no count. Preserve its split. Missing values trigger a gap warning. Entirely absent periods, causal claims, sample representativeness and the truth of caller assertions need independent review.

### Worked ranking

For [weekly counts at eight branches](examples/trend.json), the small-multiples rule earns 80 base points and 17 for separating many series. The line rule earns 92 and loses 18 for crowding. The area options require additional evidence. The winner maps week to x, visits to y and branch to panel. Filtering the data down to three branches switches the winner to line.

For [permitted transitions](examples/transitions.json), a state diagram needs both `states` and `authoritative-rules`. Replacing the latter with `observed-events` [removes the recommendation](examples/ambiguous.json). Changing the question to `observed-transitions` then permits a diagram labelled with the scope of the log.

## 5. Result and renderer handoff

| Result member | Meaning |
| --- | --- |
| `version`, `status`, `intent` | Rule version, `recommended` or `needs-input`, and the requested or inferred goal or null. |
| `fields`, `profile` | Mappings and available statistics used to select. |
| `recommendation`, `alternatives` | The chosen candidate or null, plus other eligible candidates in rank order. |
| `exclusions` | Array of visual IDs with reasons for rejection within the evaluated set. |
| `warnings`, `question` | Caveats and, when needed, a clarification prompt. |

A candidate has `id`, `title`, `family`, `score`, `reasons`, `mapping`, `caution`, `alternative` and `rule`. Reasons contain signed points and explanations. The singular alternative is editorial guidance and can mention an option outside the catalog. The plural alternatives are scored outputs. Resolve the rule path relative to the skill's references directory.

A renderer should label units, retain source order where meaningful, distinguish missing observations, and provide a text equivalent. For diagrams, include the arrow meaning and mark ambiguous, hypothesized or observed relationships. Never rely on color alone. Verify the rendered result at its intended size.

Malformed requests throw `TypeError`. The CLI reads a single UTF-8 JSON object from a file or stdin. It emits JSON and exits successfully for either result status. Input or file errors produce a diagnostic on stderr and exit code 1.

## 6. Contributing

Edit the Markdown card, then add a representative decision and an exclusion case in [the tests](https://github.com/TriunaLabs/vizintent/blob/main/test/selection.test.mjs). New input tokens require updates to [the vocabulary](https://github.com/TriunaLabs/vizintent/blob/main/tools/catalog.mjs) and [the input guide](skills/vizintent/references/contract.md). Add derived checks in [the engine](https://github.com/TriunaLabs/vizintent/blob/main/src/index.mts). Record sources and explain why the proposed default is useful.

Run `npm ci`, `npm run check` and `npm pack`. The build generates the Markdown index and an intermediate module, then compiles the runtime and declarations. Commit updated files under `skills/vizintent` and `types`. The intermediate `src/catalog.mts` is ignored. The standalone skill needs only its own directory.

See [credits](ATTRIBUTION.md) for design influences and license notices.
