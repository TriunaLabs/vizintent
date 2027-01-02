import {build} from 'esbuild'
import {readFile,writeFile} from 'node:fs/promises'

// Standalone, loopback-only demo. Node consumers never import this browser bundle.
const license=await readFile('node_modules/zod/LICENSE','utf8')
const result=await build({
  // Configure Zod before constructing schemas. The demo CSP disallows generated code.
  stdin:{contents:`
    import {config} from 'zod/v4/core'
    config({jitless:true})
    const {mountQueries}=await import('./playground/query-screen.mjs')
    mountQueries(document.getElementById('queryPanel'),true).open()
  `,resolveDir:process.cwd()},
  bundle:true,platform:'browser',format:'esm',target:'es2022',minify:true,write:false,legalComments:'inline'
})
await writeFile('runtime/query-ui.mjs','/* VizIntent query demo · Zod license\n'+license.replaceAll('\r\n','\n').trim()+'\n*/\n'+result.outputFiles[0].text)
