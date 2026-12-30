import {readFile,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
const digest=createHash('sha256')
for(const name of ['index.html','sw.js','mark.svg','manifest.webmanifest','icon-192.png','icon-512.png','yomi.png','pdf/pdf.min.mjs','pdf/pdf.worker.min.mjs']){
  digest.update(await readFile('dist/'+name))
}
const sw=await readFile('dist/sw.js','utf8')
await writeFile('dist/sw.js',sw.replace(/yomi-shell-[\d.-]+/,'yomi-shell-'+digest.digest('hex').slice(0,16)))
