import http from 'node:http'
import fs from 'node:fs'
import handler from './api/projects.js'
import {parsePlan,planBytes} from './api/plans.js'
import {randomBytes} from 'node:crypto'
process.env.ADMIN_PASSWORD ||= randomBytes(12).toString('hex')
http.createServer(async(req,res)=>{
 const path=req.url.split('?')[0]
 if(path==='/api/plans'){
  res.status=n=>{res.statusCode=n;return res}
  res.json=x=>{res.setHeader('Content-Type','application/json');res.end(JSON.stringify(x))}
  const plan=parsePlan(req)
  if(!plan)return res.status(400).json({})
  if(req.method==='POST'){
   if(req.headers.authorization!=='Bearer '+Buffer.from(process.env.ADMIN_PASSWORD).toString('base64'))return res.status(403).json({})
   let s='';for await(const c of req){s+=c;if(s.length>4200000)return res.status(413).json({})}
   let content;try{content=JSON.parse(s).content}catch{return res.status(400).json({})}
   const bytes=planBytes(content,plan.ext)
   if(!bytes)return res.status(400).json({})
   fs.mkdirSync('public/plans/'+plan.project,{recursive:true})
   fs.writeFileSync('public/'+plan.file,bytes)
   return res.json({url:`/api/plans?project=${plan.project}&kind=${plan.kind}&id=${plan.id}&ext=${plan.ext}`})
  }
  if(req.method!=='GET')return res.status(405).json({})
  if(!fs.existsSync('public/'+plan.file))return res.status(404).json({})
  res.setHeader('Content-Type',plan.mime);res.setHeader('X-Content-Type-Options','nosniff')
  return fs.createReadStream('public/'+plan.file).pipe(res)
 }
 if(path==='/api/projects'){
 res.status=n=>{res.statusCode=n;return res}
 res.json=x=>{res.setHeader('Content-Type','application/json');res.end(JSON.stringify(x))}
 if(req.method==='PUT'){let s='';req.setEncoding('utf8');for await(const c of req)s+=c;try{req.body=JSON.parse(s)}catch{return res.status(400).json({})}}
 if(process.env.GH_REPO)return handler(req,res)
 const filePath='public/projects.json'
 const value=fs.readFileSync(filePath,'utf8')
 const version=hash=>createHash('sha256').update(hash).digest('hex')
 const sha=version(value)
 const admin=req.headers.authorization==='Bearer '+Buffer.from(process.env.ADMIN_PASSWORD).toString('base64')
 if(!admin&&(req.headers.authorization||req.method!=='GET'))return res.status(403).json({})
 if(req.method==='GET')return res.json({admin,remote:true,data:JSON.parse(value),sha})
 if(req.method!=='PUT'||!valid(req.body?.data))return res.status(400).json({})
 if(req.body.sha!==sha)return res.status(409).json({})
 const content=JSON.stringify(req.body.data,null,2)
 fs.writeFileSync(filePath+'.tmp',content)
 fs.renameSync(filePath+'.tmp',filePath)
 return res.json({sha:version(content)})
 }
 const file=path==='/'?'index.html':path.slice(1)
 if(/^files\/(?:[a-zA-Z0-9-]+)\.(?:js|json|ttf|pdf|png)$/.test(file)&&fs.existsSync('public/'+file)){
 res.setHeader('Content-Type',({js:'text/javascript',json:'application/json',ttf:'font/ttf',pdf:'application/pdf',png:'image/png'})[file.split('.').pop()]);return fs.createReadStream('public/'+file).pipe(res)
 }
 if(!/^[a-z]+\.(html|js|css|json)$/.test(file)||!fs.existsSync('public/'+file)){res.writeHead(404);return res.end()}
 res.setHeader('Content-Type',({'js':'text/javascript','html':'text/html','css':'text/css','json':'application/json'})[file.split('.').pop()]+'; charset=utf-8')
 fs.createReadStream('public/'+file).pipe(res)
}).listen(4317,'127.0.0.1',()=>console.log('http://127.0.0.1:4317   Admin: '+process.env.ADMIN_PASSWORD))
import {createHash} from 'node:crypto'
import {valid} from './public/schema.js'
