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
    const next=structuredClone(data),i=data.indexOf(p)
    const url=await uploadPlan(file,'floor',f)
    next[i].floorPlans={...next[i].floorPlans,[f]:url}
    if(!valid(next))throw Error('تم رفع المخطط ولكن تعذر ربطه؛ راجع بيانات المشروع والدور ثم أعد المحاولة.')
    try{await commit(next,i)}catch(err){throw Error('تم رفع المخطط ولكن تعذر حفظ البيانات؛ الملف قد يبقى دون ربط. '+err.message)}
   },'رفع وربط المخطط')
  }
const rooms=n=>n===1?'غرفة واحدة':n===2?'غرفتان':n+' '+(n<=10?'غرف':'غرفة')
search.oninput=rows
function select(x){p=x;filter=-1;search.value='';history.replaceState(null,'','?project='+encodeURIComponent(p.id));render()}
$('#projects').onchange=e=>select(data[e.target.selectedIndex])
$('#share').onclick=async()=>{const link=location.origin+'/?project='+encodeURIComponent(p.id);try{await navigator.clipboard.writeText(link);notify('تم نسخ رابط العرض فقط')}catch{prompt('رابط العرض',link)}}
function modal(title,fields,save,label='حفظ'){
  form.innerHTML='<header class="editor-modal-head"><div class="editor-modal-title-group"><span class="editor-kicker">أبراج الرفاهية · محرر المشروع</span><h2 class="editor-modal-title">'+esc(title)+'</h2></div><span id="saving-status-pill" class="editor-saving-pill" hidden>جاري الحفظ...</span><button type="button" class="editor-close" aria-label="إغلاق">×</button></header><div class="editor-modal-content">'+fields+'</div><div id="error" role="alert"></div><footer class="line editor-modal-actions">'+(save?'<button type="submit" class="primary" id="form-save-btn"><span id="form-save-text">'+label+'</span></button>':'')+'<button type="button" class="editor-cancel">إغلاق</button></footer>'
  form.querySelectorAll('.editor-close,.editor-cancel').forEach(button=>button.onclick=()=>dialog.close())
  form.onsubmit=async e=>{e.preventDefault();if(!save)return
  const values=Object.fromEntries(new FormData(form))
  const saveBtn=form.querySelector('.primary')
  const saveText=form.querySelector('#form-save-text')||saveBtn
  const prevText=saveText?.textContent
  const savingPill=form.querySelector('#saving-status-pill')
  form.querySelectorAll('button').forEach(b=>b.disabled=true)
  if(saveText)saveText.textContent='جاري الحفظ...'
  if(savingPill)savingPill.hidden=false
  dialog.oncancel=e=>e.preventDefault()
  try{await save(values);dialog.close()}catch(err){$('#error').textContent=err.message}
  finally{dialog.oncancel=null;form.querySelectorAll('button').forEach(b=>b.disabled=false);if(saveText)saveText.textContent=prevText;if(savingPill)savingPill.hidden=true}}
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
  const unsavedBanner=`<div id="proj-unsaved-banner" class="editor-unsaved-banner" role="status" hidden><div class="editor-unsaved-banner-content"><span class="editor-unsaved-banner-icon" aria-hidden="true">⚠</span><div class="editor-unsaved-banner-text"><strong class="editor-unsaved-banner-title">لديك تغييرات غير محفوظة</strong><p class="editor-unsaved-banner-desc">احفظ بيانات المشروع والمخططات قبل العودة إلى قائمة المشاريع.</p></div></div><button id="discard-changes-btn" type="button" class="editor-unsaved-banner-discard">تجاهل التغييرات</button></div>`
  const preview=()=>`<aside class="editor-preview" aria-label="معاينة المبنى المباشرة"><div class="editor-preview-title"><strong class="editor-preview-heading">معاينة المبنى المباشرة</strong><span id="preview-meta" class="editor-preview-meta">${top} أدوار · ${(x?.units?.length||counts.reduce((a,b)=>a+b,0))} وحدة</span></div><div class="editor-building"><div class="editor-building-meta"><strong id="preview-proj-num">${esc(x?.id||'—')}</strong><span id="preview-proj-name">${esc(x?.name||'اسم المشروع')} — ${esc(x?.district||'الحي أو المدينة')}</span></div><div id="live-building-grid" class="editor-building-grid"></div></div></aside>`
  modal(x?'إعدادات المشروع '+x.id:'إضافة مشروع',`${unsavedBanner}<div class="editor-project-layout">${preview()}<div class="editor-project-sections"><section class="editor-section"><h3 class="editor-section-title">البيانات الأساسية</h3><div class="editor-fields">${field('id','رقم المشروع',x?.id,'text','id="proj-number" required')}${field('name','اسم المشروع',x?.name,'text','id="proj-name" required')}${field('district','الحي أو المدينة',x?.district,'text','id="proj-district"')}<div class="editor-field-group">${field('map','رابط الخريطة',x?.map,'url','id="proj-map"')}<span id="map-error" role="alert" class="editor-field-error" hidden><span class="editor-error-icon" aria-hidden="true">⚠</span> <span>أدخل رابطاً صحيحاً يبدأ بـ https://</span></span></div></div></section><section class="editor-section"><h3 class="editor-section-title">هيكل المبنى والأدوار</h3><div class="editor-fields">${field('floors','عدد الأدوار',top,'number','id="proj-floors" required min=1 max=200')}<label class="toggle"><input id="proj-annex-toggle" name="annex" type="checkbox" ${last?'checked':''}><span>الدور العلوي ملاحق</span></label></div><div class="editor-levels-wrapper"><span class="editor-levels-label">عدد الوحدات في كل دور</span><div id="levels" class="editor-levels-list"></div></div><strong id="total" class="editor-total-units"></strong><p class="editor-help">تبدأ الوحدات الجديدة متاحة بمساحة 100 م² و3 غرف. أدخل صفرًا لدور فارغ.</p></section>${x?`<section class="editor-section"><h3 class="editor-section-title">مخططات الأدوار</h3><p class="editor-help">ارفع مخطط كل دور بصيغة PNG أو JPG أو WebP أو PDF، بحد أقصى 3 ميجابايت.</p><div id="floor-uploads-list" class="editor-floor-plans">${Array.from({length:top},(_,j)=>{const f=top-j;const linked=x?.floorPlans?.[f];return `<div class="editor-floor-plan-row"><strong>${title(f,top,last)}</strong><span class="editor-plan-status ${linked?'linked':'unlinked'}">${linked?planLink(linked,'تم الرفع (عرض المخطط)'):'لا يوجد مخطط مرفوع'}</span><button type="button" class="editor-upload-floor" data-floor="${f}">${linked?'تغيير المخطط':'رفع المخطط'}</button></div>`}).join('')}</div></section>`:''}</div></div>`,v=>{
  const next=structuredClone(data),i=x?data.indexOf(p):data.length
  const {layout,removed}=plan(x,Array.from({length:+v.floors},(_,j)=>+v['level'+j]),!!v.annex)
  const droppedPlans=Object.keys(x?.floorPlans||{}).map(Number).filter(f=>f>layout.floors)
  if((removed.length||droppedPlans.length)&&!confirm('سيؤدي تقليل الأدوار إلى حذف '+(removed.length?'الوحدات المتاحة '+removed.map(u=>u.n).join('، '):'')+(removed.length&&droppedPlans.length?' و ':'')+(droppedPlans.length?'مخططات الأدوار '+droppedPlans.join('، '):'')+'. هل تؤكد؟'))return Promise.reject(Error('أُلغي التغيير ولم تتغير البيانات.'))
  const floorPlans=Object.fromEntries(Object.entries(x?.floorPlans||{}).filter(([f])=>+f<=layout.floors))
  next[i]={...(x||{}),floorPlans,id:v.id.trim(),name:v.name.trim(),district:v.district.trim(),map:v.map.trim(),...layout}
  return commit(next,i)
  },'حفظ المشروع')
  const {floors,annex:box}=form.elements
  function updatePreview(){
    const n=Math.max(1,Math.min(200,+floors.value||1))
    const isAnnex=box.checked
    const values=counts.slice(0,n)
    const totalUnits=x?x.units.length:values.reduce((a,b)=>a+b,0)
    const meta=form.querySelector('#preview-meta')
    if(meta)meta.textContent=n+' أدوار · '+totalUnits+' وحدة'
    const numEl=form.querySelector('#preview-proj-num')
    if(numEl)numEl.textContent=form.elements.id?.value?.trim()||x?.id||'—'
    const nameEl=form.querySelector('#preview-proj-name')
    if(nameEl){
      const pName=form.elements.name?.value?.trim()||x?.name||'اسم المشروع'
      const pDist=form.elements.district?.value?.trim()||x?.district||'الحي أو المدينة'
      nameEl.textContent=pName+(pDist?' — '+pDist:'')
    }
    const grid=form.querySelector('#live-building-grid')
    if(!grid)return
    const previewFloors=Math.min(n,12)
    grid.innerHTML=Array.from({length:previewFloors},(_,j)=>{
      const f=n-j
      const units=x?.units?.filter(u=>u.f===f)||[]
      const count=x?units.length:(counts[f-1]||0)
      const displayCount=Math.min(count,8)
      let runningUnit=1
      for(let prevF=1;prevF<f;prevF++)runningUnit+=(counts[prevF-1]||0)
      const cells=Array.from({length:displayCount},(_,i)=>{
        const u=units[i]
        const status=u?u.s:0
        const num=u?u.n:(runningUnit+i)
        return '<i class="s'+status+'">'+num+'</i>'
      }).join('')
      const cols=Math.max(1,displayCount)
      return '<div class="editor-preview-floor"><span>'+title(f,n,isAnnex)+'</span><div style="grid-template-columns:repeat('+cols+',minmax(0,1fr))">'+cells+'</div></div>'
    }).join('')
  }
  function sum(){
    const values=counts.slice(0,+floors.value)
    $('#total').textContent='الإجمالي '+values.reduce((a,b)=>a+b,0)+' وحدة'+(box.checked?' · منها '+(values.at(-1)||0)+' ملحقات':'')
    updatePreview()
  }
  function draw(){
    if(!floors.value||!floors.validity.valid)return
    const n=+floors.value
    for(let j=0;j<n;j++)if(counts[j]===undefined)counts[j]=4
    $('#levels').innerHTML=Array.from({length:n},(_,j)=>{
      const f=n-j,idx=f-1
      return `<label class="editor-level-row"><span>${title(f,n,box.checked)+' · '+(box.checked&&idx===n-1?'عدد الملحقات':'عدد الشقق')}</span><input name="level${idx}" data-index="${idx}" data-floor="${f}" value="${counts[idx]}" type="number" required min="0" max="2000" class="floor-units-input"></label>`
    }).join('')
    $('#levels').querySelectorAll('input').forEach(el=>el.oninput=()=>{counts[+el.dataset.index]=+el.value;sum()})
    sum()
  }
  floors.oninput=()=>{if(floors.value&&floors.validity.valid&&+floors.value<=200){draw();refreshFloorPlans();form.querySelector('.editor-preview')?.removeAttribute('hidden')}else{$('#levels').replaceChildren();$('#total').textContent='أدخل عدد أدوار صحيحًا بين 1 و200';form.querySelector('.editor-preview')?.setAttribute('hidden','')}}
  box.onchange=()=>{draw();refreshFloorPlans();form.querySelector('.editor-preview')?.removeAttribute('hidden')}
  draw()
  function refreshFloorPlans(){
    const panel=form.querySelector('.editor-floor-plans')
    if(!panel)return
    const n=+floors.value||top
    panel.innerHTML=Array.from({length:n},(_,j)=>{
      const f=n-j
      const linked=x?.floorPlans?.[f]
      return `<div class="editor-floor-plan-row"><strong>${title(f,n,box.checked)}</strong><span class="editor-plan-status ${linked?'linked':'unlinked'}">${linked?planLink(linked,'تم الرفع (عرض المخطط)'):'لا يوجد مخطط مرفوع'}</span><button type="button" class="editor-upload-floor" data-floor="${f}">${linked?'تغيير المخطط':'رفع المخطط'}</button></div>`
    }).join('')
    bindFloorUploads()
  }
  function bindFloorUploads(){form.querySelectorAll('.editor-upload-floor').forEach(button=>button.onclick=()=>{
    const f=+button.dataset.floor
    if(f>height(x||p)){notify('احفظ هيكل الأدوار أولًا قبل رفع مخطط دور جديد');return}
    if(form.elements.floors&&+form.elements.floors.value!==height(x||p)){notify('احفظ تغييرات عدد الأدوار أولًا، ثم ارفع مخطط الدور');return}
    const picker=document.createElement('input');picker.type='file';picker.accept='.png,.jpg,.jpeg,.webp,.pdf,image/png,image/jpeg,image/webp,application/pdf'
    picker.onchange=async()=>{const file=picker.files[0];if(!file)return;button.disabled=true;let uploaded=false;try{const next=structuredClone(data),i=data.indexOf(p);const url=await uploadPlan(file,'floor',f);uploaded=true;next[i].floorPlans={...next[i].floorPlans,[f]:url};if(!valid(next))throw Error('تم رفع المخطط ولكن تعذر ربطه؛ راجع بيانات المشروع والدور ثم أعد المحاولة.');await commit(next,i);if(x)x.floorPlans={...x.floorPlans,[f]:url};refreshFloorPlans();notify('تم رفع مخطط الدور وربطه بالمشروع')}catch(error){notify(uploaded?'تم رفع المخطط ولكن تعذر حفظ البيانات؛ الملف قد يبقى دون ربط. '+error.message:error.message)}finally{button.disabled=false}}
    picker.click()
  })}
  bindFloorUploads()
  const banner=form.querySelector('#proj-unsaved-banner')
  const discardBtn=form.querySelector('#discard-changes-btn')
  if(discardBtn&&banner)discardBtn.onclick=()=>dialog.close()
  form.addEventListener('input',()=>{if(banner)banner.hidden=false})
  const mapInput=form.elements.map,mapError=form.querySelector('#map-error')
  if(mapInput&&mapError){mapInput.addEventListener('input',()=>{const v=mapInput.value.trim();mapError.hidden=!v||v.startsWith('https://')})}
  ;['id','name','district'].forEach(name=>{if(form.elements[name])form.elements[name].addEventListener('input',updatePreview)})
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
  modal(u?'تعديل وحدة '+u.n:'إضافة وحدة',field('n','رقم الوحدة',u?.n??Math.max(0,...p.units.map(t=>t.n))+1,'number','required min=1 max=99999')+'<label>الدور<select name="f">'+repeat(height(p),j=>'<option value="'+(j+1)+'" '+(u?.f===j+1?'selected':'')+'>'+title(j+1,height(p),annex(p))+'</option>')+'</select></label>'+field('d','الواجهة',u?.d,'text','list="directions"')+'<datalist id="directions">'+[...new Set([...p.units.map(t=>t.d),...['أمامية','خلفية'].flatMap(side=>['شمالية','جنوبية','شرقية','غربية','شمالية شرقية','شمالية غربية','جنوبية شرقية','جنوبية غربية'].map(d=>side+' '+d))])].filter(Boolean).map(d=>'<option value="'+esc(d)+'"></option>').join('')+'</datalist>'+field('a','المساحة بالمتر المربع',u?.a,'number','required min=0.01 max=100000 step=any')+field('roof','مساحة السطح بالمتر المربع (اختياري)',u?.roof,'number','min=0.01 max=100000 step=any')+field('r','عدد الغرف',u?.r,'number','required min=1 max=100')+'<label>الحالة<select name="s">'+labels.map((l,k)=>`<option value="${k}" ${k===u?.s?'selected':''}>${l}</option>`).join('')+'</select></label>'+planInput('مخطط الوحدة (اختياري)','plan',u?.plan)+patternFields(u)+(u?'<label><span><input type="checkbox" name="remove"> حذف هذه الوحدة عند الحفظ</span></label>':''),async v=>{
 const next=structuredClone(data)
 next[i].floors=height(p);next[i].annex=annex(p)
 let uploaded=null
 if(v.remove)next[i].units.splice(j,1)
  else {
   const file=form.elements.plan.files[0]
   next[i].units[j]={n:+v.n,f:+v.f,a:+v.a,...(v.roof?{roof:+v.roof}:{}),r:+v.r,d:v.d.trim(),s:+v.s,...(u?.plan?{plan:u.plan}:{})}
   if(!valid(next))throw Error('راجع البيانات وتأكد من عدم تكرار رقم المشروع أو الوحدة ومن أن رابط الموقع يبدأ بـ https://')
   uploaded=file?await uploadPlan(file,'unit',+v.n):null
   if(uploaded)next[i].units[j].plan=uploaded
  }
 const selected=new Set(new FormData(form).getAll('match').map(Number))
 if(selected.size&&!v.remove&&u&&u.n===+v.n&&u.f===+v.f){
  if(!confirm('سيتم استبدال '+(v.specs==='all'?'الواجهة والمساحة وعدد الغرف':'الواجهة')+' في الوحدات '+[...selected].join('، ')+' دون تغيير حالاتها. هل تريد المتابعة؟'))throw Error('لم يتم الحفظ. يمكنك تعديل اختيارك.')
  copySpecs(next[i],next[i].units[j],selected,v.specs==='all')
 }
  try{return await commit(next,i)}catch(err){if(uploaded)throw Error('تم رفع المخطط ولكن تعذر حفظ البيانات؛ الملف قد يبقى دون ربط. '+err.message);throw err}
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
