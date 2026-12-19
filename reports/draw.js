import {columns} from '../public/layout.js'
import qr from 'qrcode'
const W=1440,H=2160,colors=['#20394a','#705200','#861822'],fills=['#ffffff','#ffed83','#ffb0ae'],dots=['#ffffff','#ffda00','#ed3037'],labels=['متاح','محجوز','مباع'],navy='#102f41',gold='#efd099',white='#ffffff'
export function draw(canvas,p,grids,date,page,total){
const c=canvas.getContext('2d')
const box=(x,y,w,h,r,color)=>{c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,r);c.fill();if(color==="#ffffff" && (r===18||r===50||r===28||r===12)){c.strokeStyle=r===28||r===12?"#637785":"#b9c7cf";c.lineWidth=3;c.stroke()}}
const line=(pts,col,width=2)=>{c.strokeStyle=col;c.lineWidth=width;c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke()}
function text(t,x,y,size,col,align='right',font='BOLD',max=1300){
 c.font=size+'px D'+font;c.textAlign=align;c.textBaseline='middle';c.direction='rtl';c.fillStyle=col;c.fillText(String(t),x,y,max)
}
const num=p.id.replace(/`+$/,''),url='https://abraj-project.vercel.app/?project='+encodeURIComponent(p.id)
const counts=[0,1,2].map(s=>p.units.filter(u=>u.s===s).length)
box(0,0,W,H,0,'#f7f6f1')
const sky=c.createLinearGradient(0,380,1240,0)
sky.addColorStop(0,'#366773');sky.addColorStop(.55,'#173f51');sky.addColorStop(1,'#0e283b')
box(0,0,W,424,0,sky)
box(315,54,174,174,87,'#e7bd80')
for(let i=0;i<18;i++){let y=210+(i*79)%110;box(i*40,y,38,390-y,0,'#264e5f')}
function tower(x,y,w,slant){
 c.save();c.translate(x,y)
 for(const side of [1,-1]){
 c.save();c.transform(side===1?1:-.52,side===1?.23:.29,0,1,0,0)
 box(0,0,w,380,0,side===1?'#1c4357':'#0c293e')
 for(let j=0;j<11;j++){
 for(let i=0;i<7;i++)box(7+i*(w-12)/7,12+j*32,(w-12)/7-4,19,0,(i*13+j*17+slant)%11<2?'#f6cf91':side===1?'#427180':'#2c5063')
 box(0,j*32,w,5,0,side===1?'#bdc8bc':'#80989a')
 }
 box(0,0,5,380,0,gold);box(w-5,0,5,380,0,'#8ea8ad');c.restore()}
 c.restore()
}
c.save();c.beginPath();c.rect(0,0,780,375);c.clip();tower(448,173,161,1);tower(175,35,211,2);tower(20,140,193,4);c.restore()
line([[1384,106],[1384,55],[1367,46],[1367,92],[1350,92],[1350,35],[1334,43],[1334,106],[1318,106],[1318,69],[1303,77],[1303,106],[1386,106]],gold,6)
text('أبراج الرفاهية',1279,77,51,white)
text('تحديث الوحدات',702,65,33,gold,'center')
text(date,702,108,29,white,'center','MEDIUM')
text('مشروع '+num,1388,205,90,white,'right','BOLD',735)
text([p.name,p.district].filter(Boolean).join('  ·  '),1385,295,47,gold,'right','MEDIUM',735)
box(44,370,1352,148,24,'#e5e4de');box(44,365,1352,148,24,white)
;[p.units.length,...counts].forEach((v,i)=>{
const x=1227-i*338
if(i)line([[x+169,400],[x+169,478]],'#e5e7e4')
if(i){
 box(x-141,389,282,100,50,fills[i-1])
 box(x+68,411,56,56,28,dots[i-1])
}
text(v,x+(i?18:69),441,57,i?colors[i-1]:navy,'center')
text(i?labels[i-1]:'الوحدات',x-(i?77:49),440,36,i?colors[i-1]:navy,'center','BOLD',138)
})
const gap=15, rowCount=grids.reduce((t,g)=>t+g.rows,0),rh=(1910-550-(grids.length-1)*22-(rowCount-grids.length)*gap)/rowCount
let y=550
for(const {f,units,cols,rows} of grids){
const top=p.annex&&f===(p.floors||Math.max(...p.units.map(u=>u.f))),bh=rows*rh+(rows-1)*gap
box(1228,y,168,bh,19,top?'#245263':navy)
text('الدور',1312,y+bh/2-(top?45:28),31,'#cee0e4','center','MEDIUM')
text(['','الأول','الثاني','الثالث','الرابع','الخامس'][f]||f,1312,y+bh/2+(top?0:25),41,white,'center')
if(top)text('الملحقات',1312,y+bh/2+46,29,gold,'center')
const layout=columns(p,units)
const paint=(u,x,v,w,rh)=>{
const s=u.s,ink=colors[s],large=rh>200,extra=u.roof>0

box(x,v,w,rh,18,fills[s])
if(rh<112){
 box(x+w-77,v+9,62,43,12,ink)
 text(u.n,x+w-46,v+32,33,white,'center','BOLD',56)
 text(labels[s],x+19,v+29,27,ink,'left')
 text(u.d,x+w/2,v+30,29,navy,'center','BOLD',w-245)
 text(u.a+' م²  ·  '+(u.r===1?'غرفة واحدة':u.r===2?'غرفتان':u.r+' غرف')+(u.roof?'  ·  سطح '+u.roof+' م²':''),x+w/2,v+rh-21,27,ink,'center','MEDIUM',w-26)
 return
}
box(x+w-(large?104:77),v+9,large?88:62,large?66:43,12,ink)
text(u.n,x+w-(large?60:46),v+(large?44:32),large?47:35,white,'center','BOLD',large?82:58)
box(x+17,v+20,23,23,12,dots[s])
text(labels[s],x+49,v+32,30,ink,'left')
let spec=u.a+' م²  ·  '+(u.r===1?'غرفة واحدة':u.r===2?'غرفتان':u.r+' غرف')
if(extra)spec+='  ·  سطح '+u.roof+' م²'
if(u.d)text(u.d,x+w/2,v+rh*.58,large?43:30,navy,'center','BOLD',w-21)
text(spec,x+w/2,v+rh*(u.d?.84:.54),large?37:28,ink,'center','MEDIUM',w-32)
}
if(layout){
 const w=(1169-(layout.length-1)*gap)/layout.length
 layout.forEach((col,i)=>{
  const h=(bh-(col.length-1)*gap)/col.length
  col.forEach((u,j)=>paint(u,1213-w-i*(w+gap),y+j*(h+gap),w,h))
 })
}else units.forEach((u,i)=>{
 const row=Math.floor(i/cols),count=Math.min(cols,units.length-row*cols),w=(1169-(count-1)*gap)/count
 paint(u,1213-w-(i%cols)*(w+gap),y+row*(rh+gap),w,rh)
})
y+=bh+22
}
if(!grids.length)text('لم تُضف وحدات بعد',720,1170,49,navy,'center')
box(0,1950,W,210,0,navy)
text(total>1?'صفحة '+page+' من '+total:'حالة الوحدات وقت التحديث',1386,2021,44,white)
text('امسح الرمز للاطّلاع على أحدث حالات البيع والحجز',1386,2091,33,gold,'right','MEDIUM')
text('abraj-project.vercel.app',277,2054,31,'#dcebed','left','MEDIUM')
const code=qr.create(url,{errorCorrectionLevel:'M'}).modules,step=Math.floor(190/(code.size+8)),n=(code.size+8)*step
box(49,1961,188,188,15,white)
for(let i=0;i<code.size;i++)for(let j=0;j<code.size;j++)if(code.get(i,j))box(143-n/2+(j+4)*step,2055-n/2+(i+4)*step,step,step,0,'#061928')
}
