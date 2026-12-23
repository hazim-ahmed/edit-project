import {createHash,timingSafeEqual} from 'node:crypto'

const types={png:'image/png',jpg:'image/jpeg',webp:'image/webp',pdf:'application/pdf'}
const header=(req)=>req.headers.authorization||''
const authorized=(req)=>{
 const password=process.env.ADMIN_PASSWORD
 if(!password||!(password.length>=12||/^\d{6}$/.test(password)))return false
 const digest=x=>createHash('sha256').update(x).digest()
 return timingSafeEqual(digest(header(req)),digest('Bearer '+Buffer.from(password).toString('base64')))
}
export const parsePlan=(req)=>{
 const url=new URL(req.url,'http://localhost')
 const project=url.searchParams.get('project'),kind=url.searchParams.get('kind'),id=url.searchParams.get('id'),ext=url.searchParams.get('ext')
 if(!/^[A-Za-z0-9_-]{1,24}$/.test(project||'')||!['unit','floor'].includes(kind)||!/^[1-9]\d{0,4}$/.test(id||'')||!Object.hasOwn(types,ext||''))return null
 return {project,kind,id,ext,mime:types[ext],file:`plans/${project}/${kind}-${id}.${ext}`}
}
export const planBytes=(base64,ext)=>{
 if(typeof base64!=='string'||base64.length>4200000||!/^([A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(base64))return null
 const bytes=Buffer.from(base64,'base64')
 if(!bytes.length||bytes.length>3*1024*1024)return null
 const starts=(arr)=>arr.every((n,i)=>bytes[i]===n)
 if(ext==='png'&&!starts([137,80,78,71,13,10,26,10]))return null
 if(ext==='jpg'&&!(starts([255,216,255])&&bytes.at(-2)===255&&bytes.at(-1)===217))return null
 if(ext==='webp'&&!(bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP'))return null
 if(ext==='pdf'&&!starts([37,80,68,70,45]))return null
 return bytes
}
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store')
 const plan=parsePlan(req)
 if(!plan)return res.status(400).json({error:'invalid_plan'})
 if(!['GET','POST'].includes(req.method))return res.status(405).json({})
 if(req.method==='POST'&&!authorized(req))return res.status(403).json({})
 const {GH_REPO,GH_TOKEN,GH_BRANCH='main'}=process.env
 if(!GH_REPO||!GH_TOKEN)return res.status(503).json({error:'storage_not_configured'})
 const url=`https://api.github.com/repos/${GH_REPO}/contents/${plan.file}`
 const headers={Authorization:`Bearer ${GH_TOKEN}`,'User-Agent':'units-dashboard','Content-Type':'application/json'}
 try{
  if(req.method==='GET'){
   const result=await fetch(url+'?ref='+encodeURIComponent(GH_BRANCH),{headers})
   if(!result.ok)return res.status(result.status===404?404:502).json({})
   const item=await result.json()
   const bytes=Buffer.from(item.content.replace(/\s/g,''),'base64')
   res.setHeader('Content-Type',plan.mime)
   res.setHeader('X-Content-Type-Options','nosniff')
   res.setHeader('Content-Disposition',`inline; filename="${plan.kind}-${plan.id}.${plan.ext}"`)
   return res.status(200).end(bytes)
  }
  const bytes=planBytes(req.body?.content,plan.ext)
  if(!bytes)return res.status(400).json({error:'invalid_file'})
  const existing=await fetch(url+'?ref='+encodeURIComponent(GH_BRANCH),{headers})
  if(!existing.ok&&existing.status!==404)return res.status(502).json({})
  const sha=existing.ok?(await existing.json()).sha:undefined
  const upload=await fetch(url,{method:'PUT',headers,body:JSON.stringify({branch:GH_BRANCH,sha,content:bytes.toString('base64'),message:`Upload ${plan.kind} plan for ${plan.project}/${plan.id}`})})
  if(!upload.ok)return res.status([409,422].includes(upload.status)?409:502).json({})
  return res.status(200).json({url:`/api/plans?project=${plan.project}&kind=${plan.kind}&id=${plan.id}&ext=${plan.ext}`})
 }catch{return res.status(502).json({})}
}
