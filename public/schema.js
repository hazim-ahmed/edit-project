export function valid(data){
const str=(v,len=100)=>typeof v==='string'&&v.length<=len
const num=(v,max)=>Number.isInteger(v)&&v>0&&v<=max
return Array.isArray(data)&&data.length>0&&new Set(data.map(p=>p?.id)).size===data.length&&data.every(p=>p&&(p.floors===undefined||num(p.floors,200))&&(p.annex===undefined||typeof p.annex==="boolean")&&str(p.id,24)&&p.id.trim()&&str(p.name)&&p.name.trim()&&str(p.district)&&str(p.map,1200)&&(!p.map||/^https:\/\/\S+$/i.test(p.map))&&Array.isArray(p.units)&&new Set(p.units.map(u=>u?.n)).size===p.units.length&&p.units.every(u=>u&&num(u.n,99999)&&num(u.f,p.floors??200)&&(u.roof===undefined||(Number.isFinite(u.roof)&&u.roof>0&&u.roof<=100000))&&num(u.r,100)&&Number.isFinite(u.a)&&u.a>0&&u.a<=100000&&str(u.d)&&[0,1,2].includes(u.s)))
}
