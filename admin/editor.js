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
const versionDates=new Intl.DateTimeFormat('ru-RU',{dateStyle:'short',timeStyle:'short'})
let versions=[],beforeVersion=null,historyLoading=false,historyError='',historyLoaded=false,historyRequest=0,historyFailedReset=false
function versionLabel(entry){
  if(entry.kind==='initial')return 'Исходная расстановка'
  if(entry.kind==='imported_previous')return 'Предыдущая сохранённая'
  if(entry.kind==='imported_current')return 'Версия до обновления'
  return 'Версия '+entry.id
}
function drawVersions(dirty){
  const list=$('versions')
  const active=server.active_publication_id
  $('versions-more').hidden=!beforeVersion&&!historyError
  $('versions-more').disabled=historyLoading||busy
  $('versions-more').textContent=historyError?'Повторить':'Показать ещё'
  $('versions-status').textContent=historyLoading?'Загрузка истории…':historyError||
    (dirty?'Сохраните изменения в черновик, прежде чем восстанавливать версию.':
      historyLoaded&&!versions.length?'Публикаций пока нет.':'')
  list.replaceChildren(...versions.map(entry=>{
    const item=document.createElement('li'), info=document.createElement('div')
    const title=document.createElement('strong'), detail=document.createElement('small')
    title.textContent=versionLabel(entry)
    const parts=[]
    if(entry.published_at)parts.push(versionDates.format(new Date(entry.published_at)))
    if(entry.restored_from)parts.push('из версии '+entry.restored_from)
    if(entry.id===active){
      parts.push('Сейчас на сайте')
      item.classList.add('active-version')
    }
    detail.textContent=parts.join(' · ')
    info.append(title)
    if(parts.length)info.append(detail)
    item.append(info)
    if(entry.id!==active){
      const button=document.createElement('button')
      button.type='button'
      button.textContent='Восстановить'
      button.setAttribute('aria-label','Восстановить: '+versionLabel(entry))
      button.disabled=busy||dirty
      button.onclick=()=>submit('restore',entry)
      item.append(button)
    }
    return item
  }))
}
async function loadVersions(reset=false){
  if(!reset&&(historyLoading||!beforeVersion&&!historyError))return
  const serial=++historyRequest
  historyLoading=true
  historyError=''
  render()
  try{
    const page=await StorageAPI.versions(token,reset?null:beforeVersion)
    if(serial!==historyRequest)return
    versions=reset?page.entries:[...versions,...page.entries]
    beforeVersion=page.next_before
    historyLoaded=true
  }catch(error){
    if(serial!==historyRequest)return
    historyFailedReset=reset
    historyError=error.message
  }finally{
    if(serial===historyRequest){
      historyLoading=false
      render()
    }
  }
}
$('publication-history').addEventListener('toggle',()=>{
  if($('publication-history').open&&!historyLoaded&&!historyLoading)void loadVersions(true)
})
$('versions-more').onclick=()=>loadVersions(!historyLoaded||Boolean(historyError&&historyFailedReset))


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
  drawVersions(dirty)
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
async function submit(action,target){
  if(busy||drag||Room.error(layout)&&!['rollback','restore'].includes(action))return
  if(action==='restore'&&(!target||!confirm('Восстановить выбранную расстановку для всех посетителей? Сохранённый черновик останется.')))return
  if(action==='rollback'&&!confirm('Вернуть предыдущую расстановку для всех посетителей?'))return
  busy=true
  render('Отправка…')
  let message,refreshHistory=false
  try{
    const payload=action==='save'?layout:action==='restore'?{id:target.id}:null
    server=await StorageAPI.edit(token,action,server.version,payload)
    refreshHistory=action!=='save'
    layout=copy(server.draft??server.published??Room.initial)
    if(action!=='save')past.length=future.length=0
    message={save:'Черновик сохранён',publish:'Расстановка опубликована',rollback:'Публикация отменена',restore:'Выбранная расстановка опубликована'}[action]
    if(['restore','rollback'].includes(action)&&server.draft)message+=' · открыт черновик'
  }catch(error){message=error.message}
  finally{busy=false;render(message)}
  if(refreshHistory){
    if($('publication-history').open)void loadVersions(true)
    else historyLoaded=false
  }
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
