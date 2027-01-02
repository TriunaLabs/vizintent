import {z} from 'zod'
import {mappingExample} from './mapping.mjs'
import {guide} from './mappings/catalog.mjs'
import {stories} from './mappings/stories.mjs'

const label=z.string().trim().min(1).max(160)
export const diagramOptions=z.strictObject({
  mode:z.enum(['compact','presentation']).optional(),
  subtitle:label.optional(),
  note:z.string().trim().min(1).max(360).optional(),
  focus:label.optional(),
  hub:label.optional(),
  nodes:z.array(z.strictObject({id:label,group:label.optional(),detail:label.optional()})).max(500).optional(),
  links:z.array(z.strictObject({
    from:label,to:label,kind:z.enum(['request','async','return','batch']),label:label.optional()
  })).max(1000).optional()
})
export type DiagramOptions=z.infer<typeof diagramOptions>
export type DiagramMode=NonNullable<DiagramOptions['mode']>

/** Names of the 54 primary diagram examples in the reference guide. */
export function diagramTypes():string[]{return [...guide]}

/** Authored context is opt-in and belongs only to these exact synthetic rows. */
export function diagramExample(id:string,mode:DiagramMode='presentation'){
  if(!guide.includes(id))throw Error('Unknown diagram example. See diagramTypes().')
  const example=(stories as Record<string,{title:string,diagram:DiagramOptions}>)[id]!
  return {...mappingExample('diagrams/'+id),prefer:id,title:example.title,
    diagram:diagramOptions.parse({...example.diagram,mode})}
}
