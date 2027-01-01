import { writeFile } from 'node:fs/promises'
import { specSchema } from '../skills/vizintent/scripts/spec.mjs'
import { explorerStateJSONSchema } from '../skills/vizintent/scripts/explorer.mjs'
await writeFile('explorer.schema.json', JSON.stringify(explorerStateJSONSchema, null, 2) + '\n')
await writeFile('schema.json', JSON.stringify(specSchema, null, 2) + '\n')
