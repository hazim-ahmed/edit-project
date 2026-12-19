// Columns start on the right. Each column lists units from top to bottom.
const layouts={
 '111':[[5,1],[4,3,2]],
 '112':[[4,5,1],[3,2]],
 '116':[[4,5,1],[3,2]],
 '115':[[6,1],[5,2],[4,3]],
 '113':[[8,1],[7,2],[6,3],[5,4]]
}
export function columns(p,units){
 const pattern=layouts[p.id]
 if(!pattern||!units.length)return null
 const sorted=[...units].sort((a,b)=>a.n-b.n)
 if(p.annex&&units[0].f===(p.floors||Math.max(...p.units.map(u=>u.f)))){
  return units.length<=4?sorted.map(u=>[u]):null
 }
 if(pattern.flat().length!==units.length)return null
 return pattern.map(col=>col.map(n=>sorted[n-1]))
}
