export function height(p){
 return Math.max(1,p?.floors||0,...(p?.units||[]).map(u=>u.f))
}
export function annex(p){
 if(p?.annex!==undefined)return p.annex
 const top=height(p),units=p?.units.filter(u=>u.f===top)||[]
 return units.length>0&&units.every(u=>u.d.startsWith('ملحق'))
}
export function title(f,top,last){
 const label='الدور '+(['','الأول','الثاني','الثالث','الرابع','الخامس','السادس','السابع','الثامن','التاسع','العاشر'][f]||f)
 return last&&f===top?label+' (الملحقات)':label
}
export function plan(p,counts,last){
 const units=p?.units||[],removed=[],kept=[],added=[]
 if(!counts.length||counts.length>200||counts.some(n=>!Number.isInteger(n)||n<0)||counts.reduce((a,b)=>a+b,0)>2000)throw Error('أدخل أعدادًا صحيحة بحد أقصى 2000 وحدة للمشروع')
 let n=Math.max(0,...units.map(u=>u.n))
 for(let f=1;f<=Math.max(height(p),counts.length);f++){
  const old=units.filter(u=>u.f===f).sort((a,b)=>a.n-b.n),count=counts[f-1]||0
  kept.push(...old.slice(0,count))
  removed.push(...old.slice(count))
  for(let j=old.length;j<count;j++)added.push({n:++n,f,a:100,r:3,d:'',s:0})
 }
 if(removed.some(u=>u.s!==0))throw Error('لا يمكن تقليل العدد لأن الوحدات المستبعدة تشمل وحدة محجوزة أو مباعة. عدّل توزيع هذه الوحدات أولًا.')
 return {removed,layout:{floors:counts.length,annex:last,units:[...kept,...added].sort((a,b)=>a.n-b.n)}}
}

export const displayOrder=(a,b)=>b.f-a.f||a.n-b.n
export function matchingUnits(project,source){
 const top=height(project)-(annex(project)?1:0)
 if(!source||source.f>top)return []
 const levels=new Map()
 for(const unit of [...project.units].sort(displayOrder)){
  if(unit.f>top)continue
  if(!levels.has(unit.f))levels.set(unit.f,[])
  levels.get(unit.f).push(unit)
 }
 const position=levels.get(source.f)?.findIndex(unit=>unit.n===source.n)
 if(!(position>=0))return []
 return [...levels.values()].reverse().map(level=>level[position]).filter(unit=>unit&&unit.f!==source.f)
}
export function copySpecs(project,source,chosen,design){
 for(const target of matchingUnits(project,source)){
  if(!chosen.has(target.n))continue
  target.d=source.d
  if(design){target.a=source.a;target.r=source.r}
 }
}
