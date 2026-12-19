// Columns run right to left, with the upper unit first in each column.
const fiveRight=[[4,5,1],[3,2]]
const patterns={
 5:[[5,1],[4,3,2]],
 6:[[6,1],[5,2],[4,3]],
 8:[[8,1],[7,2],[6,3],[5,4]]
}
export function columns(p,units){
 if(!units.length||p.id.replace(/`+$/,'').trim()==='222')return null
 const sorted=[...units].sort((a,b)=>a.n-b.n)
 if(p.annex&&units[0].f===(p.floors||Math.max(...p.units.map(u=>u.f)))){
  return units.length<=4?sorted.map(u=>[u]):null
 }
 const pattern=units.length===5&&['112','116'].includes(p.id)?fiveRight:patterns[units.length]
 return pattern?pattern.map(col=>col.map(n=>sorted[n-1])):null
}
