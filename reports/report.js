import {PDFDocument} from 'pdf-lib'
import {draw} from './draw.js'

export function pages(p){
 const groups=[[]]
 let used=0
 for(const f of [...new Set(p.units.map(u=>u.f))].sort((a,b)=>b-a)){
  const floor=p.units.filter(u=>u.f===f).sort((a,b)=>a.n-b.n)
  const cols=floor.length>6?4:Math.min(3,floor.length)
  for(let i=0;i<floor.length;i+=9*cols){
   const units=floor.slice(i,i+9*cols),rows=Math.ceil(units.length/cols)
   if(used+rows>9){groups.push([]);used=0}
   groups.at(-1).push({f,units,cols,rows})
   used+=rows
  }
 }
 return groups
}

export async function report(p,canvas,png,save){
 const date=new Intl.DateTimeFormat('ar-EG',{timeZone:'Asia/Riyadh',day:'numeric',month:'long',year:'numeric',numberingSystem:'latn'}).format(new Date())
 const pdf=await PDFDocument.create()
 const groups=pages(p)
 for(const [index,grid] of groups.entries()){
  draw(canvas,p,grid,date,index+1,groups.length)
  const bytes=await png(canvas)
  await save(index+1,bytes)
  const image=await pdf.embedPng(bytes)
  pdf.addPage([576,864]).drawImage(image,{x:0,y:0,width:576,height:864})
 }
 await save(0,await pdf.save())
 return groups.length
}
