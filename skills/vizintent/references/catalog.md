# Visual catalog

Choose by [intent and evidence](contract.md). Each entry includes the exact scoring rule, an example and a tradeoff.
Roles alone do not guarantee eligibility. Check the evidence requirements in the entry.

## Charts

| Visual | Intent | Required roles |
| --- | --- | --- |
| [Area](charts/area.md) | trend | time, value |
| [Horizontal bar](charts/bar.md) | compare, rank, composition, change | value, category |
| [Box plot](charts/box-plot.md) | distribution, compare | category, value |
| [Bubble plot](charts/bubble.md) | relationship | x, y, size |
| [Column](charts/column.md) | compare, rank, change | category, value |
| [Donut](charts/donut.md) | composition | category, value |
| [Grouped bar](charts/grouped-bar.md) | compare, rank, change | category, value, series |
| [Heatmap](charts/heatmap.md) | matrix, compare, relationship | category, series, value |
| [Histogram](charts/histogram.md) | distribution | value |
| [Line](charts/line.md) | trend, change | time, value |
| [Lollipop](charts/lollipop.md) | rank, compare | value, category |
| [100% stacked bar](charts/percent-bar.md) | composition | category, value, series |
| [Range band](charts/range-band.md) | monitor | time, value, low, high |
| [Sankey](charts/sankey.md) | flow, observed-transitions | from, to, value |
| [Scatterplot](charts/scatter.md) | relationship, prioritize | x, y |
| [Slopegraph](charts/slope.md) | change, trend | time, value, series |
| [Small multiples](charts/small-multiples.md) | trend, compare | time, value, series |
| [Standard deviation band](charts/spread-band.md) | monitor | time, value, stdDev |
| [Stacked area](charts/stacked-area.md) | trend, composition | time, value, series |
| [Stacked bar](charts/stacked-bar.md) | composition, compare | category, value, series |
| [Target line](charts/target-line.md) | monitor | time, value, target |
| [Threshold line](charts/threshold-line.md) | monitor | time, value, threshold |
| [Treemap](charts/treemap.md) | composition, hierarchy | category, value |
| [Waterfall](charts/waterfall.md) | change | category, value, order |

## Diagrams

| Visual | Intent | Required roles |
| --- | --- | --- |
| [Architecture diagram](diagrams/architecture.md) | architecture, connections | from, to |
| [Data flow diagram](diagrams/data-flow.md) | data-flow, architecture, flow | from, to, label |
| [Dependency graph](diagrams/dependency.md) | dependencies, connections | from, to |
| [Entity relationship diagram](diagrams/er.md) | schema, connections | from, to, label |
| [Fishbone diagram](diagrams/fishbone.md) | causes | to, from, category |
| [Flowchart](diagrams/flowchart.md) | decisions, process | from, to |
| [Gantt chart](diagrams/gantt.md) | schedule, chronology | step, start, end |
| [Journey map](diagrams/journey.md) | journey, process | step, order, label |
| [Directed network](diagrams/network.md) | connections, dependencies, flow, observed-transitions, reporting, hierarchy | from, to |
| [Organization chart](diagrams/org-chart.md) | reporting, hierarchy | from, to |
| [Process steps](diagrams/process.md) | process, chronology | step, order |
| [Quadrant matrix](diagrams/quadrant.md) | prioritize, relationship | category, x, y |
| [Sequence diagram](diagrams/sequence.md) | sequence, handoffs, process | from, to, label, order |
| [State diagram](diagrams/state-diagram.md) | allowed-transitions, observed-transitions, process | from, to |
| [Swimlane](diagrams/swimlane.md) | handoffs, process | step, order, owner |
| [Timeline](diagrams/timeline.md) | chronology, schedule | step, time |
| [Hierarchy tree](diagrams/tree.md) | hierarchy, reporting | from, to |

## Sparklines

| Visual | Intent | Required roles |
| --- | --- | --- |
| [Area sparkline](sparklines/spark-area.md) | spark-volume, spark-trend | time, value |
| [Column sparkline](sparklines/spark-column.md) | spark-volume, spark-trend | time, value |
| [Deviation bars](sparklines/spark-deviation.md) | spark-target, spark-deviation, spark-streak | time, value, target |
| [Line sparkline](sparklines/spark-line.md) | spark-trend, spark-volume | time, value |
| [Range band sparkline](sparklines/spark-range-band.md) | spark-monitor | time, value, low, high |
| [Standard deviation band sparkline](sparklines/spark-spread-band.md) | spark-monitor | time, value, stdDev |
| [Target line](sparklines/spark-target-line.md) | spark-target, spark-monitor, spark-deviation, spark-streak | time, value, target |
| [Threshold line sparkline](sparklines/spark-threshold-line.md) | spark-monitor | time, value, threshold |
| [Win/loss](sparklines/spark-win-loss.md) | spark-streak, spark-target, spark-deviation | time, value, target |

## Alternatives

| Visual | Intent | Required roles |
| --- | --- | --- |
| [Short answer](alternatives/sentence.md) | summary, lookup, compare, change | See evidence |
| [Table](alternatives/table.md) | lookup, compare, matrix, rank | See evidence |
