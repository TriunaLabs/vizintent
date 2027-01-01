import { writeFile } from 'node:fs/promises'
import { specSchema } from '../skills/vizintent/scripts/spec.mjs'
await writeFile('schema.json', JSON.stringify(specSchema, null, 2) + '\n')
