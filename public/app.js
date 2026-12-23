import {columns} from './layout.js'
import {downloads} from './downloads.js'
import {height,annex,title,plan,displayOrder,matchingUnits,copySpecs} from './floors.js'
import {valid} from './schema.js'
const $=s=>document.querySelector(s), labels=['متاح','محجوز','مباع'],esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
const dialog=$('dialog'),form=$('form'),search=$('#search')
let data,p,filter=-1,key='',remote=false,sha,timer,dirty=false
const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('')
const planLink=(url,label)=>url?`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${label}</a>`:''
async function uploadPlan(file,kind,id){
 if(!file)return null
 const ext=file.name.split('.').pop().toLowerCase().replace('jpeg','jpg')
 if(!['png','jpg','webp','pdf'].includes(ext)||file.size>3*1024*1024)throw Error('استخدم PNG أو JPG أو WebP أو PDF بحجم لا يتجاوز 3 ميغابايت')
 const bytes=new Uint8Array(await file.arrayBuffer())
 let binary='';for(let i=0;i<bytes.length;i+=32768)binary+=String.fromCharCode(...bytes.subarray(i,i+32768))
 const query=new URLSearchParams({project:p.id,kind,id:String(id),ext})
 const response=await fetch('/api/plans?'+query,{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({content:btoa(binary)})})
 if(!response.ok)throw Error(response.status===503?'رفع المخططات غير مهيأ على الخادم':response.status===409?'تعارض أثناء حفظ المخطط؛ أعد المحاولة':'تعذر رفع الملف؛ تحقق من نوعه وحجمه واتصال المستودع')
 return (await response.json()).url
}
function planInput(label,name,existing){return `<label>${label}<input type="file" name="${name}" accept=".png,.jpg,.jpeg,.webp,.pdf,image/png,image/jpeg,image/webp,application/pdf"></label>${planLink(existing,'عرض المخطط الحالي')}`}
function tower(x,y,w,h){
return `<g transform="translate(${x} ${y}) scale(${w/150} ${h/240})">
<path fill="#173349" d="M0 35L96 0L150 23V260H0Z"/>
<g transform="translate(0 35) skewY(-20)">${repeat(13,j=>`<rect y="${j*20}" width="96" height="4" fill="#e0c399"/>`+repeat(7,i=>`<rect x="${i*13+4}" y="${j*20+5}" width="10" height="13" fill="${['#45627a','#728a9a','#334d68','#ffda99','#537084'][(i*i+3*j+i*j)%5]}"/>`))}</g>
<g transform="translate(96 0) skewY(23)">${repeat(13,j=>`<rect y="${j*20}" width="54" height="4" fill="#8e887d"/><rect x="6" y="${j*20+5}" width="40" height="12" fill="#10283e"/>`)}</g><path d="M0 260V35L96 0V260" fill="none" stroke="#ffe1ab" stroke-width="4"/></g>`
}
$('#art').innerHTML='<circle cx="302" cy="104" r="40" fill="#ffe6bb" opacity=".8"/>'+repeat(21,i=>`<rect x="${i*23}" y="${180-i*i%73}" width="22" height="160" fill="#385166" opacity=".42"/>`)+tower(248,119,128,173)+tower(85,18,184,260)+tower(-30,93,150,200)
function notify(t){const o=$('output');o.textContent=t;o.hidden=false;clearTimeout(timer);timer=setTimeout(()=>o.hidden=true,4200)}
async function api(method='GET',body){
 const r=await fetch('/api/projects',{method,headers:{...(key?{Authorization:'Bearer '+key}:{}),'Content-Type':'application/json'},body:body&&JSON.stringify(body)})
 if(!r.ok)throw Error(({403:'تحقق من كلمة المرور وإعداد ADMIN_PASSWORD',409:'تغيّرت البيانات. أعد تحميل الصفحة قبل التعديل.',413:'حجم الملف كبير جداً'})[r.status]||'تعذّر الاتصال بالمستودع، تحقق من إعدادات GitHub')
 return r.json()
}
async function load(){
 const r=await api()
 const d=r.data||await (await fetch('/projects.json',{cache:'no-store'})).json()
 if(!valid(d))throw Error('ملف المشاريع غير صالح')
 data=d;sha=r.sha;remote=r.remote
 p=data.find(x=>x.id===new URLSearchParams(location.search).get('project'))||data[0]
 if(r.partial)notify('إعداد GitHub غير مكتمل')
 render()
}
function render(){
 downloads(p)
 $('#projects').innerHTML=data.map(x=>`<option ${x===p?'selected':''}>${esc(x.name)} · ${esc(x.id)}</option>`).join('')
 $('#hero').innerHTML=`<span>مشروع رقم ${esc(p.id)}</span><h1>${esc(p.name)}</h1><p>${esc(p.district)}</p>${p.map?'<a target="_blank" rel="noopener" href="'+esc(p.map)+'">موقع المشروع على الخريطة</a>':''}`
 $('#login').textContent=key?'خروج الإدارة':'دخول الإدارة'
 $('#tools').innerHTML=key?`<button class="primary" id="add">＋ إضافة مشروع</button><button id="edit">تعديل المشروع</button><button id="new">إضافة وحدة</button><button id="export">تصدير JSON</button><button id="import">استيراد JSON</button>${remote?'':'<p>وضع يدوي · '+(dirty?'تعديلات غير منشورة. ':'')+'صدّر الملف واستبدل public/projects.json ثم أعد النشر لحفظ التعديلات.</p>'}`:''
 if(key){
 $('#add').onclick=()=>project()
 $('#edit').onclick=()=>project(p)
 $('#new').onclick=()=>unit()
 $('#export').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));a.download='projects.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
 $('#import').onclick=()=>$('#upload').click()
 }
 $('#stats').innerHTML=[-1,0,1,2].map(i=>`<button aria-pressed="${filter===i}" class="stat s${i} ${filter===i?'active':''}"><i>${['▦','✓','◷','×'][i+1]}</i>${labels[i]||'كل الوحدات'}<strong>${p.units.filter(u=>i<0||u.s===i).length}</strong></button>`).join('')
 document.querySelectorAll('.stat').forEach((el,i)=>el.onclick=()=>{filter=i-1;render()})
 rows()
}
function rows(){
 const list=p.units.filter(u=>(filter<0||u.s===filter)&&String(u.n).includes(search.value.trim().replace(/[٠-٩]/g,c=>'٠١٢٣٤٥٦٧٨٩'.indexOf(c)))).sort(displayOrder)
 const card=u=>`<button data-n="${u.n}" class="unit s${u.s}"><span>${labels[u.s]}</span>وحدة ${u.n}<small>${esc(u.d)}</small><em>${u.a} م² · ${rooms(u.r)}${u.roof?" · سطح "+u.roof+" م²":""}</em></button>`
 const visible=new Set(list)
 $('#rows').innerHTML=[...new Set(list.map(u=>u.f))].map(f=>{
  const units=p.units.filter(u=>u.f===f)
  const cols=columns(p,units)
  const content=cols
   ? '<div class="blueprint" style="--cols:'+cols.length+'">'+cols.map(col=>
     '<div class="stack">'+col.map(u=>visible.has(u)?card(u):'<div class="slot" aria-hidden="true"></div>').join('')+'</div>').join('')+'</div>'
   : '<div class="grid" data-size="'+units.length+'">'+list.filter(u=>u.f===f).map(card).join('')+'</div>'
  const plan=planLink(p.floorPlans?.[f],'عرض مخطط الدور')
  const upload=key?`<button type="button" class="floor-upload" data-floor="${f}">رفع مخطط الدور</button>`:''
  const toolbar=plan||upload?`<div class="floor-toolbar">${plan}${upload}</div>`:''
  return '<div class="floor"><div class="floor-side"><strong>'+title(f,height(p),annex(p))+'</strong></div><div class="floor-main">'+toolbar+content+'</div></div>'
 }).join('')||(p.units.length?'لا توجد وحدات مطابقة':'لم تُضف وحدات لهذا المشروع بعد')
  document.querySelectorAll('.unit').forEach(el=>el.onclick=()=>unit(p.units.find(u=>u.n===+el.dataset.n)))
  document.querySelectorAll('.floor-upload').forEach(el=>el.onclick=()=>floorPlan(+el.dataset.floor))
}
function floorPlan(f){
 modal('مخطط '+title(f,height(p),annex(p)),planInput('ملف مخطط الدور','plan',p.floorPlans?.[f]),async()=>{
  const file=form.elements.plan.files[0]
  if(!file)throw Error('اختر ملف المخطط أولاً')
  const url=await uploadPlan(file,'floor',f)
  const next=structuredClone(data),i=data.indexOf(p)
  next[i].floorPlans={...next[i].floorPlans,[f]:url}
  await commit(next,i)
 },'رفع وربط المخطط')
}
const rooms=n=>n===1?'غرفة واحدة':n===2?'غرفتان':n+' '+(n<=10?'غرف':'غرفة')
search.oninput=rows
function select(x){p=x;filter=-1;search.value='';history.replaceState(null,'','?project='+encodeURIComponent(p.id));render()}
$('#projects').onchange=e=>select(data[e.target.selectedIndex])
$('#share').onclick=async()=>{const link=location.origin+'/?project='+encodeURIComponent(p.id);try{await navigator.clipboard.writeText(link);notify('تم نسخ رابط العرض فقط')}catch{prompt('رابط العرض',link)}}
function modal(title,fields,save,label='حفظ'){
  form.innerHTML='<header class="editor-modal-head"><div><span class="editor-kicker">أبراج الرفاهية · محرر المشروع</span><h2>'+title+'</h2></div><button type="button" class="editor-close" aria-label="إغلاق">×</button></header><div class="editor-modal-content">'+fields+'</div><div id="error" role="alert"></div><footer class="line editor-modal-actions">'+(save?'<button type="submit" class="primary">'+label+'</button>':'')+'<button type="button" class="editor-cancel">إلغاء</button></footer>'
  form.querySelectorAll('.editor-close,.editor-cancel').forEach(button=>button.onclick=()=>dialog.close())
 form.onsubmit=async e=>{e.preventDefault();if(!save)return
 const values=Object.fromEntries(new FormData(form))
 form.querySelectorAll('button').forEach(b=>b.disabled=true)
 dialog.oncancel=e=>e.preventDefault()
 try{await save(values);dialog.close()}catch(err){$('#error').textContent=err.message}
 finally{dialog.oncancel=null;form.querySelectorAll('button').forEach(b=>b.disabled=false)}}
 dialog.showModal()
}
function field(k,l,v='',type='text',extra='required'){return `<label>${l}<input name="${k}" value="${esc(v)}" type="${type}" ${extra}></label>`}
$('#login').onclick=()=>{
 if(key){if(!dirty||confirm('الخروج يلغي التعديلات اليدوية غير المرفوعة. هل صدّرت الملف؟')){dirty=false;location.reload()}return}
 modal('دخول الإدارة',field('pass','كلمة المرور','','password'),async v=>{
 key=btoa(Array.from(new TextEncoder().encode(v.pass),n=>String.fromCharCode(n)).join(''))
 try{await load()}catch(e){key='';throw e}
 form.reset()
 },'دخول')
}
async function commit(next,index){
 if(!valid(next))throw Error('راجع البيانات وتأكد من عدم تكرار رقم المشروع أو الوحدة ومن أن رابط الموقع يبدأ بـ https://')
 if(remote)sha=(await api('PUT',{data:next,sha})).sha
 else dirty=true
 data=next;select(data[index]);notify(remote?'تم حفظ التعديلات':'تم التعديل مؤقتاً، صدّر الملف لحفظه')
}
function project(x){
  const top=height(x),last=annex(x),counts=Array.from({length:top},(_,j)=>x?x.units.filter(u=>u.f===j+1).length:4)
  if(x&&x.annex&&top>1)counts[top-1]=0
  const preview=()=>'<aside class="editor-preview"><div class="editor-preview-title"><strong>معاينة المبنى المباشرة</strong><span>'+top+' أدوار · '+(x?.units.length||counts.reduce((a,b)=>a+b,0))+' وحدة</span></div><div class="editor-building"><div class="editor-building-meta"><strong>'+esc(x?.id||'—')+'</strong><span>'+esc(x?.name||'اسم المشروع')+' · '+esc(x?.district||'الحي أو المدينة')+'</span></div>'+Array.from({length:Math.min(top,12)},(_,j)=>{const floor=top-j,units=x?.units.filter(u=>u.f===floor)||[];const count=x?units.length:counts[floor-1]||0;return '<div class="editor-preview-floor"><span>'+title(floor,top,last)+'</span><div>'+Array.from({length:Math.min(count,8)},(_,i)=>'<i class="s'+(units[i]?.s??0)+'">'+(units[i]?.n??i+1)+'</i>').join('')+'</div></div>'}).join('')+'</div></aside>'
 modal(x?'إعدادات المشروع '+x.id:'إضافة مشروع',`<div class="editor-project-layout">${preview()}<div class="editor-project-sections"><section class="editor-section"><h3>البيانات الأساسية</h3><div class="editor-fields">${field('id','رقم المشروع',x?.id)}${field('name','اسم المشروع',x?.name)}${field('district','الحي أو المدينة',x?.district,'text','')}${field('map','رابط الخريطة',x?.map,'url','')}</div></section><section class="editor-section"><h3>هيكل المبنى والأدوار</h3><div class="editor-fields">${field('floors','عدد الأدوار',top,'number','required min=1 max=200')}<label class="toggle"><input name="annex" type="checkbox" ${last?'checked':''}> الدور العلوي ملاحق</label></div><div id="levels"></div><strong id="total"></strong><p class="editor-help">تبدأ الوحدات الجديدة متاحة بمساحة 100 م² و3 غرف. أدخل صفرًا لدور فارغ.</p></section>${x?`<section class="editor-section"><h3>مخططات الأدوار</h3><p class="editor-help">ارفع مخططًا منفصلًا لكل دور، أو استبدل مخططه الحالي.</p><div class="editor-floor-plans">${Array.from({length:top},(_,j)=>{const f=j+1;return `<div class="editor-floor-plan-row"><strong>${title(f,top,last)}</strong><span>${x?.floorPlans?.[f]?'تم رفع المخطط':'لا يوجد مخطط مرفوع'}</span><button type="button" class="editor-upload-floor" data-floor="${f}">${x?.floorPlans?.[f]?'تغيير المخطط':'رفع المخطط'}</button></div>`}).join('')}</div></section>`:''}</div></div>`,v=>{
 const next=structuredClone(data),i=x?data.indexOf(p):data.length
  const {layout,removed}=plan(x,Array.from({length:+v.floors},(_,j)=>+v['level'+j]),!!v.annex)
  const droppedPlans=Object.keys(x?.floorPlans||{}).map(Number).filter(f=>f>layout.floors)
  if((removed.length||droppedPlans.length)&&!confirm('سيؤدي تقليل الأدوار إلى حذف '+(removed.length?'الوحدات المتاحة '+removed.map(u=>u.n).join('، '):'')+(removed.length&&droppedPlans.length?' و ':'')+(droppedPlans.length?'مخططات الأدوار '+droppedPlans.join('، '):'')+'. هل تؤكد؟'))return Promise.reject(Error('أُلغي التغيير ولم تتغير البيانات.'))
   const floorPlans=Object.fromEntries(Object.entries(x?.floorPlans||{}).filter(([f])=>+f<=layout.floors))
   next[i]={...(x||{}),floorPlans,id:v.id.trim(),name:v.name.trim(),district:v.district.trim(),map:v.map.trim(),...layout}
 return commit(next,i)
 })
 const {floors,annex:box}=form.elements
 function sum(){
 const values=counts.slice(0,+floors.value)
 $('#total').textContent='الإجمالي '+values.reduce((a,b)=>a+b,0)+' وحدة'+(box.checked?' · منها '+(values.at(-1)||0)+' ملحقات':'')
 }
 function draw(){
 if(!floors.value||!floors.validity.valid)return
 const n=+floors.value
 $('#levels').innerHTML=Array.from({length:n},(_,j)=>{
  if(counts[j]===undefined)counts[j]=4
 return field('level'+j,title(j+1,n,box.checked)+' · '+(box.checked&&j===n-1?'عدد الملحقات':'عدد الشقق'),counts[j],'number','required min=0 max=2000')
 }).join('')
 $('#levels').querySelectorAll('input').forEach((el,j)=>el.oninput=()=>{counts[j]=+el.value;sum()})
 sum()
 }
  floors.oninput=()=>{if(floors.value&&floors.validity.valid&&+floors.value<=200){draw();refreshFloorPlans();form.querySelector('.editor-preview').removeAttribute('hidden')}else{$('#levels').replaceChildren();$('#total').textContent='أدخل عدد أدوار صحيحًا بين 1 و200';form.querySelector('.editor-preview').setAttribute('hidden','')}};box.onchange=()=>{draw();refreshFloorPlans();form.querySelector('.editor-preview').removeAttribute('hidden')};draw()
  function refreshFloorPlans(){
   const panel=form.querySelector('.editor-floor-plans')
   if(!panel)return
   panel.innerHTML=Array.from({length:+floors.value},(_,j)=>{const f=j+1;return `<div class="editor-floor-plan-row"><strong>${title(f,+floors.value,box.checked)}</strong><span>${x?.floorPlans?.[f]?'تم رفع المخطط':'لا يوجد مخطط مرفوع'}</span><button type="button" class="editor-upload-floor" data-floor="${f}">${x?.floorPlans?.[f]?'تغيير المخطط':'رفع المخطط'}</button></div>`}).join('')
   bindFloorUploads()
  }
  function bindFloorUploads(){form.querySelectorAll('.editor-upload-floor').forEach(button=>button.onclick=()=>{
   const f=+button.dataset.floor
   if(f>height(x||p)){notify('احفظ هيكل الأدوار أولًا قبل رفع مخطط دور جديد');return}
   const picker=document.createElement('input');picker.type='file';picker.accept='.png,.jpg,.jpeg,.webp,.pdf,image/png,image/jpeg,image/webp,application/pdf'
   picker.onchange=async()=>{const file=picker.files[0];if(!file)return;button.disabled=true;try{const url=await uploadPlan(file,'floor',f);const next=structuredClone(data),i=data.indexOf(p);next[i].floorPlans={...next[i].floorPlans,[f]:url};await commit(next,i);notify('تم رفع مخطط الدور وربطه بالمشروع')}catch(error){notify(error.message)}finally{button.disabled=false}}
   picker.click()
  })}
  bindFloorUploads()
}
function patternFields(u){
 const matches=matchingUnits(p,u)
 if(!matches.length)return ''
 return `<details class="pattern"><summary>تكرار المواصفات في الأدوار الأخرى</summary>
 <p>اختر الشقق التي لها نفس الترتيب من اليمين. تبقى حالة كل شقة كما هي.</p>
 <label class="pick"><input type="checkbox" id="allMatches"> تحديد الكل</label>
 <div class="matches">${matches.map(t=>`<label class="pick"><input type="checkbox" name="match" value="${t.n}"><span>وحدة ${t.n} · ${title(t.f,height(p),false)}<small>${esc(t.d)||'بدون واجهة'} · ${t.a} م² · ${rooms(t.r)}</small></span></label>`).join('')}</div>
 <label>المواصفات المنسوخة<select name="specs"><option value="all">الواجهة والمساحة وعدد الغرف</option><option value="direction">الواجهة فقط</option></select></label></details>`
}
function bindPattern(){
 const panel=form.querySelector('.pattern')
 if(!panel)return
 const master=$('#allMatches'),items=[...panel.querySelectorAll('[name=match]')]
 const update=()=>{
 const count=items.filter(el=>el.checked).length
 master.checked=count===items.length
 master.indeterminate=count>0&&count<items.length
 form.querySelector('.primary').textContent=count?'حفظ '+(count+1)+' وحدات':'حفظ'
 }
 master.onchange=()=>{items.forEach(el=>el.checked=master.checked);update()}
 items.forEach(el=>el.onchange=update)
 const {n,f,remove}=form.elements
 const reset=()=>{
 panel.hidden=remove.checked||n.value!==n.defaultValue||!f.selectedOptions[0]?.defaultSelected
 if(panel.hidden){items.forEach(el=>el.checked=false);update()}
 }
 n.oninput=f.onchange=remove.onchange=reset
}

 function unit(u){
  if(!key)return modal('وحدة '+u.n,`<strong>${labels[u.s]}</strong><div>${esc(p.name)} · ${title(u.f,height(p),annex(p))}</div><div>${esc(u.d)}</div><div>${u.a} م² · ${rooms(u.r)}${u.roof?" · سطح "+u.roof+" م²":""}</div>${planLink(u.plan,'عرض مخطط الوحدة')}${planLink(p.floorPlans?.[u.f],'عرض مخطط الدور')}`)
 const i=data.indexOf(p),j=u?p.units.indexOf(u):p.units.length
  modal(u?'تعديل وحدة '+u.n:'إضافة وحدة',field('n','رقم الوحدة',u?.n??Math.max(0,...p.units.map(t=>t.n))+1,'number')+'<label>الدور<select name="f">'+repeat(height(p),j=>'<option value="'+(j+1)+'" '+(u?.f===j+1?'selected':'')+'>'+title(j+1,height(p),annex(p))+'</option>')+'</select></label>'+field('d','الواجهة',u?.d,'text','list="directions"')+'<datalist id="directions">'+[...new Set([...p.units.map(t=>t.d),...['أمامية','خلفية'].flatMap(side=>['شمالية','جنوبية','شرقية','غربية','شمالية شرقية','شمالية غربية','جنوبية شرقية','جنوبية غربية'].map(d=>side+' '+d))])].filter(Boolean).map(d=>'<option value="'+esc(d)+'"></option>').join('')+'</datalist>'+field('a','المساحة بالمتر المربع',u?.a,'number','required min=0.01 step=any')+field('roof','مساحة السطح بالمتر المربع (اختياري)',u?.roof,'number','min=0.01 step=any')+field('r','عدد الغرف',u?.r,'number')+'<label>الحالة<select name="s">'+labels.map((l,k)=>`<option value="${k}" ${k===u?.s?'selected':''}>${l}</option>`).join('')+'</select></label>'+planInput('مخطط الوحدة (اختياري)','plan',u?.plan)+patternFields(u)+(u?'<label><span><input type="checkbox" name="remove"> حذف هذه الوحدة عند الحفظ</span></label>':''),async v=>{
 const next=structuredClone(data)
 next[i].floors=height(p);next[i].annex=annex(p)
 if(v.remove)next[i].units.splice(j,1)
  else {
   const file=form.elements.plan.files[0]
   const uploaded=file?await uploadPlan(file,'unit',+v.n):null
   next[i].units[j]={n:+v.n,f:+v.f,a:+v.a,...(v.roof?{roof:+v.roof}:{}),r:+v.r,d:v.d.trim(),s:+v.s,...(uploaded||u?.plan?{plan:uploaded||u.plan}:{})}
  }
 const selected=new Set(new FormData(form).getAll('match').map(Number))
 if(selected.size&&!v.remove&&u&&u.n===+v.n&&u.f===+v.f){
  if(!confirm('سيتم استبدال '+(v.specs==='all'?'الواجهة والمساحة وعدد الغرف':'الواجهة')+' في الوحدات '+[...selected].join('، ')+' دون تغيير حالاتها. هل تريد المتابعة؟'))throw Error('لم يتم الحفظ. يمكنك تعديل اختيارك.')
  copySpecs(next[i],next[i].units[j],selected,v.specs==='all')
 }
 return commit(next,i)
 })
 bindPattern()
}
$('#upload').onchange=async e=>{
 const file=e.target.files[0];e.target.value='';if(!file)return
 try{const next=JSON.parse(await file.text());if(!valid(next))throw Error()
 modal('استيراد المشاريع','سيتم استبدال جميع البيانات الحالية بمحتوى الملف ('+next.length+' مشاريع).',()=>commit(next,0),'تأكيد الاستبدال')
 }catch{notify('ملف غير صالح، استخدم صيغة الملف المصدّر')}
}
window.onbeforeunload=e=>{if(dirty){e.preventDefault();e.returnValue=true}}
load().catch(e=>$('#rows').textContent=e.message)
