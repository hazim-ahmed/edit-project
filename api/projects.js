import {timingSafeEqual,createHash} from 'node:crypto'
import {valid} from '../public/schema.js'
const hash=x=>createHash('sha256').update(x).digest()
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store')
 const {GH_REPO,GH_TOKEN,GH_BRANCH='main',ADMIN_PASSWORD}=process.env
 const remote=!!(GH_REPO&&GH_TOKEN)
 const key=req.headers.authorization
 const admin=!!((ADMIN_PASSWORD?.length>=12||/^\d{6}$/.test(ADMIN_PASSWORD))&&key&&timingSafeEqual(hash(key),hash('Bearer '+Buffer.from(ADMIN_PASSWORD).toString('base64'))))
 if((key||req.method!=='GET')&&!admin)return res.status(403).json({})
 const url='https://api.github.com/repos/'+GH_REPO+'/contents/public/projects.json'
 const headers={Authorization:'Bearer '+GH_TOKEN,'User-Agent':'units-dashboard','Content-Type':'application/json'}
 try{
 if(req.method==='GET'){
 if(!remote)return res.json({admin,remote,partial:!!(GH_REPO||GH_TOKEN)})
 const r=await fetch(url+'?ref='+encodeURIComponent(GH_BRANCH),{headers})
 if(!r.ok)throw Error()
 const {content,sha}=await r.json()
 const data=JSON.parse(Buffer.from(content,'base64').toString())
 if(!valid(data))throw Error()
 return res.json({data,sha,admin,remote})
 }
 if(req.method!=='PUT'||!remote)return res.status(405).json({})
 const {data,sha}=req.body
 if(!valid(data)||!sha)return res.status(400).json({})
 const bytes=Buffer.from(JSON.stringify(data,null,2))
 if(bytes.length>950000)return res.status(413).json({})
 const r=await fetch(url,{method:'PUT',headers,body:JSON.stringify({branch:GH_BRANCH,sha,content:bytes.toString('base64'),message:'Update units and project downloads'})})
 if(!r.ok)return res.status([409,422].includes(r.status)?409:502).json({})
 return res.json({sha:(await r.json()).content.sha})
 }catch{return res.status(502).json({})}
}
