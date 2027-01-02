import './verify.mjs'
import './mappings/verify.mjs'
import { forms, library, sources } from './mappings/catalog.mjs'
import { facts } from './mappings/catalog.mjs'
import { context } from 'esbuild'
import { copyFile, mkdir, readFile, readdir, writeFile } from 'node:fs/promises'

const ctx = await context({
  alias:{'#drawing':'../renderer/index.mjs'},
  entryPoints: ['app.mjs','order-worker.mjs'], bundle: true, metafile:true, format: 'esm', target: 'es2022',
  outdir: 'dist', minify: true, legalComments: 'linked',
  loader: { '.woff2': 'file' }
})
await mkdir('dist', {recursive:true})
await writeFile('dist/mappings.json',JSON.stringify({schema:'vizintent-library/1',sources,facts,forms,examples:library},null,2))
for (const file of ['index.html','mark.svg','shop.json']) await copyFile(file,'dist/'+file)
await copyFile('../explorer.schema.json','dist/explorer.schema.json')
await copyFile('../schema.json','dist/schema.json')
await copyFile('node_modules/@fontsource-variable/dm-sans/LICENSE','dist/dm-sans-license.txt')
// Keep the licenses of bundled visualization libraries alongside the published JS.
const lock = JSON.parse(await readFile('package-lock.json','utf8'))
const licenses = []
const root = JSON.parse(await readFile('../package-lock.json','utf8'))
const {metafile}=await ctx.rebuild()
const bundled=Object.keys(metafile.inputs)
const packages = {...lock.packages}
for(const [folder,meta] of Object.entries(root.packages)){
  if(folder && bundled.some(p=>p.startsWith('../'+folder+'/'))) packages[folder] = meta
}
for (const [folder, meta] of Object.entries(packages)) {
  if (!folder || folder.includes('esbuild') || folder.includes('@fontsource')) continue
  const directory = root.packages[folder] ? '../'+folder : folder
  if (!bundled.some(path=>path.startsWith(directory+'/'))) continue
  const name = (await readdir(directory)).find(file=>/^licen[sc]e(\.md|\.txt)?$/i.test(file))
  if (!name) throw Error('Check third-party notice for ' + folder)
  licenses.push(folder.replace('node_modules/','') + ' ' + meta.version + '\n' + await readFile(directory+'/'+name,'utf8'))
}
licenses.push(await readFile('../runtime/NOTICES.txt','utf8'))
await writeFile('dist/third-party.txt',licenses.join('\n\n'))
if (process.argv.includes('--serve')) {
  await ctx.watch()
  console.log(await ctx.serve({host:'127.0.0.1',port:4185,servedir:'dist'}))
} else {
  await ctx.dispose()
}
