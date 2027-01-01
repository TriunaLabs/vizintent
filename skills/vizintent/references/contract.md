# From question to input

Use one question per call. Choose the primary comparison, behavior or decision, then consult the [matching entries](catalog.md). Names below are exact machine tokens.

For a dashboard cell or table row, use a sparkline goal. Map one numeric `value` per `time` and optional `series`, with at least two readings in each series. For comparisons to a benchmark, map `target` to a separate numeric column in the same units. Repeat a known constant on each row. A tie is distinct from a missing reading. Supply explicit nulls for periods missing across every series.

## Choose from inputs

When the question is open, use a `family` of `charts`, `sparklines` or `diagrams` in place of `intent`. Supply explicit fields or rows with exact role names. The result explains its inferred intent in `basis`. A family never authorizes guessing facts. To ask a specific question, omit the family and set the intent.

For monitoring, provide time and a numeric value, with a series identifier for multiple tracks. These reference sets compete in a fixed order.

| Fields | Meaning | Points |
| --- | --- | --- |
| low, high | Supplied lower and upper bounds in the same units | 99 |
| threshold, optional critical | Warning cutoff and optional higher critical cutoff | 98 |
| stdDev | Nonnegative standard deviation paired with a mean in value | 97 |
| target | Explicit benchmark, including zero | 96 |

Keep one row per time and series. A paired field must be present for each measured value. A blank measurement is a gap. A range is independent of the reading. The standard deviation band represents mean ± one standard deviation. Use `limit: 4` to see all four valid references. Each candidate encodes one reference set.

## Reader goals

| Intent | Question | Typical roles |
| --- | --- | --- |
| compare | Which group is larger? | category, value, optional series |
| rank | Which comes first? | category, value |
| trend | What changed over time? | time, value, optional series |
| monitor | Which references explain a time series? | time, value, optional series and one or more reference sets |
| spark-monitor | Which references belong in a compact row? | same as monitor |
| spark-trend | Which way is each row moving? | time, value, optional series |
| spark-volume | How big was each period’s total? | time, value, optional series |
| spark-target | When did the value cross a benchmark? | time, value, target, optional series |
| spark-deviation | How far above or below target? | time, value, target, optional series |
| spark-streak | How long is the current run above or below target? | time, value, target, optional series |
| change | What shifted between snapshots or contributed to a change? | time, series, value or category, order, value |
| composition | What makes up the total? | category or time, value, optional series |
| matrix | Where do two classifications intersect? | category, series, value |
| relationship | How do two measurements vary together? | x, y, optional size |
| distribution | How are observations spread? | value, optional category |
| flow | What moves where and in what quantities? | from, to, optional value |
| decisions | Which condition selects which path? | from, to, label |
| process | What steps or branches make up the work? | step, order or from, to |
| handoffs | Who takes over at each stage? | step, order, owner |
| sequence | Which messages occur in what order? | from, to, label, order |
| allowed-transitions | Which state changes are permitted? | from, to, optional label |
| observed-transitions | Which changes actually happened? | from, to, optional label or value |
| connections | Which nodes link to each other? | from, to |
| dependencies | What must be ready first? | from, to |
| architecture | How do the components fit together? | from, to, optional category |
| data-flow | Which data moves between components? | from, to, label |
| hierarchy | What contains what? | from, to or category, series, value |
| reporting | Who reports to whom? | from, to |
| schema | How are entities related? | from, to, label |
| schedule | When do activities run? | step, start, end |
| chronology | What happened when? | step, time |
| prioritize | Which options meet two cutoffs? | category, x, y |
| causes | What could explain one effect? | from, to, category |
| journey | How does the experience change at each step? | step, order, label |
| lookup | What are the exact entries? | records |
| summary | What is the single takeaway? | single-fact |

## Field roles

`fields` maps roles to source column names or meaningful labels for concepts in a description. For example, `{"from":"sender","to":"recipient","label":"message","order":"eventNumber"}`. For a diagram in prose, use those same roles and provide the actual elements to the renderer. The selector does not invent nodes, parse natural language or execute queries.

- `category` names a group, item, branch or boundary. `series` subdivides groups or identifies a trajectory.
- `value`, `x`, `y` and `size` identify finite numeric measurements. Supply precomputed totals or individual measurements as the question requires.
- `time`, `start` and `end` accept numeric positions in a consistent unit, ISO dates (YYYY-MM-DD) or timestamps with a time zone. `order` identifies an explicit sequence.
- `from` and `to` are directed endpoints. Parent precedes child, manager precedes report, prerequisite precedes dependent. `label` names a message, condition, feeling or payload. `step` identifies an action or event and `owner` identifies a participant.

## Evidence vocabulary

`facts` is an array of statements the caller can support. Never add one just to raise a score.

| Fact | What the source establishes |
| --- | --- |
| parts | The values are mutually exclusive, nonnegative parts of a meaningful whole. |
| additive | Values can be meaningfully added in the units shown. |
| absolute | The reader needs absolute group totals as well as composition. |
| hierarchical | A parent-child structure is meaningful. |
| observations | Each value is a raw observation suitable for distribution analysis. |
| deltas | Signed contributions reconcile to a net change. |
| measured-flow | Link values are comparable measured quantities with known direction. |
| observed-events | The events actually occurred. |
| branching | Conditional paths affect the outcome. |
| handoffs | Responsibility changes between process steps. |
| messages | The source describes messages between actors. |
| states | Both endpoints are states of the same kind of subject. |
| authoritative-rules | A policy, specification or configuration establishes permitted transitions. |
| prerequisites | A directed link describes a prerequisite. |
| reporting-lines | The edges represent formal reporting. |
| components | Nodes represent system components. |
| payloads | The links identify transferred data. |
| entities | The source defines data entities and relationships. |
| thresholds | Cutoffs for both dimensions can be justified. |
| single-effect | The possible causes relate to a single named effect. |
| experience | The source documents participant experiences at the steps. |
| records | Exact entries are available. Inferred from rows or named fields. |
| single-fact | A single statement or exact difference answers the question. |

## Working with data

Pass either `rows` or a `profile`, or use fields and facts alone. Explicit field mappings disable automatic role inference. For example, `{"intent":"compare","fields":{"category":"branch","value":"visits"},"profile":{"categoryCount":8,"maxLabelLength":26}}`. Optional profile keys are `categoryCount`, `seriesCount`, `timeCount`, `maxLabelLength`, `hasNegative` and `hasMissing`. Provide `timeCount: 2` for a slopegraph with two distinct snapshots.

The optional `prefer` is an eligible visual ID such as `bar` or `state-diagram`. `limit` counts the winner as well as alternatives. Use `node scripts/cli.mjs --vocabulary` to list accepted names.

Inspect the returned channel mapping. If a relevant dimension has been dropped, specify the intended aggregation, split the view or choose an eligible alternative. Check missing periods and cells independently, since a row that was never recorded cannot be detected from a null check.
