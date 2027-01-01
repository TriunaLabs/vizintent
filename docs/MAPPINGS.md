# Deterministic chart and diagram mappings

[Open the explorer](https://triunalabs.github.io/vizintent/#mappings) · [Download every mapping and example](https://triunalabs.github.io/vizintent/mappings.json) · [Credits and license notices](../ATTRIBUTION.md)

Choose a shape or search for a visual. Each link below opens the corresponding example with that visual selected. The first result in the playground is the default for the active fields. A different visual can be selected for comparison.

The explorer covers the six decision trees and 39 gallery entries in [From Data to Viz](https://www.data-to-viz.com/) by Yan Holtz and Conor Healy, plus all 54 entries in [Diagram Design](https://github.com/cathrynlavery/diagram-design/blob/main/skills/diagram-design/references/visual-type-guide.md) by Cathryn Lavery. It includes additional variants described in those sources. The fixtures, rule order, explanations and data-driven SVGs are original to VizIntent.

## How selection works

1. Each example supplies field names, sample rows, assumptions and candidate visuals. A term starting with `+` in the JSON is a fact the user can change, such as whether a hierarchy has a single parent per child.
2. Every required field and assumption must be selected. Missing requirements stay visible in the interface. Selecting a blocked option restores only the inputs it needs.
3. Among eligible candidates, the option using the most fields and assumptions comes first. Ties retain the order in the example. If none qualify, the picker explains which inputs are missing.
4. The input table follows the checked fields. Each visual uses the values in its required columns. See the [package specification](../SPEC.md) for the ranking and evidence checks.

The explorer uses the npm selector. The JSON includes source revisions, field requirements, examples, preferred results and alternatives. Use a shape such as `charts/three` with `mappingExample()` and pass the result to `recommend()`.

To change a mapping, edit the [chart](../src/mappings/charts.mjs) or [diagram](../src/mappings/diagrams.mjs) fixtures. Run `npm run build` and `node playground/mappings/docs.mjs` to rebuild this index and `npm run build --prefix playground` to verify it.

## Chart shapes

### Numeric

| Input | Visuals to explore |
| --- | --- |
| One numeric variable | [Histogram](https://triunalabs.github.io/vizintent/#mappings/charts/single/histogram) · [Box plot](https://triunalabs.github.io/vizintent/#mappings/charts/single/boxplot) · [Density plot](https://triunalabs.github.io/vizintent/#mappings/charts/single/density) |
| Two measurements per item | [Scatter plot](https://triunalabs.github.io/vizintent/#mappings/charts/pairs/scatter) · [Histogram](https://triunalabs.github.io/vizintent/#mappings/charts/pairs/histogram) · [Box plot](https://triunalabs.github.io/vizintent/#mappings/charts/pairs/boxplot) |
| Many overlapping pairs | [2D density](https://triunalabs.github.io/vizintent/#mappings/charts/dense/density2d) · [Scatter with margins](https://triunalabs.github.io/vizintent/#mappings/charts/dense/joint) · [Scatter plot](https://triunalabs.github.io/vizintent/#mappings/charts/dense/scatter) · [Density plot](https://triunalabs.github.io/vizintent/#mappings/charts/dense/density) · [Violin plot](https://triunalabs.github.io/vizintent/#mappings/charts/dense/violin) |
| Ordered pairs | [Line chart](https://triunalabs.github.io/vizintent/#mappings/charts/ordered/line) · [Connected scatter](https://triunalabs.github.io/vizintent/#mappings/charts/ordered/connectedscatter) · [Area chart](https://triunalabs.github.io/vizintent/#mappings/charts/ordered/area) · [Scatter plot](https://triunalabs.github.io/vizintent/#mappings/charts/ordered/scatter) |
| Three numeric measures | [Bubble chart](https://triunalabs.github.io/vizintent/#mappings/charts/three/bubble) · [3D scatter](https://triunalabs.github.io/vizintent/#mappings/charts/three/scatter3d) · [Scatter plot](https://triunalabs.github.io/vizintent/#mappings/charts/three/scatter) · [Box plot](https://triunalabs.github.io/vizintent/#mappings/charts/three/boxplot) · [Violin plot](https://triunalabs.github.io/vizintent/#mappings/charts/three/violin) |
| Height on a coordinate grid | [Surface plot](https://triunalabs.github.io/vizintent/#mappings/charts/surface/surface) · [3D scatter](https://triunalabs.github.io/vizintent/#mappings/charts/surface/scatter3d) · [Heatmap](https://triunalabs.github.io/vizintent/#mappings/charts/surface/heatmap) · [Scatter plot](https://triunalabs.github.io/vizintent/#mappings/charts/surface/scatter) |
| Index and two measures | [Stacked area](https://triunalabs.github.io/vizintent/#mappings/charts/two-series/stackedarea) · [Streamgraph](https://triunalabs.github.io/vizintent/#mappings/charts/two-series/streamgraph) · [Line chart](https://triunalabs.github.io/vizintent/#mappings/charts/two-series/line) · [Small multiple areas](https://triunalabs.github.io/vizintent/#mappings/charts/two-series/smallareas) · [Area chart](https://triunalabs.github.io/vizintent/#mappings/charts/two-series/area) · [Connected scatter](https://triunalabs.github.io/vizintent/#mappings/charts/two-series/connectedscatter) |
| Several ordered measures | [Stacked area](https://triunalabs.github.io/vizintent/#mappings/charts/wide/stackedarea) · [Streamgraph](https://triunalabs.github.io/vizintent/#mappings/charts/wide/streamgraph) · [Line chart](https://triunalabs.github.io/vizintent/#mappings/charts/wide/line) · [Small multiple areas](https://triunalabs.github.io/vizintent/#mappings/charts/wide/smallareas) · [Area chart](https://triunalabs.github.io/vizintent/#mappings/charts/wide/area) |
| Several measures per observation | [Correlogram](https://triunalabs.github.io/vizintent/#mappings/charts/multi/correlogram) · [PCA projection](https://triunalabs.github.io/vizintent/#mappings/charts/multi/pca) · [Heatmap](https://triunalabs.github.io/vizintent/#mappings/charts/multi/heatmap) · [Dendrogram](https://triunalabs.github.io/vizintent/#mappings/charts/multi/dendrogram) · [Parallel coordinates](https://triunalabs.github.io/vizintent/#mappings/charts/multi/parallel) · [Box plot](https://triunalabs.github.io/vizintent/#mappings/charts/multi/boxplot) · [Violin plot](https://triunalabs.github.io/vizintent/#mappings/charts/multi/violin) · [Ridgeline plot](https://triunalabs.github.io/vizintent/#mappings/charts/multi/ridgeline) · [Scatter plot](https://triunalabs.github.io/vizintent/#mappings/charts/multi/scatter) |

### Categorical

| Input | Visuals to explore |
| --- | --- |
| One category per record | [Bar chart](https://triunalabs.github.io/vizintent/#mappings/charts/counts/barplot) · [Lollipop chart](https://triunalabs.github.io/vizintent/#mappings/charts/counts/lollipop) · [Word cloud](https://triunalabs.github.io/vizintent/#mappings/charts/counts/wordcloud) · [Heatmap](https://triunalabs.github.io/vizintent/#mappings/charts/counts/heatmap) · [Doughnut chart](https://triunalabs.github.io/vizintent/#mappings/charts/counts/donut) · [Pie chart](https://triunalabs.github.io/vizintent/#mappings/charts/counts/pie) · [Treemap](https://triunalabs.github.io/vizintent/#mappings/charts/counts/treemap) · [Circle packing](https://triunalabs.github.io/vizintent/#mappings/charts/counts/circularpacking) |
| Two independent lists | [Venn diagram](https://triunalabs.github.io/vizintent/#mappings/charts/sets/venn) · [Bar chart](https://triunalabs.github.io/vizintent/#mappings/charts/sets/barplot) |
| Nested category counts | [Dendrogram](https://triunalabs.github.io/vizintent/#mappings/charts/nested-counts/dendrogram) · [Treemap](https://triunalabs.github.io/vizintent/#mappings/charts/nested-counts/treemap) · [Circle packing](https://triunalabs.github.io/vizintent/#mappings/charts/nested-counts/circularpacking) · [Sunburst](https://triunalabs.github.io/vizintent/#mappings/charts/nested-counts/sunburst) · [Bar chart](https://triunalabs.github.io/vizintent/#mappings/charts/nested-counts/barplot) |
| Two categories per record | [Heatmap](https://triunalabs.github.io/vizintent/#mappings/charts/cross-counts/heatmap) · [Grouped bars](https://triunalabs.github.io/vizintent/#mappings/charts/cross-counts/grouped) · [Lollipop chart](https://triunalabs.github.io/vizintent/#mappings/charts/cross-counts/lollipop) · [Stacked bars](https://triunalabs.github.io/vizintent/#mappings/charts/cross-counts/stacked) · [Sankey diagram](https://triunalabs.github.io/vizintent/#mappings/charts/cross-counts/sankey) · [Grouped scatter](https://triunalabs.github.io/vizintent/#mappings/charts/cross-counts/groupedscatter) · [Parallel coordinates](https://triunalabs.github.io/vizintent/#mappings/charts/cross-counts/parallel) · [Radar chart](https://triunalabs.github.io/vizintent/#mappings/charts/cross-counts/spider) · [Bar chart](https://triunalabs.github.io/vizintent/#mappings/charts/cross-counts/barplot) |
| Linked categories | [Network graph](https://triunalabs.github.io/vizintent/#mappings/charts/relations/network) · [Arc diagram](https://triunalabs.github.io/vizintent/#mappings/charts/relations/arc) · [Heatmap](https://triunalabs.github.io/vizintent/#mappings/charts/relations/heatmap) · [Chord diagram](https://triunalabs.github.io/vizintent/#mappings/charts/relations/chord) · [Sankey diagram](https://triunalabs.github.io/vizintent/#mappings/charts/relations/sankey) · [Bar chart](https://triunalabs.github.io/vizintent/#mappings/charts/relations/barplot) |

### Numbers & categories

| Input | Visuals to explore |
| --- | --- |
| One value per category | [Bar chart](https://triunalabs.github.io/vizintent/#mappings/charts/groups/barplot) · [Lollipop chart](https://triunalabs.github.io/vizintent/#mappings/charts/groups/lollipop) · [Heatmap](https://triunalabs.github.io/vizintent/#mappings/charts/groups/heatmap) · [Word cloud](https://triunalabs.github.io/vizintent/#mappings/charts/groups/wordcloud) · [Treemap](https://triunalabs.github.io/vizintent/#mappings/charts/groups/treemap) · [Doughnut chart](https://triunalabs.github.io/vizintent/#mappings/charts/groups/donut) · [Pie chart](https://triunalabs.github.io/vizintent/#mappings/charts/groups/pie) · [Circle packing](https://triunalabs.github.io/vizintent/#mappings/charts/groups/circularpacking) · [Box plot](https://triunalabs.github.io/vizintent/#mappings/charts/groups/boxplot) |
| Many observations per category | [Box plot](https://triunalabs.github.io/vizintent/#mappings/charts/samples/boxplot) · [Violin plot](https://triunalabs.github.io/vizintent/#mappings/charts/samples/violin) · [Ridgeline plot](https://triunalabs.github.io/vizintent/#mappings/charts/samples/ridgeline) · [Histogram](https://triunalabs.github.io/vizintent/#mappings/charts/samples/histogram) · [Density plot](https://triunalabs.github.io/vizintent/#mappings/charts/samples/density) |
| One profile per group | [Radar chart](https://triunalabs.github.io/vizintent/#mappings/charts/profiles/spider) · [Parallel coordinates](https://triunalabs.github.io/vizintent/#mappings/charts/profiles/parallel) · [Grouped bars](https://triunalabs.github.io/vizintent/#mappings/charts/profiles/grouped) · [Heatmap](https://triunalabs.github.io/vizintent/#mappings/charts/profiles/heatmap) · [Bar chart](https://triunalabs.github.io/vizintent/#mappings/charts/profiles/barplot) · [Lollipop chart](https://triunalabs.github.io/vizintent/#mappings/charts/profiles/lollipop) |
| Several measures by group | [Grouped scatter](https://triunalabs.github.io/vizintent/#mappings/charts/by-group/groupedscatter) · [Box plot](https://triunalabs.github.io/vizintent/#mappings/charts/by-group/boxplot) · [Violin plot](https://triunalabs.github.io/vizintent/#mappings/charts/by-group/violin) · [PCA projection](https://triunalabs.github.io/vizintent/#mappings/charts/by-group/pca) · [Correlogram](https://triunalabs.github.io/vizintent/#mappings/charts/by-group/correlogram) · [2D density](https://triunalabs.github.io/vizintent/#mappings/charts/by-group/density2d) · [Scatter plot](https://triunalabs.github.io/vizintent/#mappings/charts/by-group/scatter) |
| One value per subgroup | [Heatmap](https://triunalabs.github.io/vizintent/#mappings/charts/subgroups/heatmap) · [Grouped bars](https://triunalabs.github.io/vizintent/#mappings/charts/subgroups/grouped) · [Lollipop chart](https://triunalabs.github.io/vizintent/#mappings/charts/subgroups/lollipop) · [Grouped scatter](https://triunalabs.github.io/vizintent/#mappings/charts/subgroups/groupedscatter) · [Stacked bars](https://triunalabs.github.io/vizintent/#mappings/charts/subgroups/stacked) · [Sankey diagram](https://triunalabs.github.io/vizintent/#mappings/charts/subgroups/sankey) · [Parallel coordinates](https://triunalabs.github.io/vizintent/#mappings/charts/subgroups/parallel) · [Radar chart](https://triunalabs.github.io/vizintent/#mappings/charts/subgroups/spider) · [Bar chart](https://triunalabs.github.io/vizintent/#mappings/charts/subgroups/barplot) |
| Repeated measurements per subgroup | [Box plot](https://triunalabs.github.io/vizintent/#mappings/charts/repeat/boxplot) · [Violin plot](https://triunalabs.github.io/vizintent/#mappings/charts/repeat/violin) · [Ridgeline plot](https://triunalabs.github.io/vizintent/#mappings/charts/repeat/ridgeline) · [Histogram](https://triunalabs.github.io/vizintent/#mappings/charts/repeat/histogram) |
| One value per nested category | [Treemap](https://triunalabs.github.io/vizintent/#mappings/charts/leaves/treemap) · [Sunburst](https://triunalabs.github.io/vizintent/#mappings/charts/leaves/sunburst) · [Circle packing](https://triunalabs.github.io/vizintent/#mappings/charts/leaves/circularpacking) · [Dendrogram](https://triunalabs.github.io/vizintent/#mappings/charts/leaves/dendrogram) · [Bar chart](https://triunalabs.github.io/vizintent/#mappings/charts/leaves/barplot) |
| Repeated values within a hierarchy | [Box plot](https://triunalabs.github.io/vizintent/#mappings/charts/nested-repeat/boxplot) · [Violin plot](https://triunalabs.github.io/vizintent/#mappings/charts/nested-repeat/violin) · [Ridgeline plot](https://triunalabs.github.io/vizintent/#mappings/charts/nested-repeat/ridgeline) · [Histogram](https://triunalabs.github.io/vizintent/#mappings/charts/nested-repeat/histogram) |
| Repeating seasonal categories | [Circular bar chart](https://triunalabs.github.io/vizintent/#mappings/charts/cyclic/circularbarplot) · [Bar chart](https://triunalabs.github.io/vizintent/#mappings/charts/cyclic/barplot) · [Line chart](https://triunalabs.github.io/vizintent/#mappings/charts/cyclic/line) |
| Weighted pairs of labels | [Sankey diagram](https://triunalabs.github.io/vizintent/#mappings/charts/links/sankey) · [Chord diagram](https://triunalabs.github.io/vizintent/#mappings/charts/links/chord) · [Heatmap](https://triunalabs.github.io/vizintent/#mappings/charts/links/heatmap) · [Network graph](https://triunalabs.github.io/vizintent/#mappings/charts/links/network) · [Arc diagram](https://triunalabs.github.io/vizintent/#mappings/charts/links/arc) |

### Maps

| Input | Visuals to explore |
| --- | --- |
| Latitude and longitude | [Point map](https://triunalabs.github.io/vizintent/#mappings/charts/points/map) · [Hexbin map](https://triunalabs.github.io/vizintent/#mappings/charts/points/hexbinmap) |
| A value at each location | [Bubble map](https://triunalabs.github.io/vizintent/#mappings/charts/places/bubblemap) · [Point map](https://triunalabs.github.io/vizintent/#mappings/charts/places/map) · [Hexbin map](https://triunalabs.github.io/vizintent/#mappings/charts/places/hexbinmap) |
| Route endpoints | [Connection map](https://triunalabs.github.io/vizintent/#mappings/charts/routes/connection) · [Point map](https://triunalabs.github.io/vizintent/#mappings/charts/routes/map) |
| Regions with rates and totals | [Choropleth](https://triunalabs.github.io/vizintent/#mappings/charts/regions/choropleth) · [Cartogram](https://triunalabs.github.io/vizintent/#mappings/charts/regions/cartogram) · [Bar chart](https://triunalabs.github.io/vizintent/#mappings/charts/regions/barplot) |

### Time series

| Input | Visuals to explore |
| --- | --- |
| One reading per period | [Line chart](https://triunalabs.github.io/vizintent/#mappings/charts/timeline/line) · [Area chart](https://triunalabs.github.io/vizintent/#mappings/charts/timeline/area) · [Bar chart](https://triunalabs.github.io/vizintent/#mappings/charts/timeline/barplot) · [Lollipop chart](https://triunalabs.github.io/vizintent/#mappings/charts/timeline/lollipop) · [Box plot](https://triunalabs.github.io/vizintent/#mappings/charts/timeline/boxplot) · [Violin plot](https://triunalabs.github.io/vizintent/#mappings/charts/timeline/violin) · [Ridgeline plot](https://triunalabs.github.io/vizintent/#mappings/charts/timeline/ridgeline) |
| Measurements over time by series | [Stacked area](https://triunalabs.github.io/vizintent/#mappings/charts/series/stackedarea) · [Streamgraph](https://triunalabs.github.io/vizintent/#mappings/charts/series/streamgraph) · [Line chart](https://triunalabs.github.io/vizintent/#mappings/charts/series/line) · [Heatmap](https://triunalabs.github.io/vizintent/#mappings/charts/series/heatmap) · [Small multiple areas](https://triunalabs.github.io/vizintent/#mappings/charts/series/smallareas) · [Connected scatter](https://triunalabs.github.io/vizintent/#mappings/charts/series/connectedscatter) · [Box plot](https://triunalabs.github.io/vizintent/#mappings/charts/series/boxplot) · [Violin plot](https://triunalabs.github.io/vizintent/#mappings/charts/series/violin) · [Ridgeline plot](https://triunalabs.github.io/vizintent/#mappings/charts/series/ridgeline) · [Area chart](https://triunalabs.github.io/vizintent/#mappings/charts/series/area) |

### Networks

| Input | Visuals to explore |
| --- | --- |
| Edges with node attributes | [Hive plot](https://triunalabs.github.io/vizintent/#mappings/charts/edges/hive) · [Sankey diagram](https://triunalabs.github.io/vizintent/#mappings/charts/edges/sankey) · [Chord diagram](https://triunalabs.github.io/vizintent/#mappings/charts/edges/chord) · [Heatmap](https://triunalabs.github.io/vizintent/#mappings/charts/edges/heatmap) · [Network graph](https://triunalabs.github.io/vizintent/#mappings/charts/edges/network) · [Arc diagram](https://triunalabs.github.io/vizintent/#mappings/charts/edges/arc) |
| Square adjacency matrix | [Heatmap](https://triunalabs.github.io/vizintent/#mappings/charts/matrix/heatmap) · [Chord diagram](https://triunalabs.github.io/vizintent/#mappings/charts/matrix/chord) · [Arc diagram](https://triunalabs.github.io/vizintent/#mappings/charts/matrix/arc) · [Network graph](https://triunalabs.github.io/vizintent/#mappings/charts/matrix/network) · [Sankey diagram](https://triunalabs.github.io/vizintent/#mappings/charts/matrix/sankey) |
| Paths through a hierarchy | [Treemap](https://triunalabs.github.io/vizintent/#mappings/charts/hierarchy/treemap) · [Sunburst](https://triunalabs.github.io/vizintent/#mappings/charts/hierarchy/sunburst) · [Circle packing](https://triunalabs.github.io/vizintent/#mappings/charts/hierarchy/circularpacking) · [Sankey diagram](https://triunalabs.github.io/vizintent/#mappings/charts/hierarchy/sankey) · [Dendrogram](https://triunalabs.github.io/vizintent/#mappings/charts/hierarchy/dendrogram) |
| A weight on each tree edge | [Sankey diagram](https://triunalabs.github.io/vizintent/#mappings/charts/transfers/sankey) · [Chord diagram](https://triunalabs.github.io/vizintent/#mappings/charts/transfers/chord) · [Dendrogram](https://triunalabs.github.io/vizintent/#mappings/charts/transfers/dendrogram) · [Network graph](https://triunalabs.github.io/vizintent/#mappings/charts/transfers/network) |
| Cross-links between nested groups | [Hierarchical edge bundling](https://triunalabs.github.io/vizintent/#mappings/charts/bundles/bundle) · [Network graph](https://triunalabs.github.io/vizintent/#mappings/charts/bundles/network) · [Arc diagram](https://triunalabs.github.io/vizintent/#mappings/charts/bundles/arc) |

## Diagram examples

### Systems & software

| Input | Visuals to explore |
| --- | --- |
| Connected software components | [Architecture](https://triunalabs.github.io/vizintent/#mappings/diagrams/architecture/architecture) |
| Connections before and after a change | [Architecture delta](https://triunalabs.github.io/vizintent/#mappings/diagrams/architecture-delta/architecture-delta) · [Architecture](https://triunalabs.github.io/vizintent/#mappings/diagrams/architecture-delta/architecture) |
| Existing tools by department | [IT current-state](https://triunalabs.github.io/vizintent/#mappings/diagrams/it-state/it-state) · [Nested](https://triunalabs.github.io/vizintent/#mappings/diagrams/it-state/nested) |
| Ordered messages between actors | [Sequence](https://triunalabs.github.io/vizintent/#mappings/diagrams/sequence/sequence) · [Data flow](https://triunalabs.github.io/vizintent/#mappings/diagrams/sequence/data-flow) · [Architecture](https://triunalabs.github.io/vizintent/#mappings/diagrams/sequence/architecture) |
| Entities and cardinality | [ER / data model](https://triunalabs.github.io/vizintent/#mappings/diagrams/er/er) |
| Commits and merge parents | [Git graph](https://triunalabs.github.io/vizintent/#mappings/diagrams/git-graph/git-graph) · [Dependency graph](https://triunalabs.github.io/vizintent/#mappings/diagrams/git-graph/dependency) |
| Software placed on hosts | [Deployment](https://triunalabs.github.io/vizintent/#mappings/diagrams/deployment/deployment) · [Nested](https://triunalabs.github.io/vizintent/#mappings/diagrams/deployment/nested) · [Architecture](https://triunalabs.github.io/vizintent/#mappings/diagrams/deployment/architecture) |
| Items and prerequisites | [Dependency graph](https://triunalabs.github.io/vizintent/#mappings/diagrams/dependency/dependency) |
| Classes with operations and inheritance | [UML class](https://triunalabs.github.io/vizintent/#mappings/diagrams/uml-class/uml-class) · [Tree](https://triunalabs.github.io/vizintent/#mappings/diagrams/uml-class/tree) |
| Physical tables and key constraints | [Database schema](https://triunalabs.github.io/vizintent/#mappings/diagrams/db-schema/db-schema) |
| Commands, recorded events and views | [Event modeling](https://triunalabs.github.io/vizintent/#mappings/diagrams/event-modeling/event-modeling) · [Steps](https://triunalabs.github.io/vizintent/#mappings/diagrams/event-modeling/steps) |
| Fields with bit offsets and lengths | [Packet structure](https://triunalabs.github.io/vizintent/#mappings/diagrams/packet-structure/packet-structure) |
| Ordered nodes and a list of dependencies | [Arc diagram](https://triunalabs.github.io/vizintent/#mappings/diagrams/arc/arc) · [Dependency graph](https://triunalabs.github.io/vizintent/#mappings/diagrams/arc/dependency) |

### Workflows

| Input | Visuals to explore |
| --- | --- |
| Decisions with named outcomes | [Flowchart](https://triunalabs.github.io/vizintent/#mappings/diagrams/flowchart/flowchart) |
| Rules for changing state | [State machine](https://triunalabs.github.io/vizintent/#mappings/diagrams/state/state) · [Flowchart](https://triunalabs.github.io/vizintent/#mappings/diagrams/state/flowchart) |
| An ordered method | [Steps](https://triunalabs.github.io/vizintent/#mappings/diagrams/steps/steps) |
| Work handed between owners | [Swimlane](https://triunalabs.github.io/vizintent/#mappings/diagrams/swimlane/swimlane) · [Steps](https://triunalabs.github.io/vizintent/#mappings/diagrams/swimlane/steps) |
| A cycle with a feedback step | [Loop](https://triunalabs.github.io/vizintent/#mappings/diagrams/loop/loop) · [Steps](https://triunalabs.github.io/vizintent/#mappings/diagrams/loop/steps) |
| Steps with owners and outputs | [Process](https://triunalabs.github.io/vizintent/#mappings/diagrams/process/process) · [Swimlane](https://triunalabs.github.io/vizintent/#mappings/diagrams/process/swimlane) · [Steps](https://triunalabs.github.io/vizintent/#mappings/diagrams/process/steps) |
| Candidate causes of one effect | [Fishbone](https://triunalabs.github.io/vizintent/#mappings/diagrams/fishbone/fishbone) · [Tree](https://triunalabs.github.io/vizintent/#mappings/diagrams/fishbone/tree) |
| Document movement and review | [Procedure chart](https://triunalabs.github.io/vizintent/#mappings/diagrams/procedure-chart/procedure-chart) · [Swimlane](https://triunalabs.github.io/vizintent/#mappings/diagrams/procedure-chart/swimlane) · [Steps](https://triunalabs.github.io/vizintent/#mappings/diagrams/procedure-chart/steps) |

### Planning & people

| Input | Visuals to explore |
| --- | --- |
| Milestones on specific dates | [Timeline](https://triunalabs.github.io/vizintent/#mappings/diagrams/timeline/timeline) |
| Initiatives by effort and impact | [Quadrant](https://triunalabs.github.io/vizintent/#mappings/diagrams/quadrant/quadrant) · [Scatter plot](https://triunalabs.github.io/vizintent/#mappings/diagrams/quadrant/scatter) |
| Roles and their managers | [Org chart](https://triunalabs.github.io/vizintent/#mappings/diagrams/org-chart/org-chart) · [Tree](https://triunalabs.github.io/vizintent/#mappings/diagrams/org-chart/tree) |
| Tasks with date intervals | [Gantt](https://triunalabs.github.io/vizintent/#mappings/diagrams/gantt/gantt) · [Timeline](https://triunalabs.github.io/vizintent/#mappings/diagrams/gantt/timeline) |
| User needs and component maturity | [Wardley map](https://triunalabs.github.io/vizintent/#mappings/diagrams/wardley/wardley) · [Dependency graph](https://triunalabs.github.io/vizintent/#mappings/diagrams/wardley/dependency) · [Scatter plot](https://triunalabs.github.io/vizintent/#mappings/diagrams/wardley/scatter) |
| Work items by status and capacity | [Kanban](https://triunalabs.github.io/vizintent/#mappings/diagrams/kanban/kanban) |
| Stages, actions and sentiment | [User journey](https://triunalabs.github.io/vizintent/#mappings/diagrams/journey/journey) · [Steps](https://triunalabs.github.io/vizintent/#mappings/diagrams/journey/steps) · [Line chart](https://triunalabs.github.io/vizintent/#mappings/diagrams/journey/line) |
| Visible service and backstage work | [Service blueprint](https://triunalabs.github.io/vizintent/#mappings/diagrams/service-blueprint/service-blueprint) · [Steps](https://triunalabs.github.io/vizintent/#mappings/diagrams/service-blueprint/steps) |
| User activities split across releases | [Story map](https://triunalabs.github.io/vizintent/#mappings/diagrams/story-map/story-map) |
| Requirements linked to design and tests | [Requirement traceability](https://triunalabs.github.io/vizintent/#mappings/diagrams/requirement-traceability/requirement-traceability) |
| Durations and predecessors | [Schedule network](https://triunalabs.github.io/vizintent/#mappings/diagrams/schedule-network/schedule-network) · [Dependency graph](https://triunalabs.github.io/vizintent/#mappings/diagrams/schedule-network/dependency) |

### Measures & comparisons

| Input | Visuals to explore |
| --- | --- |
| Teams rated on comparable criteria | [Radar / Spider](https://triunalabs.github.io/vizintent/#mappings/diagrams/radar/radar) · [Bar chart](https://triunalabs.github.io/vizintent/#mappings/diagrams/radar/bar) |
| A measure around a cycle | [Polar chart](https://triunalabs.github.io/vizintent/#mappings/diagrams/polar/polar) · [Line chart](https://triunalabs.github.io/vizintent/#mappings/diagrams/polar/line) · [Bar chart](https://triunalabs.github.io/vizintent/#mappings/diagrams/polar/bar) |
| Counts through successive stages | [Pyramid / funnel](https://triunalabs.github.io/vizintent/#mappings/diagrams/pyramid/pyramid) · [Bar chart](https://triunalabs.github.io/vizintent/#mappings/diagrams/pyramid/bar) · [Steps](https://triunalabs.github.io/vizintent/#mappings/diagrams/pyramid/steps) |
| One amount for each region | [Bar chart](https://triunalabs.github.io/vizintent/#mappings/diagrams/bar/bar) |
| A starting balance and signed changes | [Waterfall](https://triunalabs.github.io/vizintent/#mappings/diagrams/waterfall/waterfall) · [Bar chart](https://triunalabs.github.io/vizintent/#mappings/diagrams/waterfall/bar) |
| Proportions within departments | [Treemap](https://triunalabs.github.io/vizintent/#mappings/diagrams/treemap/treemap) · [Heatmap](https://triunalabs.github.io/vizintent/#mappings/diagrams/treemap/heatmap) |
| Two classifications and a value | [Heatmap](https://triunalabs.github.io/vizintent/#mappings/diagrams/heatmap/heatmap) |
| An ordered numeric series | [Line chart](https://triunalabs.github.io/vizintent/#mappings/diagrams/line/line) · [Bar chart](https://triunalabs.github.io/vizintent/#mappings/diagrams/line/bar) |
| A pair of numeric coordinates | [Scatter plot](https://triunalabs.github.io/vizintent/#mappings/diagrams/scatter/scatter) |
| Transfers that split and merge | [Sankey](https://triunalabs.github.io/vizintent/#mappings/diagrams/sankey/sankey) · [Heatmap](https://triunalabs.github.io/vizintent/#mappings/diagrams/sankey/heatmap) |
| A count out of one hundred | [Unit grid](https://triunalabs.github.io/vizintent/#mappings/diagrams/unit-grid/unit-grid) · [Bar chart](https://triunalabs.github.io/vizintent/#mappings/diagrams/unit-grid/bar) |
| Two readings per named item | [Slopegraph](https://triunalabs.github.io/vizintent/#mappings/diagrams/slope/slope) · [Bar chart](https://triunalabs.github.io/vizintent/#mappings/diagrams/slope/bar) |
| Rank across snapshots | [Bump chart](https://triunalabs.github.io/vizintent/#mappings/diagrams/bump/bump) |
| Individual observations on one axis | [Beeswarm](https://triunalabs.github.io/vizintent/#mappings/diagrams/beeswarm/beeswarm) |
| Magnitude at each row and column | [Punch card](https://triunalabs.github.io/vizintent/#mappings/diagrams/punch/punch) · [Heatmap](https://triunalabs.github.io/vizintent/#mappings/diagrams/punch/heatmap) |
| Positions with a size measure | [Bubble chart](https://triunalabs.github.io/vizintent/#mappings/diagrams/bubble/bubble) · [Scatter plot](https://triunalabs.github.io/vizintent/#mappings/diagrams/bubble/scatter) |
| Individual readings grouped for quartiles | [Box plot](https://triunalabs.github.io/vizintent/#mappings/diagrams/boxplot/boxplot) |
| Distributions in sequence | [Ridgeline plot](https://triunalabs.github.io/vizintent/#mappings/diagrams/ridgeline/ridgeline) · [Box plot](https://triunalabs.github.io/vizintent/#mappings/diagrams/ridgeline/boxplot) |

### Structures & space

| Input | Visuals to explore |
| --- | --- |
| Scopes within scopes | [Nested](https://triunalabs.github.io/vizintent/#mappings/diagrams/nested/nested) · [Tree](https://triunalabs.github.io/vizintent/#mappings/diagrams/nested/tree) |
| Parent and child relationships | [Tree](https://triunalabs.github.io/vizintent/#mappings/diagrams/tree/tree) |
| Levels of a system | [Layer stack](https://triunalabs.github.io/vizintent/#mappings/diagrams/layers/layers) |
| Parts along an assembly axis | [Exploded axonometric](https://triunalabs.github.io/vizintent/#mappings/diagrams/exploded/exploded) · [Layer stack](https://triunalabs.github.io/vizintent/#mappings/diagrams/exploded/layers) |
| Rooms with spatial footprints | [Axonometric plan](https://triunalabs.github.io/vizintent/#mappings/diagrams/axonometric-plan/axonometric-plan) · [Scatter plot](https://triunalabs.github.io/vizintent/#mappings/diagrams/axonometric-plan/scatter) |
| Overlapping memberships | [Venn](https://triunalabs.github.io/vizintent/#mappings/diagrams/venn/venn) |
| Abstract entities and process nodes | [SBGN](https://triunalabs.github.io/vizintent/#mappings/diagrams/sbgn/sbgn) |

### Data platforms

| Input | Visuals to explore |
| --- | --- |
| Services inside a computing cluster | [High-level platform](https://triunalabs.github.io/vizintent/#mappings/diagrams/high-level/high-level) · [Architecture](https://triunalabs.github.io/vizintent/#mappings/diagrams/high-level/architecture) |
| Data tiers and quality controls | [Medallion](https://triunalabs.github.io/vizintent/#mappings/diagrams/medallion/medallion) · [Layer stack](https://triunalabs.github.io/vizintent/#mappings/diagrams/medallion/layers) |
| Payloads passed between roles | [Data flow](https://triunalabs.github.io/vizintent/#mappings/diagrams/data-flow/data-flow) · [Architecture](https://triunalabs.github.io/vizintent/#mappings/diagrams/data-flow/architecture) |
| Sources, platform and consumers | [DP integration](https://triunalabs.github.io/vizintent/#mappings/diagrams/dp-integration/dp-integration) · [Architecture](https://triunalabs.github.io/vizintent/#mappings/diagrams/dp-integration/architecture) |
| Permissions by role and resource | [DP security matrix](https://triunalabs.github.io/vizintent/#mappings/diagrams/dp-security-matrix/dp-security-matrix) |
