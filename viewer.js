
const $=s=>document.getElementById(s),v=$('v'),rooms=$('rooms'),roof=$('roof'),msg=$('msg')
function fail(e){msg.textContent=e.message||String(e)}
window.onerror=(e)=>fail(e)
async function loadModel(pageUrl){
 const result=await fetch(new URL('./Room.glb',pageUrl))
 if(!result.ok)throw Error('Комната не загрузилась (HTTP '+result.status+').')
 return new Uint8Array(await result.arrayBuffer())
}
async function init(){
const g=v.getContext('webgl2',{antialias:true})
if(!g)throw Error('Для 3D включите аппаратное ускорение в браузере и перезапустите браузер.')
const editor=window.parent!==window && location.search==='?editor'
const [bytes,initialLayout]=await Promise.all([loadModel(new URL(location.href)),editor?Room.initial:StorageAPI.published()])
const header=new DataView(bytes.buffer)
if(bytes.length<28||header.getUint32(0,true)!==0x46546c67||header.getUint32(8,true)!==bytes.length)throw Error("Некорректный файл 3D-модели.")
const len=new DataView(bytes.buffer).getUint32(12,true),j=JSON.parse(new TextDecoder().decode(bytes.subarray(20,20+len))),start=28+len
function buf(i){const a=j.bufferViews[i];return bytes.subarray(start+(a.byteOffset||0),start+(a.byteOffset||0)+a.byteLength)}
const blue=blueRoom()

const program=g.createProgram()
function shader(type,src){const s=g.createShader(type);g.shaderSource(s,'#version 300 es\n'+src);g.compileShader(s);if(!g.getShaderParameter(s,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(s));g.attachShader(program,s)}
shader(g.VERTEX_SHADER,`layout(location=0) in vec3 p;layout(location=1) in vec3 n;layout(location=2) in vec2 uv;
uniform vec3 pos,eye,dir,rightV,upV;uniform vec4 q;uniform vec2 lens;uniform bool planView;
out vec3 materialPos;out vec3 worldPos;out vec3 normal;out vec2 st;
vec3 rot(vec3 a){return a+2.*cross(q.xyz,cross(q.xyz,a)+q.w*a);}
void main(){vec3 x=rot(p)+pos-eye;worldPos=x+eye;materialPos=p;float z=dot(x,dir);vec2 xy=vec2(dot(x,rightV),dot(x,upV))*lens;gl_Position=planView?vec4(xy,z*.04-1.,1.):vec4(xy,z*1.0006-.060018,z);normal=rot(n);st=uv;}`)
shader(g.FRAGMENT_SHADER,`precision highp float;in vec3 materialPos;in vec3 worldPos;uniform highp sampler3D volume;uniform bool planView;in vec3 normal;in vec2 st;uniform vec4 tint;uniform sampler2D tex;uniform bool textured;uniform bool blanket;uniform bool movable;
uniform vec3 chairPos,deskPos,lampPos;
uniform int highlight;
uniform float pickId;out vec4 col;
void main(){
 if(pickId>=0.){col=vec4(pickId,0.,0.,1.);return;}
 vec3 n=normalize(normal);float l=.64+.29*n.y+.32*max(0.,dot(n,normalize(vec3(-.6,.7,.42))));vec3 c=textured?texture(tex,st).rgb:pow(tint.rgb,vec3(.4545));
 vec3 p=vec3(worldPos.x,-worldPos.z,worldPos.y);
 vec3 d=vec3(n.x,-n.z,n.y);
 vec3 extent=vec3(16.,16.,4.);
 float nearBlock=textureLod(volume,(p+.109*d)/extent,1.3).r;
 float farBlock=textureLod(volume,(p+.27*d)/extent,2.7).r;
 float shade=clamp(1.-.49*nearBlock-.43*farBlock,.56,1.);
 vec3 windowRay=vec3(12.50,12.58,1.58)-p;
 vec3 ceilingRay=vec3(12.495,10.91,2.942)-p;
 float daylight=(.42+.58*max(0.,dot(d,normalize(windowRay))))/(1.+.45*dot(windowRay,windowRay));
 float bounce=(.3+.7*max(0.,dot(d,normalize(ceilingRay))))/(1.+.6*dot(ceilingRay,ceilingRay));
 vec3 tone=vec3(.87,.87,.87)+vec3(.31,.38,.48)*daylight+vec3(.35,.29,.21)*bounce;
 vec3 rgb=c*sqrt(l)*shade*tone;
 // Скрываем мелкий узор, когда его период становится меньше двух пикселей.
 vec3 fabric=movable?vec3(materialPos.x,-materialPos.z,materialPos.y):p;
 vec2 weave=(blanket?st:vec2(fabric.x,fabric.y+fabric.z))*524.;
 // У произведения синуса и косинуса две диагональные частоты.
 vec2 weaveWidth=blanket?fwidth(vec2(weave.x+weave.y,weave.x-weave.y)):fwidth(weave);
 float weaveVisibility=1.-smoothstep(1.2,3.14,max(weaveWidth.x,weaveWidth.y));
 float grain=fabric.y*1348.+1.9*sin(fabric.y*151.+fabric.z);
 float grainVisibility=1.-smoothstep(1.2,3.14,fwidth(grain));
 if(p.x>10.75&&p.x<14.24&&p.y>9.31&&p.y<12.51){
   if(p.z<.005){
     rgb=mix(rgb,vec3(dot(rgb,vec3(.33))),.61)*.93;
     vec2 chairOffset=(p.xy-chairPos.xy)/.36;
     rgb*=1.-.24*exp(-dot(chairOffset,chairOffset));
     vec2 delta=p.xy-deskPos.xy;
     vec2 desk=mat2(cos(deskPos.z),-sin(deskPos.z),sin(deskPos.z),cos(deskPos.z))*delta;
     float underDesk=smoothstep(-.493,-.013,desk.x)*smoothstep(-1.17,-.83,desk.y);
     rgb*=1.-.25*underDesk;
   }
   if(p.y>12.49||p.y<9.327||p.x<10.766)rgb=mix(rgb,vec3(dot(rgb,vec3(.33))),.8)*vec3(.93,.95,.99);
   float lamp=length(p-lampPos);
   rgb+=vec3(1.,.72,.29)*(.13+c)*.27*exp(-5.3*lamp);
   rgb+=vec3(.89,.76,.53)*.39*exp(-4.*length(ceilingRay));
   if(blanket||(c.b>c.r*1.35&&fabric.y<10.36&&fabric.z<.53))
     rgb*=.96+.057*weaveVisibility*sin(weave.x)*cos(weave.y);
   if(fabric.x<11.38&&fabric.y>11.44&&c.r>c.b&&c.r>.65)
     rgb*=.986+.018*grainVisibility*sin(grain);
 }
 // Граница отдельного тура. За порогом свет плавно гаснет.
 if(!planView&&p.x<10.76){
   float depth=1.-smoothstep(9.68,10.76,p.x);
   float glow=exp(-.85*length(vec2(p.y-10.2,p.z-1.6)));
   vec3 backdrop=vec3(.18,.19,.205)+vec3(.23,.20,.16)*glow;
   rgb=mix(rgb,backdrop,depth);
 }
 if(highlight>0)rgb=mix(rgb,highlight==1?vec3(.09,.83,.68):vec3(1.,.12,.08),.42);
 col=vec4(rgb,tint.a);}`)
g.linkProgram(program);if(!g.getProgramParameter(program,g.LINK_STATUS))throw Error(g.getProgramInfoLog(program));g.useProgram(program)
const U=Object.fromEntries(['movable','chairPos','deskPos','lampPos','pickId','highlight','pos','eye','dir','rightV','upV','q','lens','planView','tint','textured','blanket'].map(k=>[k,g.getUniformLocation(program,k)]))
const textures=new Array(j.textures.length)
const solidTexture=g.createTexture()
g.bindTexture(g.TEXTURE_2D,solidTexture)
g.texImage2D(g.TEXTURE_2D,0,g.RGBA,1,1,0,g.RGBA,g.UNSIGNED_BYTE,new Uint8Array([255,255,255,255]))
async function loadTexture(index){
 const im=j.images[j.textures[index].source]
 let blob
 if(im.uri){
  const response=await fetch(new URL(im.uri,location.href))
  if(!response.ok)throw Error('Текстура не загрузилась (HTTP '+response.status+').')
  blob=await response.blob()
 }else{
  blob=new Blob([buf(im.bufferView)],{type:im.mimeType})
 }
 const pic=await createImageBitmap(blob)
 try{
  const texture=g.createTexture()
  g.activeTexture(g.TEXTURE0)
  g.bindTexture(g.TEXTURE_2D,texture)
  g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,pic)
  g.generateMipmap(g.TEXTURE_2D)
  textures[index]=texture
 }finally{pic.close()}
}

// Approximate contact shading from the solid elements of this floor.
const vox=new Uint8Array(256*256*64)
for(const n of j.nodes){
 if(n.mesh==null||n.extras?.ceiling||n.extras?.overhead)continue
 const m=j.meshes[n.mesh].primitives[0],a=j.accessors[m.attributes.POSITION]
 if(!a.min||!a.max||j.materials[m.material].alphaMode==='BLEND')continue
 const [x,y,z,w]=n.rotation||[0,0,0,1],p=n.translation||[0,0,0]
 const half=a.max.map((v,i)=>(v-a.min[i])*.5)
 if(Math.min(...half)<.014||Math.abs(x)+Math.abs(z)>.17||Math.abs(4*w*y*(1-2*y*y))>.4)continue
 const X=Math.abs(1-2*y*y),Z=Math.abs(2*w*y)
 const rad=[X*half[0]+Z*half[2],X*half[2]+Z*half[0],half[1]]
 // После обрезки стены её локальное начало может лежать вне комнаты.
 const [cx,cy,cz]=a.max.map((value,i)=>(value+a.min[i])*.5)
 const center=[p[0]+(1-2*y*y)*cx+2*w*y*cz,
               -p[2]-(1-2*y*y)*cz+2*w*y*cx,p[1]+cy]
 const lo=center.map((v,i)=>Math.max(0,Math.round((v-rad[i])*16)))
 const hi=center.map((v,i)=>Math.min(i===2?64:256,Math.round((v+rad[i])*16)))
 if(hi[0]<=lo[0])continue
 for(let k=lo[2];k<hi[2];k++)for(let r=lo[1];r<hi[1];r++){const at=65536*k+256*r;vox.fill(255,at+lo[0],at+hi[0])}
}
const volume=g.createTexture()
const fixedVoxels=editor?vox.slice():null
function updateShadows(layout){
 if(fixedVoxels)vox.set(fixedVoxels)
 for(const block of blue.blocks){
   const {id,w,d}=block
   const transform=Room.pose(layout,id)
   const {x,z}=transform.point(block.x,block.z)
   const bounds={x,z,w,d,a:transform.a}
   const [bottom,top]={bed:[1,7],desk:[12,13],chair:[7,8],wardrobe:[2,36]}[id]
   const radius=Math.hypot(w,d)
   for(let i=Math.round((10.76+x-radius)*16);i<(10.76+x+radius)*16;i++){
     for(let r=Math.round((12.5-z-radius)*16);r<(12.5-z+radius)*16;r++){
       if(!Room.contains(bounds,(i+.5)/16-10.76,12.5-(r+.5)/16))continue
       for(let k=bottom;k<top;k++)vox[65536*k+256*r+i]=255
     }
   }
 }
 g.activeTexture(g.TEXTURE1)
 g.bindTexture(g.TEXTURE_3D,volume)
 g.texImage3D(g.TEXTURE_3D,0,g.R8,256,256,64,0,g.RED,g.UNSIGNED_BYTE,vox)
 for(const mode of [g.TEXTURE_WRAP_S,g.TEXTURE_WRAP_T,g.TEXTURE_WRAP_R])g.texParameteri(g.TEXTURE_3D,mode,g.CLAMP_TO_EDGE)
 g.texParameteri(g.TEXTURE_3D,g.TEXTURE_MIN_FILTER,g.LINEAR_MIPMAP_LINEAR)
 g.generateMipmap(g.TEXTURE_3D)
 g.uniform1i(g.getUniformLocation(program,'volume'),1)
 g.activeTexture(g.TEXTURE0)
}
function bind(i,target){const a=j.accessors[i];g.bindBuffer(target,g.createBuffer());g.bufferData(target,buf(a.bufferView),g.STATIC_DRAW);return a}
const usedMeshes=new Set(j.nodes.map(node=>node.mesh).filter(mesh=>mesh!=null))
const meshes=j.meshes.map((m,index)=>usedMeshes.has(index)?m.primitives.map(p=>{
const vao=g.createVertexArray();g.bindVertexArray(vao)
;['POSITION','NORMAL','TEXCOORD_0'].forEach((k,i)=>{if(p.attributes[k]==null)return;const a=bind(p.attributes[k],g.ARRAY_BUFFER);g.enableVertexAttribArray(i);g.vertexAttribPointer(i,i===2?2:3,a.componentType,false,j.bufferViews[a.bufferView].byteStride||0,a.byteOffset||0)})
const a=bind(p.indices,g.ELEMENT_ARRAY_BUFFER),mat=j.materials[p.material],mtr=mat.pbrMetallicRoughness||{}
return {vao,a,tint:mtr.baseColorFactor||[1,1,1,1],textureIndex:mtr.baseColorTexture?.index,glass:mat.alphaMode==='BLEND'}}):[])
const objects=uploadBlue(g,blue.parts).concat(j.nodes.filter(n=>n.mesh!=null).flatMap(n=>meshes[n.mesh].map(m=>({...m,n})))).sort((a,b)=>Number(a.glass)-Number(b.glass))
const cams=j.nodes.filter(n=>n.camera!=null&&j.cameras[n.camera].type==='perspective').sort((a,b)=>a.name.localeCompare(b.name))
cams.forEach(c=>rooms.add(new Option(c.name)))
let yaw=0,pitch,dist,center,inside,dirty=false

const doorLeaves = j.nodes.filter(node => /^Полотно(?:\.\d+)?$/.test(node.name))
const furniture = /^(Каркас|Корпус|Основание|Кровать|Матрас|Боковина|Подлокотник|Оттоманка|Модуль дивана|Цоколь секции|Стол(?:ешница)?|Полуостров|Ванна|Борт ванны|Стиральная машина|Духовка|Аквариум|Сиденье(?: кресла)?|Пуф(?:-мешок)?|Поддон|Инсталляция|Подушка оттоманки)(?:\.\d+)?$/
function bounds(node) {
 const primitive = j.meshes[node.mesh].primitives[0]
 const {min, max} = j.accessors[primitive.attributes.POSITION]
 return {min, max}
}
function angle(node) {
 const [,y,,w] = node.rotation || [0,0,0,1]
 return 2 * Math.atan2(y,w)
}
function rotatePoint(x,z,rotation) {
 return [x * Math.cos(rotation) + z * Math.sin(rotation),
         z * Math.cos(rotation) - x * Math.sin(rotation)]
}
const obstacles = j.nodes.flatMap(node => {
 if(node.mesh == null || !(/^(Стена|Коробка|Подоконник|Стеклопакет|Опора • оценка)(?:\.\d+)?$/.test(node.name) || furniture.test(node.name))) return []
 const {min,max} = bounds(node)
 const [x,y,z] = node.translation || [0,0,0]
 if(y + min[1] > 1.77 || y + max[1] <= .13) return []
 return [{x,z,min,max,rotation:angle(node)}]
})
const fixedCount=obstacles.length
function arrange(layout){
 const transforms={}
 for(const id of Room.ids)transforms[id]=Room.pose(layout,id)
 for(const {n} of objects){
   if(!n.furniture)continue
   const {translation,rotation}=transforms[n.furniture]
   n.translation=translation
   n.rotation=rotation
 }
 obstacles.length=fixedCount
 for(const {x,z,w,d,a} of Room.boxes(layout)){
   obstacles.push({x:x+10.76,z:z-12.5,min:[-w,0,-d],max:[w,2,d],rotation:a})
 }
 const lamp=transforms.desk.point(3.135,.238)
 const desk=transforms.desk.point(3.143,1.09)
 g.uniform3f(U.lampPos,10.76+lamp.x,12.5-lamp.z,1.422)
 g.uniform3f(U.deskPos,10.76+desk.x,12.5-desk.z,transforms.desk.a)
 g.uniform3f(U.chairPos,10.76+layout.chair.x,12.5-layout.chair.z,0)
 updateShadows(layout)
}
arrange(initialLayout)
const doors = doorLeaves.map(node => {
 const [x,y,z] = node.translation
 const {min,max} = bounds(node)
 const rotation = angle(node)
 const [hingeX,hingeZ] = rotatePoint(min[0],0,rotation)
 const parts = [node, ...j.nodes.filter(part => {
  if(part.extras?.room || !/^(Ручка|Розетка)(?:\.\d+)?$/.test(part.name)) return false
  const [px,py,pz] = part.translation || [0,0,0]
  const [lx,lz] = rotatePoint(px-x,pz-z,-rotation)
  return Math.abs(py-1)<.05 && lx>0 && lx<max[0]+.03 && Math.abs(lz)<.092
 })].map(part => ({part, position:part.translation.slice(), rotation:angle(part)}))
 return {x,z,min,max,rotation,hinge:[x+hingeX,z+hingeZ],parts,open:false}
})
function touches(x,z,body,radius=.15) {
 const [localX,localZ] = rotatePoint(x-body.x,z-body.z,-body.rotation)
 const dx = Math.max(body.min[0]-localX,0,localX-body.max[0])
 const dz = Math.max(body.min[2]-localZ,0,localZ-body.max[2])
 return dx * dx + dz * dz <= radius * radius
}
function blocked(x,z) {
 return obstacles.some(body=>touches(x,z,body)) || doors.some(body=>touches(x,z,body))
}
const floors=j.nodes.filter(node=>node.mesh!=null&&/^Пол(?:\.\d+)?$/.test(node.name)).map(node=>{
 const [x,y,z]=node.translation
 const {min,max}=bounds(node)
 return {x,z,min,max,rotation:angle(node),height:y+max[1]}
})
const planBounds={
 left:Math.min(...floors.map(f=>f.x+f.min[0])),
 right:Math.max(...floors.map(f=>f.x+f.max[0])),
 front:Math.min(...floors.map(f=>f.z+f.min[2])),
 back:Math.max(...floors.map(f=>f.z+f.max[2]))
}
let planZoom=1
const marker=$('entry-marker')
function planHalfHeight(){
 const aspect=v.width/v.height
 return 0.58*Math.max(planBounds.back-planBounds.front,(planBounds.right-planBounds.left)/aspect)/planZoom
}
function pickFloor(event){
 const rect=v.getBoundingClientRect()
 const halfHeight=planHalfHeight()
 const x=center[0]+((event.clientX-rect.left)/rect.width*2-1)*halfHeight*v.width/v.height
 const z=center[2]+((event.clientY-rect.top)/rect.height*2-1)*halfHeight
 const floor=floors.find(body=>touches(x,z,body,.001))
 return floor&&!blocked(x,z)?{x,z,floor}:null
}
function entryYaw(x,z){
 let best=0,bestDistance=-1
 for(let direction=0;direction<8;direction++){
  const heading=direction*Math.PI/4
  let distance=.25
  for(;distance<3;distance+=.25){
   const nextX=x+distance*Math.sin(heading),nextZ=z-distance*Math.cos(heading)
   if(blocked(nextX,nextZ)||!floors.some(floor=>touches(nextX,nextZ,floor,.001)))break
  }
  if(distance>bestDistance){bestDistance=distance;best=heading}
 }
 return best
}
function clearSpawn(position) {
 const [x,y,z]=position
 if(canWalk(x,z))return position
 for(let radius=.04;radius<=.56;radius+=.04){
  for(let i=0;i<32;i++){
   const angle=i*Math.PI/16
   const xx=x+radius*Math.cos(angle),zz=z+radius*Math.sin(angle)
   if(canWalk(xx,zz))return [xx,y,zz]
  }
 }
 for(let xx=planBounds.left+.2;xx<planBounds.right;xx+=.12){
   for(let zz=planBounds.front+.2;zz<planBounds.back;zz+=.12){
     if(canWalk(xx,zz))return [xx,y,zz]
   }
 }
 return position
}
function facingDoor() {
 if(!inside) return undefined
 for(let depth=.1;depth<=1.85;depth+=.05){
  const x=center[0]+depth*sin(yaw),z=center[2]-depth*cos(yaw)
  const door=doors.find(body=>{
   if(touches(x,z,body,.12))return true
   if(!body.open)return false
   const leaf=body.parts[0]
   return touches(x,z,{...body,x:leaf.position[0],z:leaf.position[2],rotation:leaf.rotation},.12)
  })
  if(door)return door
  if(obstacles.some(body=>touches(x,z,body,.02)))break
 }
}
function toggleDoor(){
 const door=facingDoor()
 if(!door)return
 const [hx,hz]=door.hinge
 const rotation=door.parts[0].rotation
 const position=door.parts[0].position
 const side=rotatePoint(center[0]-hx,center[2]-hz,-rotation)[1]
 const turn=door.open?0:Math.sign(side||1)*Math.PI/2
 const [x,z]=rotatePoint(position[0]-hx,position[2]-hz,turn)
 const next={...door,x:hx+x,z:hz+z,rotation:rotation+turn}
 if(touches(center[0],center[2],next))return
 Object.assign(door,next,{open:!door.open})
 for(const {part,position,rotation} of door.parts){
  const [x,z]=rotatePoint(position[0]-hx,position[2]-hz,turn)
  const half=(rotation+turn)/2
  part.translation=[hx+x,position[1],hz+z]
  part.rotation=[0,Math.sin(half),0,Math.cos(half)]
 }
 refresh()
}

const {sin,cos}=Math
let selection=null,invalid=false
function draw(picking=false){
 updateDoorButton()
 $('aim').hidden=!(inside&&active);dirty=false;const ar=v.width/v.height,f=inside?1.32:1/planHalfHeight(),d=[sin(yaw)*cos(pitch),sin(pitch),-cos(yaw)*cos(pitch)]
 g.viewport(0,0,v.width,v.height);g.clearColor(...(inside?[.18,.19,.205,1]:[.91,.91,.884,1]));g.depthMask(true);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);g.enable(g.DEPTH_TEST);g.disable(g.BLEND)
 g.uniform3fv(U.eye,center.map((x,i)=>x-dist*d[i]));g.uniform3fv(U.dir,d);g.uniform3fv(U.rightV,[cos(yaw),0,sin(yaw)]);g.uniform3fv(U.upV,[-sin(yaw)*sin(pitch),cos(pitch),cos(yaw)*sin(pitch)]);g.uniform2f(U.lens,f/ar,f);g.uniform1i(U.planView,!inside)
 let transparent=false
 for(const {n,vao,a,tint,tex,textureIndex,glass} of objects){
 if(editor&&inside&&/^(Стена\.054|Плинтус\.059|У тахты)$/.test(n.name))continue
 if(!roof.checked&&(n.extras?.ceiling||n.extras?.overhead))continue
 if(!picking&&glass&&!transparent){transparent=true;g.enable(g.BLEND);g.blendFunc(g.SRC_ALPHA,g.ONE_MINUS_SRC_ALPHA);g.depthMask(false)}
 const texture=tex||textures[textureIndex]
 g.uniform1i(U.movable,n.furniture?1:0)
 g.uniform1f(U.pickId,picking?(Room.ids.indexOf(n.furniture)+1)/5:-1)
 g.uniform1i(U.highlight,selection&&selection===n.furniture?(invalid?2:1):0)
 g.uniform1i(U.blanket,n.extras?.blanket?1:0)
 g.uniform4fv(U.q,n.rotation||[0,0,0,1]);g.uniform3fv(U.pos,n.translation||[0,0,0]);g.uniform4fv(U.tint,tint);g.uniform1i(U.textured,texture?1:0);g.bindTexture(g.TEXTURE_2D,texture||solidTexture);g.bindVertexArray(vao);g.drawElements(g.TRIANGLES,a.count,a.componentType,a.byteOffset||0)
 }
 if(g.getError())throw Error('Ошибка WebGL при отрисовке')
}

const pressed=new Set()
const motion=new Set(['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'])
let lastTime=0
let stickId=null, stickForward=0, stickRight=0, lookPointer=null
const stick=$('joystick'), thumb=$('joystick-thumb')
const mobileControls=$('mobile-controls'), mobileFullscreen=$('mobile-fullscreen')
const mobileDoor=$('mobile-door')
function updateDoorButton(){
 const door=touch&&inside&&active&&menu.hidden?facingDoor():null
 mobileDoor.hidden=!door
 if(door){
  const label=door.open?'Закрыть дверь':'Открыть дверь'
  if(mobileDoor.textContent!==label)mobileDoor.textContent=label
 }
}
mobileDoor.onclick=()=>{if(touch&&active&&menu.hidden)toggleDoor()}
function resetStick(){
 stickId=null
 stickForward=0
 stickRight=0
 thumb.style.transform=''
}
function moving(){return active&&(pressed.size>0||stickForward!==0||stickRight!==0)}
function updateStick(event){
 const rect=stick.getBoundingClientRect()
 const radius=rect.width*.31
 const x=(event.clientX-rect.left-rect.width/2)/radius
 const y=(event.clientY-rect.top-rect.height/2)/radius
 const wasMoving=moving()
 const length=Math.hypot(x,y)
 thumb.style.transform='translate('+x/Math.max(1,length)*radius+'px,'+y/Math.max(1,length)*radius+'px)'
 const strength=Math.max(0,Math.min(1,(length-.12)/.88))
 stickForward=length?-y/length*strength:0
 stickRight=length?x/length*strength:0
 if(!wasMoving&&moving())lastTime=performance.now()
 refresh()
}
stick.onpointerdown=event=>{
 if(!active||!inside||stickId!==null)return
 event.preventDefault()
 stickId=event.pointerId
 stick.setPointerCapture(stickId)
 updateStick(event)
}
stick.onpointermove=event=>{if(event.pointerId===stickId)updateStick(event)}
function endStick(event){if(event.pointerId===stickId)resetStick()}
stick.onpointerup=stick.onpointercancel=stick.onlostpointercapture=endStick

function stopMoving(){pressed.clear();resetStick();lookPointer=null;lastTime=0}
function refresh(){if(!dirty){dirty=true;requestAnimationFrame(frame)}}
function frame(now){
 if(moving()){
  const dt=Math.max(0,Math.min(.08,(now-lastTime)/1000))
  lastTime=now
  const down=(a,b)=>Number(pressed.has(a)||pressed.has(b))
  const forward=down('KeyW','ArrowUp')-down('KeyS','ArrowDown')+stickForward
  const right=down('KeyD','ArrowRight')-down('KeyA','ArrowLeft')+stickRight
  const step=dt*(inside?1.85:4.2)/Math.max(1,Math.hypot(forward,right))
  move(step*forward,step*right)
 }
 draw()
 if(moving())refresh()
}
function change(){
 const c=cams[rooms.selectedIndex-1];inside=!!c;roof.checked=inside
 if(c){const [x,y,z,w]=c.rotation;center=clearSpawn(c.translation.slice());yaw=Math.atan2(-2*(x*z+w*y),1-2*(x*x+y*y));pitch=Math.asin(2*(w*x-y*z));dist=0}
 else{center=[(planBounds.left+planBounds.right)/2,0,(planBounds.front+planBounds.back)/2];yaw=0;pitch=-Math.PI/2;dist=22;planZoom=1}
 marker.hidden=true
 if(!inside)msg.textContent='Выберите свободное место на полу · Esc — меню'
 refresh()
}
function resize(){v.width=innerWidth*Math.min(devicePixelRatio,1.5);v.height=innerHeight*Math.min(devicePixelRatio,1.5);refresh()}
window.onresize=resize;resize();rooms.onchange=()=>{change();rooms.blur()};roof.onchange=refresh;$('home').onclick=()=>{rooms.selectedIndex=0;change();play()};rooms.selectedIndex=1;change()

const menu=$('menu'),touchMenu=$('touchMenu'),startTour=$('start-tour')
let active=false
let touch=matchMedia('(any-pointer: coarse)').matches||navigator.userAgentData?.mobile===true||
 (navigator.maxTouchPoints>0&&(matchMedia('(hover: none)').matches||/Android|iPhone|iPad|Mobile/i.test(navigator.userAgent)))
function syncMobile(){
 startTour.hidden=!inside||active||!menu.hidden
 msg.hidden=!startTour.hidden||!menu.hidden
 const visible=touch&&menu.hidden
 mobileControls.hidden=!visible
 touchMenu.hidden=!visible
 stick.hidden=!inside||!active
 document.body.classList.toggle('touch-controls',touch)
 updateDoorButton()
}
function useTouch(){
 if(touch)return
 touch=true
 syncMobile()
}
syncMobile()
v.addEventListener('touchstart',useTouch,{passive:true})
startTour.addEventListener('touchstart',useTouch,{passive:true})
function pause(){stopMoving();
 active=false;marker.hidden=true;menu.hidden=false;msg.hidden=true;syncMobile()
 if(document.pointerLockElement===v)document.exitPointerLock()
}
function play(){stopMoving();menu.hidden=true;msg.hidden=false;
 if(!inside){active=false;syncMobile();msg.textContent='Выберите свободное место на полу';refresh();return}
 v.focus({preventScroll:true});
 active=true;syncMobile();refresh()
 msg.textContent=touch?'Слева движение · справа обзор':'Esc — меню · WASD — движение'
 if(!touch && document.pointerLockElement!==v){
  try{v.requestPointerLock?.()?.catch(()=>{})}catch{}
 }
}
document.addEventListener('pointerlockchange',()=>{
 if(document.pointerLockElement===v){if(!active)document.exitPointerLock()}
 else if(active)pause()
})
startTour.onclick=play
$('resume').onclick=play
touchMenu.onclick=pause
const fullscreen=$('fullscreen')
const fullscreenHelp=$('fullscreen-help')
async function toggleFullscreen(){
 try{
  if(document.fullscreenElement)await document.exitFullscreen()
  else if(document.fullscreenEnabled&&document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen()
  else fullscreenHelp.showModal()
 }catch{
  if(!fullscreenHelp.open)fullscreenHelp.showModal()
 }
}
fullscreen.onclick=mobileFullscreen.onclick=toggleFullscreen
document.addEventListener('fullscreenchange',()=>{
 const label=document.fullscreenElement?'Выйти из полноэкранного режима':'На весь экран'
 fullscreen.textContent=mobileFullscreen.textContent=label
})

function enterAt(event){
 if(event.pointerType==='touch'||event.sourceCapabilities?.firesTouchEvents)useTouch()
 if(!menu.hidden||active)return
 if(!inside){
  const entry=pickFloor(event)
  if(!entry){msg.textContent='Выберите свободное место на полу, где нет стены или мебели';return}
  const {x,z,floor}=entry
  center=[x,floor.height+1.62,z];yaw=entryYaw(x,z);pitch=0;dist=0;inside=true;roof.checked=true
  marker.hidden=true;refresh()
 }
 play()
}
v.onclick=enterAt
const sensitivity=$('look-sensitivity')
const sensitivityValue=$('look-sensitivity-value')
const sensitivityKey='virtual-home-look-sensitivity'
let lookScale=1
function applySensitivity(){
 const percent=Number(sensitivity.value)
 lookScale=percent/100
 sensitivityValue.textContent=percent+'%'
}
try{
 const saved=localStorage.getItem(sensitivityKey)
 if(saved!==null&&Number.isFinite(Number(saved)))sensitivity.value=saved
}catch{}
applySensitivity()
sensitivity.oninput=()=>{
 applySensitivity()
 try{localStorage.setItem(sensitivityKey,sensitivity.value)}catch{}
}
function look(dx,dy){
 const speed=.0026*lookScale
 yaw+=dx*speed
 pitch=Math.max(-1.568,Math.min(inside?1.55:-.04,pitch-dy*speed))
 refresh()
}
v.onpointerdown=e=>{
 if(e.pointerType==='mouse'&&touch&&menu.hidden&&inside){
  touch=false
  syncMobile()
  if(active)play()
 }
 if(e.pointerType!=='touch')return
 useTouch()
 if(!menu.hidden||!inside||lookPointer!==null)return
 if(!active)play()
 v.setPointerCapture(e.pointerId)
 lookPointer={id:e.pointerId,x:e.clientX,y:e.clientY}
}
function endLook(event){if(lookPointer?.id===event.pointerId)lookPointer=null}
v.onpointerup=event=>{
 if(event.pointerType==='touch'&&!inside)enterAt(event)
 endLook(event)
}
v.onpointercancel=v.onlostpointercapture=endLook
v.onpointerleave=()=>{marker.hidden=true}
v.onpointermove=e=>{
 if(!inside&&menu.hidden&&e.pointerType==='mouse'){
  marker.hidden=!pickFloor(e)
  marker.style.left=e.clientX+'px';marker.style.top=e.clientY+'px'
  return
 }
 if(!active||lookPointer?.id!==e.pointerId)return
 look(e.clientX-lookPointer.x,e.clientY-lookPointer.y)
 lookPointer.x=e.clientX
 lookPointer.y=e.clientY
}
document.addEventListener('mousemove',e=>{
 if(active&&!e.sourceCapabilities?.firesTouchEvents&&lookPointer===null)look(e.movementX,e.movementY)
})
window.addEventListener('blur',()=>{if(active)pause()})

function canWalk(x,z){
 return floors.some(floor=>touches(x,z,floor,0))&&!blocked(x,z)
}
function move(forward,right){
 const dx=forward*sin(yaw)+right*cos(yaw)
 const dz=right*sin(yaw)-forward*cos(yaw)
 if(canWalk(center[0]+dx,center[2])) center[0]+=dx
 if(canWalk(center[0],center[2]+dz)) center[2]+=dz
 refresh()
}

v.onwheel=e=>{if(!menu.hidden)return;e.preventDefault();if(inside)move(-Math.sign(e.deltaY)*.18,0);else {planZoom=Math.min(2.4,Math.max(.7,planZoom*Math.exp(-e.deltaY*.001)));marker.hidden=true};refresh()}

window.addEventListener('keydown',e=>{
 if(e.code==='Escape'){if(menu.hidden&&!e.repeat)pause();return}
 if(active && menu.hidden && !e.repeat && e.code==='KeyE'){toggleDoor();return}
 if(!inside||!menu.hidden||!motion.has(e.code)||e.ctrlKey||e.altKey||e.metaKey)return
 if(!active)play()
 e.preventDefault()
 if(e.repeat||pressed.has(e.code))return
 if(!moving())lastTime=performance.now()
 pressed.add(e.code);refresh()
},true)
window.addEventListener('keyup',e=>{pressed.delete(e.code)},true)
document.addEventListener('visibilitychange',()=>{if(document.hidden&&active)pause()})

if(editor){
 document.body.classList.add('editor')
 window.onresize=()=>{resize();setView(inside)}
 function setView(perspective){
   inside=perspective
   center=[12.495,0,-10.91]
   yaw=0
   pitch=inside?-1.03:-Math.PI/2
   dist=inside?1.7+Math.max(2.4,2.7*v.height/v.width):22
   roof.checked=false
   refresh()
 }
 window.roomEditor={
   setView,
   render(layout,id,error){
     selection=id
     invalid=!!error
     arrange(layout)
     refresh()
   },
   pick(x,y){
     draw(true)
     const pixel=new Uint8Array(4)
     g.readPixels(Math.floor(x*v.width),Math.floor((1-y)*v.height),1,1,g.RGBA,g.UNSIGNED_BYTE,pixel)
     refresh()
     return Room.ids[Math.round(pixel[0]/51)-1]
   },
   floor(x,y){
     const u=(2*x-1)*v.width/v.height,t=2*y-1
     const scale=inside?dist/(1.32+t*cos(pitch)/-sin(pitch)):planHalfHeight()
     return {x:1.735+u*scale,z:1.59+t*scale/-sin(pitch)}
   }
 }
 setView(false)
 window.parent.postMessage('room-ready',location.origin)
}
const textureQueue=[...new Set(objects.map(object=>object.textureIndex).filter(index=>index!=null))]
async function loadTextures(){
 let index
 while((index=textureQueue.shift())!==undefined){
  try{await loadTexture(index);refresh()}
  catch(error){console.warn('Текстура '+index,error)}
 }
}
requestAnimationFrame(()=>{
 requestAnimationFrame(()=>{
  for(let worker=0;worker<Math.min(4,textureQueue.length);worker++)void loadTextures()
 })
})
}
init().catch(fail)
