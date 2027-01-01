import { writeFile,readFile } from 'node:fs/promises'
import { library, forms, linkTo } from './catalog.mjs'

const site='https://triunalabs.github.io/vizintent/'
const doc=new URL('../../docs/MAPPINGS.md',import.meta.url)
const lines=[
  '# Deterministic chart and diagram mappings','',
  '[Open the explorer]('+site+'#mappings) · [Download every mapping and example]('+site+'mappings.json) · [Credits and license notices](../ATTRIBUTION.md)','',
  'Choose a shape or search for a visual. Each link below opens the corresponding example with that visual selected. The first result in the playground is the default for the active fields. A different visual can be selected for comparison.','',
  'The explorer covers the six decision trees and 39 gallery entries in [From Data to Viz](https://www.data-to-viz.com/) by Yan Holtz and Conor Healy, plus all 54 entries in [Diagram Design](https://github.com/cathrynlavery/diagram-design/blob/main/skills/diagram-design/references/visual-type-guide.md) by Cathryn Lavery. It includes additional variants described in those sources. The fixtures, rule order, explanations and data-driven SVGs are original to VizIntent.','',
  '## How selection works','',
  '1. Each example supplies field names, sample rows, assumptions and candidate visuals. A term starting with `+` in the JSON is a fact the user can change, such as whether a hierarchy has a single parent per child.',
  '2. Every required field and assumption must be selected. Missing requirements stay visible in the interface. Selecting a blocked option restores only the inputs it needs.',
  '3. Among eligible candidates, the option using the most fields and assumptions comes first. Ties retain the order in the example. If none qualify, the picker explains which inputs are missing.',
  '4. The input table follows the checked fields. Each visual uses the values in its required columns. See the [package specification](../SPEC.md) for the ranking and evidence checks.','',
  'The explorer uses the npm selector. The JSON includes source revisions, field requirements, examples, preferred results and alternatives. Use a shape such as `charts/three` with `mappingExample()` and pass the result to `recommend()`.','',
  'To change a mapping, edit the [chart](../src/mappings/charts.mjs) or [diagram](../src/mappings/diagrams.mjs) fixtures. Run `npm run build` and `node playground/mappings/docs.mjs` to rebuild this index and `npm run build --prefix playground` to verify it.',''
]
for(const family of ['charts','diagrams']){
  const examples=library.filter(s=>s.family===family)
  lines.push(family==='charts'?'## Chart shapes':'## Diagram examples','')
  for(const group of new Set(examples.map(s=>s.group))){
    lines.push('### '+group,'','| Input | Visuals to explore |','| --- | --- |')
    for(const s of examples.filter(s=>s.group===group)){
      const links=s.options.map(o=>'['+forms[family][o.type].title+']('+site+linkTo(s,o.type)+')')
      lines.push('| '+s.title+' | '+links.join(' · ')+' |')
    }
    lines.push('')
  }
}
export async function verifyIndex(){
  if((await readFile(doc,'utf8')).replaceAll('\r\n','\n')!==lines.join('\n'))throw Error('Run node playground/mappings/docs.mjs to update docs/MAPPINGS.md')
}
if(process.argv[1]&&process.argv[1].replaceAll('\\','/').endsWith('/mappings/docs.mjs')){
  await writeFile(doc,lines.join('\n'))
}
