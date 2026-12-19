const target=document.querySelector('#downloads')
let current,urls=[]
function clear(){
 urls.forEach(url=>URL.revokeObjectURL(url))
 urls=[]
 target.replaceChildren()
}
async function fingerprint(project){
 const bytes=new TextEncoder().encode("plan3:"+JSON.stringify(project))
 const digest=await crypto.subtle.digest('SHA-256',bytes)
 return Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('')
}
const icon='<svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/></svg>'
export async function downloads(project){
 if(project===current)return
 current=project
 clear()
 target.textContent='جارٍ تحميل روابط التنزيل…'
 try{
 let key,count,files
 try{
 key=await fingerprint(project)
 const response=await fetch('/files/index.json',{cache:'no-store'})
 if(response.ok)count=(await response.json())[key]
 }catch{}
 if(project!==current)return
 if(!count){
  const {prepare}=await import('/files/browser.js')
  files=await prepare(project)
  count=files.length-1
 }
 if(project!==current)return
 clear()
 const name='Abraj-'+project.id.replace(/[^\p{L}\p{N}_-]/gu,'')
 function link(i){
  const ext=i?'png':'pdf'
  const a=document.createElement('a')
  a.download=name+(i&&count>1?'-'+i:'')+'.'+ext
  if(files){
   a.href=URL.createObjectURL(files[i])
   urls.push(a.href)
  }else a.href='/files/'+key+(i?'-'+i+'.png':'.pdf')
  a.innerHTML=icon+'<span>'+(i?'تحميل صورة'+(count>1?' '+i:''):'تحميل PDF')+'</span>'
  target.append(a)
 }
 for(let i=1;i<=count;i++)link(i)
 link(0)
 }catch{
 if(current!==project)return
 const retry=document.createElement('button')
 retry.textContent='إعادة تحميل روابط التنزيل'
 retry.onclick=()=>{current=null;downloads(project)}
 target.replaceChildren(retry)
 }
}
