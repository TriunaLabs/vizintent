import { definitions, sample } from './model.mjs';
export const chartForms = definitions(`
histogram|Histogram|Each observation contributes to an interval. Bar height counts the values in that interval.|Check whether a different bin width changes the apparent peaks.
density|Density plot|A smoothed curve makes concentrations and gaps visible along a numeric scale.|Changing the bandwidth can hide small groups or add spurious bumps.
violin|Violin plot|Width shows how often readings fall near each value. Aligned shapes reveal differences between groups.|Show individual points when groups are small.
boxplot|Box plot|Medians and quartiles summarize the middle and spread of each distribution on one scale.|A box can hide a second peak. Keep the sample sizes visible.
ridgeline|Ridgeline plot|An ordered row of density curves reveals shifts in the distribution across groups.|Keep bandwidth and scales consistent across rows.
scatter|Scatter plot|Each pair of measurements locates one observation on two axes.|Overlapping points can hide repeated pairs.
heatmap|Heatmap|Two dimensions locate a cell. Its color represents a value or a count.|Distinguish an absent cell from a measured zero.
correlogram|Correlogram|A matrix compares the strength and direction of pairwise correlations among measures.|Inspect the original points for outliers and nonlinear patterns.
bubble|Bubble chart|Two measures set position. A third positive measure determines circle area.|Scale area to magnitude and give the reader a size key.
connectedscatter|Connected scatter|The sequence connects successive pairs, showing how their positions change together.|Mark direction and the starting point. Arbitrary row order creates a false path.
density2d|2D density|Contours reveal where pairs cluster when points overlap.|Use a common bandwidth when comparing groups.
barplot|Bar chart|One length per category makes differences in values or counts easy to compare.|Start the length scale at zero.
spider|Radar chart|Each axis represents a comparable criterion. A closed outline summarizes one profile.|Axis order affects apparent area. Use a table for exact comparisons.
wordcloud|Word cloud|Text size highlights frequent or heavily weighted terms.|Use a ranked bar chart when small differences matter.
parallel|Parallel coordinates|Each record crosses one axis per measure, exposing multivariate profiles.|Limit line count and keep each axis direction clear.
lollipop|Lollipop chart|A dot at the end of each stem emphasizes the position of a category on a common scale.|Sort by value unless categories have a natural order.
circularbarplot|Circular bar chart|An angular sequence preserves the wrap between the last and first categories.|Length is harder to compare around a circle. Label the largest values.
treemap|Treemap|Nested rectangles allocate area to parts using their values or counts.|Thin rectangles and similar areas are hard to compare precisely.
venn|Venn diagram|Shared membership places an item in the intersection of the sets.|Label the counts. Overlap area in this sketch is illustrative.
donut|Doughnut chart|Each arc represents one part of the same total, leaving space to label that total.|Use just a few slices and verify the denominator.
pie|Pie chart|The angles divide a single known whole among its categories.|Close shares are easier to distinguish with aligned bars.
dendrogram|Dendrogram|Branches show a supplied hierarchy or groups formed from similarity between observations.|For inferred clusters, state how distance and linkage were chosen.
circularpacking|Circle packing|Enclosing circles group related items. Leaf area can represent weights or counts.|Gaps between circles do not represent missing values.
sunburst|Sunburst|Concentric rings show successive levels. Each wedge partitions its parent.|Small outer wedges may need a separate view.
line|Line chart|Ordered positions connect successive observations, revealing changes over the sequence.|Break the line where observations are missing.
area|Area chart|A filled region above a shared baseline emphasizes how much is present over time.|Use a zero baseline and avoid covering one series with another.
stackedarea|Stacked area|Stacking additive series shows how the total and each contribution evolve together.|Only the bottom series has a fixed baseline.
streamgraph|Streamgraph|The changing thickness of each band shows the ebb and flow of a contribution over time.|A moving baseline makes exact values difficult to read.
map|Point map|Longitude and latitude place each observation at its location.|Use bins if dense points obscure one another.
choropleth|Choropleth|Region keys join rates to boundaries. Fill compares intensity between regions.|Use a rate with a consistent denominator when populations differ.
hexbinmap|Hexbin map|Equal spatial cells collect nearby points into comparable counts.|Compare several cell sizes and use an appropriate projection.
cartogram|Cartogram|Resizing regions to a positive quantity emphasizes where the total is concentrated.|Keep an undistorted reference map nearby.
connection|Connection map|Two coordinate pairs locate the start and end of each route.|A line between endpoints does not establish the route taken.
bubblemap|Bubble map|Coordinates locate each symbol. Area encodes an additional positive measure.|Draw smaller symbols on top and show a size legend.
chord|Chord diagram|Ribbons between sectors summarize the strength of connections between groups.|Use a matrix for dense networks and mark direction explicitly.
network|Network graph|A pair of identifiers establishes a link between two nodes.|Layout distance has no inherent quantitative meaning.
sankey|Sankey diagram|Band width follows the amount transferred between successive nodes.|Account for gains and losses before interpreting the total.
arc|Arc diagram|Arranging nodes along a line reveals links that span nearby or distant positions.|Order the nodes deliberately to reduce crossings.
bundle|Hierarchical edge bundling|The path through a known hierarchy brings related cross-links together.|Bundling can hide individual endpoints. Keep the edge table available.
joint|Scatter with margins|Marginal distributions show where each variable clusters alongside the paired points.|Keep marginal bins aligned with the scatter axes.
scatter3d|3D scatter|Three coordinates position each observation in space.|Check the pairwise views for points hidden by perspective.
surface|Surface plot|A third value supplies height over a regular grid of two coordinates.|Do not interpolate across unsampled gaps without justification.
pca|PCA projection|A linear projection summarizes several varying measurements on a pair of component axes.|Report explained variance and scale choices before interpreting distances.
grouped|Grouped bars|Adjacent bars compare subgroups within each category using the same baseline.|Reduce the number of subgroups when the key becomes crowded.
stacked|Stacked bars|The height of each bar is a total. Its segments identify contributions.|Use grouped bars for close comparisons across segments.
groupedscatter|Grouped scatter|Color separates groups while two measurements determine the position of each point.|Check whether the overall trend also holds within groups.
smallareas|Small multiple areas|Separate panels give each ordered series its own baseline.|Align time ranges and use the same value scale for comparison.
hive|Hive plot|A node class chooses an axis. Position on that axis summarizes a second attribute.|Document the axis assignments so the pattern can be reproduced.
`);
const seq = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));
const waves = (i, j = 0) => Math.round(42 + 9 * j + 10 * Math.sin(i * .7 + j) + 7 * Math.cos(i * 1.52 + j) + i % 5);
const pairs = seq(36, i => [waves(i), waves(i, 1) + i]);
const series = ['North', 'East', 'West'];
const grouped = seq(90, i => [series[i % 3], waves(i, i % 3)]);
const wide = seq(6, i => [i + 1, waves(i), waves(i, 1), waves(i, 2)]);
const groupedSeries = wide.flatMap(([t, ...v]) => v.map((n, j) => [t, series[j], n]));
const names = ['Paper', 'Glass', 'Metal', 'Food'];
const cross = names.flatMap((n, i) => series.map((s, j) => [n, s, waves(i, j)]));
const hierarchy = [['Land', 'Rail', 35], ['Land', 'Road', 27], ['Water', 'Ferry', 18], ['Water', 'Barge', 20]];
const links = [['Dock', 'Hub', 30], ['Rail', 'Hub', 40], ['Hub', 'Market', 45], ['Hub', 'Store', 25]];
const points = seq(48, i => [+(2 + waves(i) / 100).toFixed(2), +(48 + waves(i, 2) / 100).toFixed(2), 12 + i]);
const N = 'Numeric', C = 'Categorical', M = 'Numbers & categories', G = 'Maps', T = 'Time series', L = 'Networks';
const scores = 'speed,reach,cost,quality';
const status = 'type,region';
const paths = 'mode,route';
const aggregate = 'source,destination,amount';
const many = 'period,series,value';
const valueOpts = 'value,+repeat:histogram value,+repeat,+density:density';
// Rows below are original fixtures. Story slugs identify related upstream examples.
export const chartSamples = [
    sample('single', N, 'One numeric variable', 'value', pairs.map(([x]) => [x]), 'value,+repeat:histogram,boxplot value,+density:density', 'OneNum'),
    sample('pairs', N, 'Two measurements per item', 'x y', pairs, 'x,y:scatter x,+repeat:histogram,boxplot', 'TwoNum'),
    sample('dense', N, 'Many overlapping pairs', 'x y', seq(2304, i => [waves(i), waves(i, 1)]), 'x,y,+density:density2d,joint x,y:scatter x,+density:density,violin', 'TwoNum'),
    sample('ordered', N, 'Ordered pairs', 'distance elevation', seq(10, i => [2 * i, waves(i)]), 'distance,elevation,+order:line,connectedscatter,area distance,elevation:scatter', 'TwoNumOrdered'),
    sample('three', N, 'Three numeric measures', 'x y size', pairs.map(([a, b], i) => [a, b, waves(i, 2)]), 'x,y,size,+volume:bubble x,y,size:scatter3d x,y:scatter x,+repeat:boxplot,violin', 'ThreeNum'),
    sample('surface', N, 'Height on a coordinate grid', 'x y height', seq(36, i => [i % 6, Math.floor(i / 6), waves(i)]), 'x,y,height:surface,scatter3d,heatmap x,y:scatter'),
    sample('two-series', N, 'Index and two measures', 'index inbound outbound', wide.map(r => r.slice(0, 3)), 'index,inbound,outbound,+sum:stackedarea,streamgraph index,inbound,outbound:line,smallareas index,inbound:area index,outbound:connectedscatter'),
    sample('wide', N, 'Several ordered measures', 'index north east west', wide, 'index,north,east,west,+sum:stackedarea,streamgraph index,north,east,west:line,smallareas index,north:area', 'OneCatSevOrderedNum'),
    sample('multi', N, 'Several measures per observation', 'speed reach cost quality', seq(36, i => seq(4, j => waves(i, j))), scores + ':correlogram,pca,heatmap,dendrogram ' + scores + ',+common:parallel,boxplot,violin,ridgeline speed,reach:scatter', 'SeveralNum'),
    sample('counts', C, 'One category per record', 'material', seq(34, i => [names[(i * i + Math.floor(i / 5)) % 4]]), 'material:barplot,lollipop,wordcloud,heatmap material,+parts:donut,pie,treemap,circularpacking', 'OneNumOneCat'),
    sample('sets', C, 'Two independent lists', 'item list', [['Ash', 'Park'], ['Oak', 'Park'], ['Pine', 'Hill'], ['Oak', 'Hill'], ['Elm', 'Hill']], 'item,list,+overlap:venn list:barplot', 'SeveralIndepLists'),
    sample('nested-counts', C, 'Nested category counts', 'mode route', hierarchy.flatMap(([a, b], i) => seq(i + 1, () => [a, b])), paths + ',+nested:dendrogram,treemap,circularpacking,sunburst mode:barplot'),
    sample('cross-counts', C, 'Two categories per record', 'type region', cross.flatMap(([a, b], i) => seq(1 + i % 4, () => [a, b])), status + ':heatmap,grouped,lollipop,stacked,sankey,groupedscatter ' + status + ',+common:parallel,spider type:barplot'),
    sample('relations', C, 'Linked categories', 'source destination', links.map(a => a.slice(0, 2)), 'source,destination:network,arc,heatmap,chord,sankey source:barplot', 'AdjacencyMatrix'),
    sample('groups', M, 'One value per category', 'material value', names.map((n, i) => [n, [42, 31, 19, 8][i]]), 'material,value:barplot,lollipop,heatmap,wordcloud material,value,+parts:treemap,donut,pie,circularpacking value:boxplot', 'OneNumOneCat'),
    sample('samples', M, 'Many observations per category', 'region value', grouped, 'region,value,+repeat:boxplot region,value,+repeat,+density:violin,ridgeline ' + valueOpts, 'OneNumOneCatSeveralObs'),
    sample('profiles', M, 'One profile per group', 'team speed reach cost quality', series.map((s, i) => [s, ...seq(4, j => waves(i, j))]), 'team,' + scores + ',+common:spider,parallel,grouped team,' + scores + ':heatmap team,speed:barplot,lollipop', 'SeveralNum'),
    sample('by-group', M, 'Several measures by group', 'region x y size', grouped.map(([n, v], i) => [n, v, waves(i, 1), waves(i, 2)]), 'region,x,y:groupedscatter region,x:boxplot,violin x,y,size:pca,correlogram x,y:density2d,scatter', 'SeveralNum'),
    sample('subgroups', M, 'One value per subgroup', 'type region value', cross, 'type,region,value:heatmap,grouped,lollipop,groupedscatter type,region,value,+parts:stacked,sankey type,region,value,+common:parallel,spider type,value,+sum:barplot', 'OneNumSevCatSubgroupOneObsPerGroup'),
    sample('repeat', M, 'Repeated measurements per subgroup', 'type region value', cross.flatMap(([a, b], i) => seq(18, j => [a, b, waves(j, i % 3)])), 'type,region,value:boxplot,violin region,value:ridgeline value:histogram', 'OneNumSevCatSubgroupSevObsPerGroup'),
    sample('leaves', M, 'One value per nested category', 'mode route amount', hierarchy, 'mode,route,amount,+nested:treemap,sunburst,circularpacking mode,route,+nested:dendrogram route,amount:barplot', 'SevCatOneNumNestedOneObsPerGroup'),
    sample('nested-repeat', M, 'Repeated values within a hierarchy', 'mode route amount', hierarchy.flatMap(([a, b], i) => seq(18, j => [a, b, waves(j, i)])), 'mode,route,amount,+nested:boxplot,violin route,amount:ridgeline amount:histogram'),
    sample('cyclic', M, 'Repeating seasonal categories', 'month value', seq(12, i => [i + 1, waves(i)]), 'month,value,+cycle:circularbarplot month,value:barplot,line'),
    sample('links', M, 'Weighted pairs of labels', 'source destination amount', links, aggregate + ',+flow:sankey,chord ' + aggregate + ':heatmap source,destination:network,arc', 'AdjacencyMatrix'),
    sample('points', G, 'Latitude and longitude', 'longitude latitude', points.map(r => r.slice(0, 2)), 'longitude,latitude:map longitude,latitude,+density:hexbinmap', 'GPSCoordWithoutValue'),
    sample('places', G, 'A value at each location', 'longitude latitude visits', points, 'longitude,latitude,visits,+volume:bubblemap longitude,latitude:map,hexbinmap', 'GPSCoordWithValue'),
    sample('routes', G, 'Route endpoints', 'fromLon fromLat toLon toLat', points.slice(0, 5).map(([x, y], i) => [x, y, ...points[i + 13].slice(0, 2)]), 'fromLon,fromLat,toLon,toLat:connection fromLon,fromLat:map', 'MapConnection'),
    sample('regions', G, 'Regions with rates and totals', 'region rate population', [['WA', 12, 760], ['OR', 22, 420], ['CA', 17, 3900], ['NV', 9, 310]], 'region,rate,+shape:choropleth region,population,+shape:cartogram region,rate:barplot', 'RegionWithValue'),
    sample('timeline', T, 'One reading per period', 'period value', wide.map(r => r.slice(0, 2)), 'period,value:line,area,barplot,lollipop value:boxplot,violin,ridgeline', 'TwoNumOrdered'),
    sample('series', T, 'Measurements over time by series', 'period series value', groupedSeries, many + ',+parts:stackedarea,streamgraph ' + many + ':line,heatmap,smallareas,connectedscatter series,value:boxplot,violin,ridgeline period,value,+sum:area', 'OneCatSevOrderedNum'),
    sample('edges', L, 'Edges with node attributes', 'source destination amount nodeClass rank', links.map((r, i) => [...r, ['Supply', 'Supply', 'Depot', 'Depot'][i], i < 2 ? i + 1 : 3]), 'source,destination,nodeClass,rank:hive ' + aggregate + ',+flow:sankey,chord ' + aggregate + ':heatmap source,destination:network,arc', 'AdjacencyMatrix'),
    sample('matrix', L, 'Square adjacency matrix', 'node oak elm pine', [['Oak', 0, 3, 1], ['Elm', 2, 0, 5], ['Pine', 1, 0, 0]], 'node,oak,elm,pine:heatmap,chord,arc,network node,oak,elm,pine,+flow:sankey', 'AdjacencyMatrix'),
    sample('hierarchy', L, 'Paths through a hierarchy', 'mode route amount', hierarchy, 'mode,route,amount,+nested:treemap,sunburst,circularpacking,sankey mode,route,+nested:dendrogram', 'SevCatOneNumNestedOneObsPerGroup'),
    sample('transfers', L, 'A weight on each tree edge', 'parent child amount', [['All', 'West', 32], ['All', 'East', 24], ['West', 'A', 21], ['West', 'B', 11]], 'parent,child,amount,+flow:sankey,chord parent,child,+nested:dendrogram parent,child:network', 'NestedValueForLinks'),
    sample('bundles', L, 'Cross-links between nested groups', 'source sourceGroup destination targetGroup', [['A', 'West', 'C', 'East'], ['A', 'West', 'D', 'East'], ['B', 'West', 'D', 'East']], 'source,sourceGroup,destination,targetGroup,+nested:bundle source,destination:network,arc', 'NestedValueForConnection')
];
