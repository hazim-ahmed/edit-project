import fs from 'node:fs'
import {createCanvas,GlobalFonts} from '@napi-rs/canvas'
import {build} from 'esbuild'
import {createHash} from 'node:crypto'
import {report} from './report.js'
const root='public/files'
fs.mkdirSync(root,{recursive:true})
const fonts='node_modules/@expo-google-fonts/tajawal'
for(const [name,variant] of Object.entries({BOLD:'700Bold',MEDIUM:'500Medium',REGULAR:'400Regular'})){
 const path=fonts+'/'+variant+'/Tajawal_'+variant+'.ttf'
 GlobalFonts.registerFromPath(path,'D'+name)
 fs.copyFileSync(path,root+'/'+name+'.ttf')
}
fs.copyFileSync(fonts+'/LICENSE_FONT',root+'/LICENSE.txt')
await build({entryPoints:['reports/browser.js'],outfile:root+'/browser.js',bundle:true,minify:true,format:'esm',platform:'browser'})
const canvas=createCanvas(1440,2160)
const manifest={}
for(const p of JSON.parse(fs.readFileSync('public/projects.json'))){
 const id=createHash('sha256').update("plan2:"+JSON.stringify(p)).digest('hex')
 manifest[id]=await report(p,canvas,c=>c.toBuffer('image/png'),(i,bytes)=>fs.writeFileSync(root+'/'+id+(i?'-'+i+'.png':'.pdf'),bytes))
}
fs.writeFileSync(root+'/index.json',JSON.stringify(manifest))
console.log('Published reports:',Object.keys(manifest).length)
