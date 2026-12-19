import assert from 'node:assert/strict'
import {plan,matchingUnits,copySpecs,displayOrder} from './public/floors.js'
import {valid} from './public/schema.js'
const {layout:p}=plan(null,[3,3,3,2],true)
const matches=n=>matchingUnits(p,p.units.find(t=>t.n===n)).map(t=>t.n)
assert.deepEqual(matches(1),[4,7])
assert.deepEqual(matches(5),[2,8])
assert.deepEqual(matches(9),[3,6])
assert.deepEqual(matches(10),[])
assert.deepEqual([...p.units].sort(displayOrder).map(u=>u.n),[10,11,7,8,9,4,5,6,1,2,3])
Object.assign(p.units[0],{d:'شرقية',a:153,r:4,s:1})
p.units[3].s=2
copySpecs(p,p.units[0],new Set([4,7,10]),true)
assert.deepEqual(p.units[3],{n:4,f:2,a:153,r:4,d:'شرقية',s:2})
assert.equal(p.units[6].s,0)
assert.equal(p.units[9].d,'')
p.units[0].a=90
p.units[0].d='غربية'
copySpecs(p,p.units[0],new Set([4]),false)
assert.equal(p.units[3].a,153)
assert.equal(p.units[3].d,'غربية')
assert.equal(p.units[6].d,'شرقية')
assert(valid([{...p,id:'test',name:'test',map:'',district:''}]))
const q=plan(null,[3,2,4],false).layout
assert.deepEqual(matchingUnits(q,q.units[2]).map(t=>t.n),[8])
console.log('OK')
