# Credits and provenance

## Chart selection

[From Data to Viz](https://www.data-to-viz.com/about.html), created by **Yan Holtz and Conor Healy**, informed how data structure narrows the choice of charts. Their [caveats collection](https://www.data-to-viz.com/caveats.html) informed the guidance on ordering categories, crowded charts, area comparisons, missing context and distribution summaries. The [repository](https://github.com/holtzy/data_to_viz) publishes an [MIT license](https://github.com/holtzy/data_to_viz/blob/master/LICENSE).

The [D3 Graph Gallery](https://d3-graph-gallery.com/) by **Yan Holtz** informed the range of chart families considered. VizIntent does not bundle gallery code or examples.

## Sparklines

[Edward Tufte’s essay on sparklines](https://www.edwardtufte.com/notebook/sparkline-theory-and-practice-edward-tufte/) informed the use of small graphics alongside labels and values. [Microsoft’s Excel examples](https://support.microsoft.com/en-us/excel/get-started/use-sparklines-to-show-data-trends) illustrate line, column and win/loss forms. The selection rules, point values, sample data and SVG implementation are original to VizIntent.

## Diagram selection

[Diagram Design](https://github.com/cathrynlavery/diagram-design) by **Cathryn Lavery** informed the distinction between reader intent and layout, including when to choose sequences, state diagrams, swimlanes and simpler text. See its [visual type guide](https://github.com/cathrynlavery/diagram-design/blob/main/skills/diagram-design/references/visual-type-guide.md) and [MIT license](https://github.com/cathrynlavery/diagram-design/blob/main/LICENSE).

VizIntent is independent. It supplies its own rules, examples and selector. It includes no upstream rendering templates, posters, visual assets, icons or fonts. Consult the [third-party notices](https://github.com/cathrynlavery/diagram-design/blob/main/THIRD_PARTY_LICENSES.md) if adding assets from Diagram Design.

## Playground mapping index

The [interactive mappings](docs/MAPPINGS.md) use [From Data to Viz’s gallery](https://github.com/holtzy/data_to_viz/blob/b832d153f9502543eb8dbf24ae060dd92baa4474/components/home/data/charts.tsx) and [six decision trees](https://github.com/holtzy/data_to_viz/blob/b832d153f9502543eb8dbf24ae060dd92baa4474/components/home/data/trees.ts) as a coverage checklist. The [Diagram Design visual type guide](https://github.com/cathrynlavery/diagram-design/blob/d11bed3ec1e1da14d7c35999b493090a4f28f69a/skills/diagram-design/references/visual-type-guide.md) supplies the list of 54 diagram types and related variants. Each example links to the relevant source. The data, drawings, explanations, eligibility checks and ordering are VizIntent’s own. Each suggestion applies to the stated example.

## Map boundaries

The npm renderer and playground regional maps use 2017 U.S. Census Bureau cartographic boundaries distributed by **Mike Bostock** through [US Atlas](https://github.com/topojson/us-atlas) and decoded with [TopoJSON Client](https://github.com/topojson/topojson-client). Region rates and populations are illustrative sample values. The [playground notices](https://triunalabs.github.io/vizintent/third-party.txt) include the library licenses.

## Related work and conventions

[Vega CompassQL](https://github.com/vega/compassql) is prior work on generating and ranking visualization candidates. The skill uses the [Agent Skills format](https://agentskills.io/specification). These references do not imply endorsement.

## License notices

The following MIT notices are retained for the upstream projects acknowledged above. They apply to the respective upstream materials. VizIntent's own work is covered by [its license](LICENSE).

- From Data to Viz repository — Copyright (c) 2017 Holtz Yan
- Diagram Design — Copyright (c) 2025 Cathryn Lavery

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

VizIntent uses [Zod](https://zod.dev/) for its typed JSON Schema and [YAML](https://eemeli.org/yaml/) for serialization. Rendering uses [D3](https://d3js.org/), [d3-sankey](https://github.com/d3/d3-sankey) and [Dagre](https://github.com/dagrejs/dagre). The description and table design follows [W3C WAI guidance on complex images](https://www.w3.org/WAI/tutorials/images/complex/).

The MCP server uses the [Model Context Protocol TypeScript SDK](https://github.com/modelcontextprotocol/typescript-sdk). [parse5](https://github.com/inikulin/parse5) parses documents for structural checks. The [runtime notices](runtime/NOTICES.txt) list bundled third-party software with its versions and license text. The agent evaluation cases use synthetic scenarios written for VizIntent.

## LAYA experiment

The [ranking experiment](docs/RANKING.md) uses [LAYA by NandhaKishorM and contributors](https://github.com/NandhaKishorM/laya) and the [convaiinnovations/laya English model](https://huggingface.co/convaiinnovations/laya). See M, N. and M, A., [From Laya to Vega: Open Non-Autoregressive Decision Models with Calibrated Probabilities](https://doi.org/10.20944/preprints202611.0781.v1). VizIntent includes the measured predictions, original evaluation questions and a local runner. Model weights and the Python library remain separate. The chart and diagram catalog credits above also apply to the underlying sample shapes.

## Connected chat

The sample planning responses were generated locally with [Qwen2.5 7B Instruct by the Qwen team](https://huggingface.co/Qwen/Qwen2.5-7B-Instruct) through [Ollama](https://github.com/ollama/ollama). LAYA predictions use the English checkpoint credited above. The shop records and questions are synthetic examples from Triuna Labs. The optional package comparison uses public [npm registry metadata for VizIntent](https://registry.npmjs.org/vizintent). No model weights are redistributed.
