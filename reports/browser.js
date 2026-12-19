import {report} from './report.js'
let fonts
export async function prepare(p){
 fonts??=Promise.all(['BOLD','REGULAR','MEDIUM'].map(async name=>{
  const face=await new FontFace('D'+name,'url(/files/'+name+'.ttf)').load()
  document.fonts.add(face)
 }))
 await fonts
 const canvas=document.createElement('canvas')
 canvas.width=1440;canvas.height=2160
 const files=[]
 await report(p,canvas,async c=>new Uint8Array(await (await new Promise((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(Error())))).arrayBuffer()),(i,bytes)=>{
 files[i]=new Blob([bytes],{type:i?'image/png':'application/pdf'})
 })
 return files
}
