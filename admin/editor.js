const $=id=>document.getElementById(id)
const params=new URLSearchParams(location.hash.slice(1))
const token=params.get('access_token')
if(location.hash)history.replaceState(null,'',location.pathname)
let server,layout,scene,drag,busy=false
let selected='chair',perspective=false
const past=[],future=[]
const fields=['x','z','angle']
const copy=structuredClone
const round=n=>Math.round(n*1000)/1000

function render(message=''){
  const problem=Room.error(layout)
  const saved=server.draft??server.published??Room.initial
  const dirty=Room.ids.some(id=>fields.some(key=>layout[id][key]!==saved[id][key]))
  $('status').classList.toggle('error',!!problem)
  $('status').textContent=problem||message||(dirty?'Есть несохранённые изменения':server.draft?'Черновик сохранён':server.published?'Опубликованная расстановка':'Исходная расстановка')
  $('selected').textContent=Room.names[selected]
  for(const button of $('items').children)button.setAttribute('aria-pressed',button.value===selected)
  for(const key of fields)$(key).value=round(layout[selected][key]*(key==='angle'?1:100))
  $('save').disabled=busy||!!problem||!dirty
  $('publish').disabled=busy||!!problem||dirty||!server.draft
  $('rollback').disabled=busy||!server.can_undo||dirty
  $('undo').disabled=busy||!past.length
  $('redo').disabled=busy||!future.length
  $('workspace').inert=busy
  scene?.render(layout,selected,problem)
}
function remember(previous){
  if(JSON.stringify(previous)===JSON.stringify(layout))return
  past.push({layout:previous,selected})
  future.length=0
}
function change(values){
  const before=copy(layout)
  Object.assign(layout[selected],values)
  remember(before)
  render()
}
function restore(from,to){
  if(!from.length)return
  to.push({layout,selected})
  const entry=from.pop()
  selected=entry.selected
  layout=entry.layout
  render()
}
$('undo').onclick=()=>restore(past,future)
$('redo').onclick=()=>restore(future,past)
$('reset').onclick=()=>change(Room.initial[selected])
function turn(delta){
  change({angle:(layout[selected].angle+delta)%360})
}
$('left').onclick=()=>turn(-90)
$('right').onclick=()=>turn(90)
for(const key of fields){
  $(key).onchange=()=>{
    const value=$(key).valueAsNumber
    if(!Number.isFinite(value))return render('Введите число')
    if(Math.abs(value)>10000)return render('Слишком большое значение')
    change({[key]:round(value/(key==='angle'?1:100))})
  }
}
for(const id of Room.ids){
  const button=document.createElement('button')
  button.value=id
  button.textContent=Room.names[id]
  button.onclick=()=>{selected=id;render()}
  $('items').append(button)
}
function view(mode){
  perspective=mode
  $('plan').setAttribute('aria-pressed',!mode)
  $('perspective').setAttribute('aria-pressed',mode)
  scene?.setView(mode)
}
$('plan').onclick=()=>view(false)
$('perspective').onclick=()=>view(true)
const surface=$('drag')
function coords(e){
  const rect=surface.getBoundingClientRect()
  return [(e.clientX-rect.left)/rect.width,(e.clientY-rect.top)/rect.height]
}
surface.onpointerdown=e=>{
  if(!scene||drag||e.button!==0)return
  const xy=coords(e)
  const id=scene.pick(...xy)
  if(!id)return
  selected=id
  surface.setPointerCapture(e.pointerId)
  drag={pointer:e.pointerId,start:scene.floor(...xy),x:e.clientX,y:e.clientY,before:copy(layout)}
  render()
}
surface.onpointermove=e=>{
  if(drag?.pointer!==e.pointerId)return
  if(!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<4)return
  drag.moved=true
  const point=scene.floor(...coords(e))
  for(const axis of ['x','z']){
    const value=drag.before[selected][axis]+point[axis]-drag.start[axis]
    layout[selected][axis]=$('snap').checked?Math.round(value*20)/20:round(value)
  }
  render()
}
surface.onpointerup=e=>{
  if(drag?.pointer!==e.pointerId)return
  remember(drag.before)
  drag=null
  render()
}
surface.onpointercancel=surface.onlostpointercapture=e=>{
  if(drag?.pointer!==e.pointerId)return
  layout=drag.before
  drag=null
  render()
}
window.addEventListener('message',e=>{
  if(e.origin!==location.origin||e.source!==$('room').contentWindow||e.data!=='room-ready')return
  scene=e.source.roomEditor
  view(perspective)
  render()
})
async function submit(action){
  if(busy||drag||Room.error(layout)&&action!=='rollback')return
  if(action==='rollback'&&!confirm('Вернуть предыдущую расстановку для всех посетителей?'))return
  busy=true
  render('Отправка…')
  let message
  try{
    server=await StorageAPI.edit(token,action,server.version,action==='save'?layout:null)
    layout=copy(server.draft??server.published??Room.initial)
    if(action!=='save')past.length=future.length=0
    message={save:'Черновик сохранён',publish:'Расстановка опубликована',rollback:'Публикация отменена'}[action]
    if(action==='rollback'&&server.draft)message+=' · открыт черновик'
  }catch(error){message=error.message}
  finally{busy=false;render(message)}
}
for(const action of ['save','publish','rollback'])$(action).onclick=()=>submit(action)
$('exit').onclick=async()=>{
  try{await StorageAPI.logout(token)}finally{location.replace(location.pathname)}
}
$('signin').onsubmit=async e=>{
  e.preventDefault()
  const button=e.target.querySelector('button')
  button.disabled=true
  try{
    await StorageAPI.login($('email').value.trim())
    $('notice').textContent='Откройте одноразовую ссылку из письма.'
  }catch(error){$('notice').textContent=error.message}
  finally{button.disabled=false}
}
async function start(){
  if(!StorageAPI.ready){
    $('info').textContent='Вход пока недоступен. Владельцу нужно подключить Supabase и разрешить адрес администратора.'
    return
  }
  if(token)try{
    server=await StorageAPI.edit(token)
    layout=copy(server.draft??server.published??Room.initial)
    $('login').hidden=true
    $('exit').hidden=$('workspace').hidden=false
    $('room').src='../?editor'
    render('Загрузка комнаты…')
    return
  }catch(error){$('notice').textContent=error.message}
  $('signin').hidden=false
  if(params.has('error'))$('notice').textContent='Ссылка недействительна. Запросите новую.'
}
start()
