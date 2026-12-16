// Комната 08. Метры от угла у окна: вправо вдоль стола, вверх, к двери.
function blueRoom(){
 const {sin,cos,PI,abs,hypot}=Math,T=2*PI
 const parts=new Map(),blocks=[]
 let furniture=null
 let zone='',origin=[0,0,0],turn=0
 function group(label,x=0,y=0,z=0,a=0){zone=label;origin=[x,y,z];turn=a}
 const rotate=([x,y,z],a)=>[x*cos(a)+z*sin(a),y,z*cos(a)-x*sin(a)]
 const add=(a,b)=>a.map((v,i)=>v+b[i]),mul=(a,k)=>a.map(v=>v*k)
 const point=p=>add(origin,rotate(p,turn))
 function block(x,z,w,d){
   const [u,,v]=point([x,0,z]),a=abs(cos(turn)),b=abs(sin(turn))
   blocks.push({id:furniture,x:3.47-v,z:u,w:(a*d+b*w)/2,d:(a*w+b*d)/2})
 }
 function grid(c,m,n,fn){
   const key=zone+c
   if(!parts.has(key))parts.set(key,{name:zone,furniture,color:c,p:[],i:[],uv:[]})
   const {p,i,uv}=parts.get(key),base=p.length/3
   for(let j=0;j<=n;j++)for(let k=0;k<=m;k++){
     const [x,y,z]=point(fn(k/m,j/n))
     p.push(14.23-z,y,x-12.5);uv.push(k/m,1-j/n)
     const a=base+j*(m+1)+k,b=a-m-1
     if(j*k)i.push(a,a-1,b-1,a,b-1,b)
   }
   return parts.get(key)
 }
 function box(c,x,y,z,w,h,d,r=0,a=0,pitch=0){
   const s=[w/2,h/2,d/2]
   r=Math.min(r,...s)
   const steps=r?5:1
   for(let k=0;k<3;k++)for(let sign of [-1,1]){
     grid(c,steps,steps,(u,v)=>{
       let p=[0,0,0];p[k]=sign*s[k]
       for(let [axis,t] of [[(k+1)%3,u],[ (k+2)%3,v]]){
         let q=t*2-1
         p[axis]=(axis===(k+1)%3?sign:1)*(r?Math.sign(q)*(s[axis]-r+r*(abs(q)-.2)/.8):s[axis]*q)
       }
       if(r){
         const q=p.map((t,i)=>Math.sign(t)*Math.max(0,abs(t)-s[i]+r)),l=hypot(...q)
         p=add(p,mul(q,r/l-1))
       }
       const [X,Y,Z]=p
       return add([x,y,z],rotate([X,Y*cos(pitch)-Z*sin(pitch),Z*cos(pitch)+Y*sin(pitch)],a))
     })
   }
 }
 function ball(c,x,y,z,w,h=w,d=w,a=0,steps=12){
   grid(c,steps,steps/2,(u,v)=>{
     const t=u*T,f=(v-.5)*PI
     return add([x,y,z],rotate([sin(t)*cos(f)*w/2,sin(f)*h/2,cos(t)*cos(f)*d/2],a))
   })
 }
 function cyl(c,x,y,z,r,h,top=r){
   grid(c,20,3,(u,v)=>{
     let R=[0,r,top,0][Math.round(v*3)]
     return [x+sin(u*T)*R,y+(v<.5?-1:1)*h/2,z+cos(u*T)*R]
   })
 }
 function wire(c,r,...pts){
   for(let j=1;j<pts.length;j++){
     let A=pts[j-1],B=pts[j],D=add(B,mul(A,-1)),l=hypot(...D)
     if(l<1e-7)continue
     let [x,y,z]=mul(D,1/l),s=hypot(x,z),U=s?[z/s,0,-x/s]:[1,0,0],V=s?[-x*y/s,s,-z*y/s]:[0,0,-y]
     grid(c,8,1,(t,v)=>add(v?B:A,add(mul(U,r*cos(T*t)),mul(V,r*sin(T*t)))))
   }
 }
 const arc=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n*T))
 const W='f4f2eb',F='e6dfd0',K='151519',B='27272c',M='a5a29b',L='a9b9e6',Y='e4db99',D='ad7953',N='243958',G='719435'
 const sides=[-1,1]
 function label(id,x,y,z,w,h){
   grid('@'+id,1,1,(u,v)=>[x+w*(u-.5),y+h*(v-.5),z])
 }
 function socket(x,y,count=1,z=.012){
   box(W,x,y,z,.073*count,.079,.014,.005)
   for(let i=0;i<count;i++){
     let X=x+.073*(i-(count-1)/2)
     ball('c3c0ba',X,y,z+.008,.051,.051,.006)
     for(let k of sides)ball(B,X+k*.009,y,z+.012,.004)
   }
 }
 function handle(x,y,z,croc=false){
   ball(croc?G:'888081',x,y,z,.037,.036,.035)
   if(croc)ball('98bc47',x-.016,y-.005,z+.012,.045,.015,.022)
   for(let s of sides){
     if(!croc)ball(M,x+s*.016,y,z,.014,.023,.013)
     ball(W,x+s*.007,y+.006,z+.016,.011)
     ball(K,x+s*.007,y+.006,z+.021,.006)
   }
 }
 group('Стена за столом')
 box('939598',1.59,1.63,.002,3.18,3.09,.004)
 socket(1.65,1.02,3);socket(1.66,.25,3);socket(.315,1.04)
 furniture="desk"
 group('Письменный стол')
 block(1.09,.327,2.14,.65)
 // Одна столешница с закруглением спереди справа.
 const edge = u => {
   if(u===0)return [.02,.657]
   const angle=(u*17-1)*PI/32
   return [2.03+.11*sin(angle),.547+.11*cos(angle)]
 }
 for(const height of [.753,.789]){
   grid(F,17,1,(u,v)=>{
     const [x,z]=edge(u)
     const depth=height===.789?1-v:v
     return [x,height,.007+depth*(z-.007)]
   })
 }
 grid(F,17,1,(u,v)=>{
   const [x,z]=edge(u)
   return [x,.753+.036*v,z]
 })
 grid(F,1,1,(u,v)=>[2.14-2.12*u,.753+.036*v,.007])
 grid(F,1,1,(u,v)=>[.02,.753+.036*v,.007+.65*u])
 grid(F,1,1,(u,v)=>[2.14,.753+.036*v,.547-.54*u])
 for(let z of [.061,.599])box(W,2.027,.387,z,.037,.739,.038,.004)
 box(W,2.027,.021,.33,.037,.036,.578)
 box(F,.292,.373,.338,.484,.644,.535)
 for(let i=0;i<4;i++){
   let y=.134+i*.158
   box(i==0||i==3?L:Y,.292,y,.615,.481,.154,.021,.003)
   if(i)handle(.292,y,.635,i<3)
   else ball(B,.292,y,.626,.005)
 }
 for(let x of [.09,.49])for(let z of [.12,.56])ball(B,x,.031,z,.055,.062,.047)
 box(W,.29,.702,.39,.29,.014,.36,0,.07)
 // Открытые полки обращены к рабочему месту.
 const shelfGroup = name=>group(name,.02,0,.553,PI/2)
 shelfGroup('Стеллаж')
 for(let x of [.031,.535])box(F,x,1.642,.139,.019,1.706,.265)
 for(let y of [1.207,1.535,1.889,2.203,2.486])box(F,.283,y,.139,.489,.018,.265)
 for(let x of [.086,.479])box(W,x,2.457,.019,.032,.04,.026)
 group('Предметы на столе')
 // Органайзер, флаконы, футляр и часы
 box(B,.136,.807,.145,.182,.036,.157)
 for(let i=0;i<16;i++)box(K,.048+.0116*i,.85,.218,.002,.112,.003)
 for(let y of [.82,.842,.864,.886,.905])box(K,.136,y,.218,.18,.002,.003)
 for(let x of [.048,.122,.224])box(K,x,.852,.143,.004,.119,.149)
 for(let i=0;i<6;i++)wire([D,'3875a1',M,K,'714689',Y][i],.003,[.158,.822,.14],[.133+i*.017,.976-.019*(i%3),.12+i*.01])
 cyl('bcbabb',.082,.895,.164,.027,.14);cyl(W,.082,.983,.164,.013,.036,.004)
 cyl(B,.479,.913,.067,.034,.248);ball(K,.479,1.04,.067,.07,.058,.07)
 for(let i=0;i<8;i++)box(M,.469,.824+i*.022,.101,.012,.002,.001)
 box(W,.166,.804,.362,.063,.029,.048,.014,.25)
 wire(M,.0015,...arc(16,t=>[.126+.019*cos(t),.792,.37+.008*sin(t)]))
 cyl('d6d3cb',.4,.819,.393,.051,.06);cyl(B,.4,.85,.393,.051,.003)
 label('clock',.4,.82,.445,.062,.027)
 function headset(c,x,y,z,r,flat){
   wire(c,.007,...arc(24,t=>[x+r*cos(t/2),y+(flat?0:r*sin(t/2)),z-(flat?r*sin(t/2):0)]))
   for(let s of sides)ball(c,x+s*r*.86,y,z,r*.59,r*.75,r*.91)
 }
 shelfGroup('Лампа')
 cyl(W,.446,1.227,.195,.065,.022)
 wire(W,.006,[.476,1.23,.155],[.476,1.489,.155],[.466,1.505,.169],[.422,1.505,.218])
 cyl(W,.422,1.464,.218,.035,.082,.025)
 cyl('fff4ae',.422,1.422,.218,.031,.004)
 wire(W,.002,[.49,1.223,.235],[.548,1.208,.276],[.56,1.05,.289],[.59,.806,.25],[.72,.794,.176])
 box(W,.56,1.046,.289,.021,.055,.014,.006)
 for(let x of [.056,.165])box(D,x,1.296,.166,.005,.16,.179)
 for(let z of [.078,.254])box('bf9060',.11,1.296,z,.11,.16,.005)
 box('d5578b',.183,1.225,.17,.029,.018,.167)
 box('dec095',.216,1.275,.06,.062,.118,.038)
 for(let x of [.4,.46]){cyl(K,x,1.3,.047,.015,.168);cyl(B,x,1.381,.047,.023,.047)}
 box(B,.306,1.238,.078,.115,.043,.027)
 for(let i=0;i<6;i++)ball(Y,.26+i*.018,1.24,.092,.013)
 box(W,.315,1.228,.163,.095,.023,.053)
 box(W,.443,1.27,.203,.052,.064,.052);box('bfd338',.443,1.303,.203,.052,.005,.052)
 shelfGroup('Альбом и коробки')
 box(W,.423,1.694,.094,.184,.3,.031);label('album',.423,1.694,.111,.18,.294)
 box('151d33',.475,1.61,.156,.09,.132,.013);ball('b99e5a',.475,1.623,.163,.038,.041,.002)
 box('30353a',.45,1.563,.179,.077,.038,.005)
 for(let i=0;i<4;i++){let x=.062+.016*i;cyl('b5ada6',x,1.594,.118,.007,.1);cyl(K,x,1.636,.118,.007,.023)}
 box(W,.173,1.595,.072,.097,.102,.047);box(B,.268,1.588,.078,.106,.088,.05)
 box(W,.205,1.583,.166,.081,.078,.038)
 for(let s of sides)ball(M,.205+s*.012,1.587,.186,.012,.021,.003)
 box(B,.295,1.546,.212,.074,.003,.045,0,-.17)
 shelfGroup('Вентилятор')
 ball(W,.38,1.92,.133,.154,.045,.131)
 cyl(W,.38,1.963,.132,.013,.09)
 for(let i=0;i<3;i++){
   const t=i*T/3
   grid('deddd9',12,4,(u,v)=>[.38+.051*cos(t)+.038*cos(u*T)*sin(v*PI),2.079+.051*sin(t)+.039*sin(u*T)*sin(v*PI),.161+.009*cos(v*PI)])
 }
 for(let r of [.03,.079,.098])wire(W,.002,...arc(40,t=>[.38+r*sin(t),2.079+r*cos(t),.19-r*.1]))
 for(let i=0;i<44;i++)wire(W,.00095,[.38,2.079,.194],[.38+.098*sin(i*T/44),2.079+.098*cos(i*T/44),.18])
 ball(W,.38,2.079,.196,.059,.059,.015);label('fan',.38,2.079,.205,.048,.017)
 wire(W,.002,...arc(28,t=>[.326+.07*sin(t),1.955+.051*cos(t),.08]))
 ball(B,.128,1.914,.143,.163,.032,.131)

 group('Компьютеры')
 box('28272b',1.004,.792,.417,.908,.006,.452,.003)
 grid('@mat',1,1,(u,v)=>[.55+.908*u,.796,.643-.452*v])
 // Открытый ноутбук на наклонной подставке
 box(B,.948,.879,.239,.36,.021,.263,.009,0,.61)
 // Экран и рамка используют одну точку поворота на задней кромке корпуса.
 const hingeY=.879+.1315*sin(.61),hingeZ=.239-.1315*cos(.61),tilt=-.12
 const lidPoint=(height,depth=0)=>[
   hingeY+height*cos(tilt)-depth*sin(tilt),
   hingeZ+height*sin(tilt)+depth*cos(tilt)
 ]
 wire(K,.011,[.778,hingeY,hingeZ],[1.118,hingeY,hingeZ])
 box(K,.948,...lidPoint(.112),.362,.224,.014,.006,0,tilt)
 grid('@screen',1,1,(u,v)=>[.948+.348*(u-.5),...lidPoint(.014+.198*v,.008)])
 box(B,.948,...lidPoint(.219,.007),.048,.006,.003,.001,0,tilt)
 box('49484a',.944,.838,.321,.107,.005,.064,.002,0,.61)
 for(let j=0;j<6;j++)for(let i=0;i<17;i++)box('434248',.794+i*.019,.961-j*.011,.155+j*.016,.016,.005,.016,0,0,.61)
 box(K,.965,.808,.474,.414,.022,.144,.006)
 for(let i=0;i<18;i++){
   box(['2cfdb8','29ec9c','fc4b51','fc3658','923aed','434bff'][Math.floor(i/3)],.772+i*.0225,.815,.546,.022,.005,.003)
   for(let j=0;j<6;j++)if(j!==5||i<4||i>10)box('39373b',.772+i*.0225,.825,.418+j*.022,.019,.012,.018,.002)
 }
 box(B,.929,.825,.528,.152,.012,.018,.003)
 ball(B,1.32,.812,.461,.068,.046,.112)
 wire(K,.002,[1.32,.82,.427],[1.319,.798,.333],[1.195,.799,.235],[1.126,.942,.161])
 group('Монитор',1.396,0,.178,-.32)
 cyl(K,0,.798,0,.098,.018);box(B,0,.853,0,.057,.105,.041)
 box(K,0,1.041,0,.418,.289,.042,.009)
 label('screen',0,1.048,.022,.389,.25)
 label('monitor',0,.91,.023,.049,.01)
 ball('65cce7',.184,.91,.023,.004)
 group('Периферия')
 box(B,1.874,.8,.189,.359,.022,.256,.01,.037)
 headset(K,1.871,.85,.247,.09,true)
 ball('244597',1.205,.826,.279,.152,.05,.077)
 for(let s of sides){
   ball('243f99',1.205+s*.059,.822,.307,.045,.054,.082,-s*.28)
   cyl(B,1.205+s*.029,.85,.292,.012,.014)
 }
 for(let i=0;i<5;i++)wire(K,.0025,...arc(24,t=>[1.33+.236*cos(t)+i*.046,.801+.004*i+.007*sin(2*t),.133+.078*sin(t+i*.3)]))
 for(let i=0;i<2;i++){
   let x=1.577+i*.073
   box(i?W:K,x,1.02,.054,.046,.054,.066,.005)
   wire(i?W:K,.002,[x,1.02,.086],[x,.885,.132],[x-.04,.8,.127],[x-.204,.798,.273],[x-.172,.796,.324])
 }
 wire(K,.004,[1.73,.25,.025],[1.78,.115,.063],[1.862,.093,.069],[2.013,.16,.045],[2.099,.654,.044],[2.12,.795,.04],[1.79,.797,.045])
 for(let s of sides){
   group('Тапочки',1.763+s*.112,0,.314,s*.54)
   ball(K,0,.022,0,.115,.039,.266)
   wire(F,.003,...arc(28,t=>[.052*cos(t),.032,.116*sin(t)]))
   ball(B,0,.044,-.061,.117,.072,.155)
 }
 furniture="chair"
 group('Кресло',.919,0,1.102,2.85)
 block(0,0,.568,.5)
 cyl(K,0,.264,0,.035,.329);cyl(M,0,.367,0,.021,.162)
 for(let i=0;i<5;i++){
   let t=i*T/5,x=.317*cos(t),z=.317*sin(t)
   wire(K,.024,[0,.137,0],[.64*x,.111,.64*z],[x,.074,z])
   ball(K,x,.041,z,.071,.082,.071);ball(M,x,.04,z,.077,.054,.05)
 }
 box('242225',0,.461,0,.498,.102,.473,.05)
 box(K,0,.391,-.128,.168,.059,.241,.021)
 wire(K,.029,[0,.378,-.168],[0,.49,-.287],[0,.76,-.317])
 for(let s of sides)wire(K,.017,...arc(32,t=>[s*.283,.553+.118*sin(t),.217*cos(t)-.05*sin(t)]))
 const back=(u,v)=>[.243*u*(1-.109*v*v),.817+v*.204,-.312-.038*v+.059*u*u]
 for(let s of sides){
   wire(K,.012,...arc(24,t=>back(s,t/PI-1)))
   wire(K,.012,...arc(24,t=>back(t/PI-1,s)))
 }
 for(let i=0;i<=65;i++){
   let a=i/32.5-1
   wire(B,.0013,...arc(6,t=>back(a,t/PI-1)))
   wire(B,.0013,...arc(8,t=>back(t/PI-1,a)))
 }
 furniture="bed"
 group('Тахта')
 block(2.664,1.119,.98,2.195)
 box(F,2.66,.0635,1.113,.848,.127,1.875,.016)
 box(N,2.658,.246,1.105,.919,.302,1.883,.055)
 // Снижение спинки к изножью
 grid(N,36,32,(u,v)=>{
   let h=.826-.413*v**1.58
   return [3.106+.064*cos(T*u),.354+(h-.354)*(.5+.5*Math.sign(sin(T*u))*abs(sin(T*u))**.3),.119+1.93*v]
 })
 for(let [z,h] of [[.135,.811],[2.09,.427]]){
   box(N,2.664,h/2+.026,z,.982,h-.052,.236,.11)
   for(let x of [2.567,2.756]){
     // Полоса повторяет оба скругления подлокотника и его плоскую середину.
     const band=[]
     for(const side of sides){
       for(let i=0;i<=12;i++){
         const angle=PI*i/24
         band.push([.162-.112*cos(angle),side*(.008+.112*sin(angle))])
       }
       for(let i=0;i<=12;i++){
         const angle=PI*i/24
         band.push([h-.11+.112*sin(angle),side*(.008+.112*cos(angle))])
       }
       if(side===-1)band.reverse()
     }
     band.push(band[0])
     grid('dfd9cf',1,band.length-1,(u,v)=>{
       const [height,depth]=band[Math.round(v*(band.length-1))]
       return [x+(u-.5)*.117,height,z+depth]
     })
   }
 }
 box('343e56',2.605,.415,1.111,.902,.116,1.778,.063)
 const across=64, along=102
 const blanket=grid('424b64',across,along,(u,v)=>{
   v=1-v
   // Отвесный край идёт снаружи матраса, затем плавно огибает верх.
   const angle=Math.min(1,Math.max(0,(u-.09)/.1))*PI/2
   const x=2.132+.086*(1-cos(angle))+.834*Math.max(0,u-.19)/.81
   const y=.295+.12*Math.min(1,u/.09)+.086*sin(angle)
   const folds=.008*sin(v*28+u*5)+.004*sin(76*v-12*u)+.005*cos(u*34+v*15)
   return [x+.006*sin(48*v)*(1-u),y+folds,.246+1.73*v]
 })
 // Расстояния по поверхности в метрах сохраняют шаг нитей на сгибе.
 blanket.blanket=true
 const stride=across+1
 function edgeLength(a,b){
   const p=blanket.p
   return hypot(p[3*a]-p[3*b],p[3*a+1]-p[3*b+1],p[3*a+2]-p[3*b+2])
 }
 for(let row=0;row<=along;row++){
   for(let col=across;col>=0;col--){
     const i=row*stride+col
     blanket.uv[2*i]=row?blanket.uv[2*(i-stride)]+edgeLength(i,i-stride):0
     blanket.uv[2*i+1]=col<across?blanket.uv[2*(i+1)+1]-edgeLength(i,i+1):0
   }
 }
 group('Розовая подушка',2.87,.646,.414,-.69)
 box('cd4872',0,0,0,.293,.311,.107,.051,0,-.24)
 for(let s of sides)for(let k of sides)ball('df6085',s*.122,k*.132,-k*.028,.069,.061,.061)
 grid('@pink',1,1,(u,v)=>{
   const y=(v-.5)*.162
   return [(u-.5)*.193,y*cos(.24)+.055*sin(.24),.055*cos(.24)-y*sin(.24)]
 })
 furniture="wardrobe"
 group('Шкаф',3.18,0,3.47,PI)
 block(2.622,.303,1.021,.579);block(1.862,.207,.492,.404)
 for(let x of [1.667,2.042,2.176,3.073])for(let z of [.061,x<2.1?.363:.517])cyl(M,x,.052,z,.026,.097)
 box('d5c7af',2.621,1.174,.282,1.018,2.158,.546)
 for(let s of sides){
   let x=2.621+s*.254
   box('e9dfc9',x,1.174,.567,.504,2.158,.023,.003)
   handle(2.621+s*.051,1.074,.588)
 }
 for(let x of [1.627,2.096])box(F,x,1.174,.211,.018,2.158,.405)
 box('b7ad9c',1.862,1.174,.02,.457,2.158,.02)
 for(let y of [.107,.56,.852,1.17,1.482,2.244])box(F,1.862,y,.211,.455,.018,.403)
 for(let [y,h] of [[.327,.461],[1.868,.764]]){
   box(L,1.862,y,.422,.482,h,.02,.003);handle(2.055,y+(y<1?.175:-.331),.442)
 }
 box('c8ab76',2.055,1.499,.45,.031,.048,.004)
 for(let y of [.932,1.089]){
   box(Y,1.862,y,.422,.482,.154,.02,.003);handle(1.862,y,.444,true)
 }
 box('232544',1.797,.594,.149,.298,.05,.21)
 box(W,1.714,.595,.149,.128,.052,.212)
 box('43849d',1.871,.587,.339,.15,.035,.091,.005,.166)
 box(B,2.021,.572,.224,.052,.004,.077)
 for(let i=0;i<13;i++){
   let x=1.771+i*.024
   box(['9e7636','762e35','394653','305254','233458'][i%5],x,1.287,.125,.023,.216,.166)
   for(let y of [1.204,1.357])box('ceac63',x,y,.209,.015,.003,.001)
 }
 box(F,1.913,1.407,.132,.332,.021,.19)
 ball('848079',1.702,1.265,.28,.132,.17,.128)
 ball(K,1.702,1.357,.28,.104,.096,.105)
 for(let s of sides){
   ball(W,1.702+s*.019,1.355,.31,.053,.064,.046)
   ball(K,1.702+s*.022,1.36,.332,.01)
   ball(K,1.702+s*.044,1.191,.323,.049,.027,.059)
   ball('737370',1.702+s*.057,1.276,.282,.035,.11,.061)
 }
 ball('baa06b',1.702,1.341,.34,.023,.014,.016)
 box('d1a462',1.931,1.192,.326,.298,.026,.159)
 for(let i=0;i<8;i++)for(let j=0;j<4;j++)box((i+j)%2?K:'f3dbb7',1.812+i*.034,1.206,.273+j*.034,.034,.002,.034)
 box(B,1.933,1.223,.329,.122,.032,.069,.007)
 furniture=null
 group('Выключатель и розетка',3.18,0,3.47,PI)
 box(W,1.343,.977,.012,.081,.082,.017,.005)
 for(let s of sides)box(F,1.343+s*.015,.977,.024,.028,.056,.008)
 socket(1.343,.232)
 furniture="wardrobe"
 group('На шкафу',3.18,0,3.47,PI)
 cyl(W,1.733,2.414,.219,.095,.322)
 wire(W,.003,[1.73,2.27,.297],[1.632,2.258,.37],[1.607,2.16,.41],[1.605,2.239,.34])
 box(K,1.966,2.364,.216,.178,.222,.261,.019)
 box(B,1.966,2.467,.216,.203,.063,.272,.017)
 box('ba552c',1.865,2.44,.218,.019,.048,.074)
 for(let [x,y,w,h,c] of [[2.294,2.253,.332,.109,'1e2969'],[2.293,2.362,.247,.117,D],[2.317,2.479,.299,.127,'b78c66'],[2.934,2.253,.324,.033,'283573'],[2.961,2.286,.287,.087,D],[2.914,2.373,.256,.067,W]]){
   box(c,x,y+h/2,.288,w,h,.347,.006);box(c,x,y+h-.014,.288,w+.012,.028,.36,.003)
   if(x<2.5)box(y>2.47?B:W,x+.044,y+.051,.463,.112,.041,.002)
 }
 wire(F,.013,[2.154,2.617,.267],[2.651,2.477,.199])
 cyl(K,2.66,2.269,.302,.117,.032)
 grid('@world',48,24,(u,v)=>[2.657+.153*sin(T*u)*sin(PI*v),2.437-.153*cos(PI*v),.299+.153*cos(T*u)*sin(PI*v)])

 furniture=null
 group('Окно',0,0,3.47,PI/2)
 // Сплошная отделка над и под проёмом закрывает швы секций стены.
 const plaster='ddd4c6'
 function wallFace(left,right,bottom,top){
   grid(plaster,1,1,(u,v)=>[left+(right-left)*u,bottom+(top-bottom)*v,.003])
 }
 wallFace(0,3.47,2.38,3.19)
 wallFace(0,3.47,0,.79)
 wallFace(0,.84,.79,2.38)
 wallFace(2.64,3.47,.79,2.38)
 box('f5f4ee',1.74,.0425,.007,1.8,.085,.014)
 for(let x of [1.32,2.22]){
   box('37373a',x,1.585,-.087,.828,1.494,.012)
   for(let j=0;j<10;j++)box('77767a',x,.89+j*.15,-.078,.828,.101,.008)
   box(W,x,2.337,-.058,.847,.035,.038,.014)
 }
 box(W,1.77,1.58,-.05,.076,1.53,.053)
 wire(W,.003,[2.649,2.333,-.041],[2.645,1.012,-.038],[2.618,1.015,-.038],[2.611,2.331,-.041])
 box(W,1.77,1.55,-.008,.022,.154,.034,.01)
 box('8a2734',1.77,1.394,.013,.027,.298,.004)
 box('34282d',1.77,1.245,.019,.053,.092,.008)
 label('medal',1.77,1.245,.024,.048,.077)
 cyl('536122',1.079,.875,.012,.054,.152,.078)
 cyl('343320',1.079,.945,.012,.069,.014)
 for(let j=0;j<6;j++){
   let t=j*T/6
   grid('2c4921',12,6,(u,v)=>[1.079+.132*u*cos(t)+.037*sin(PI*u)*sin(t)*(2*v-1),.946+(.129+.045*sin(j*4))*u-.087*u*u+.011*sin(v*PI),.012+.096*u*sin(t)-.037*sin(PI*u)*cos(t)*(2*v-1)])
 }
 box('dcdad4',1.77,.407,.071,1.23,.502,.09,.009)
 for(let j=0;j<33;j++)box(W,1.175+j*.0372,.408,.118,.023,.47,.009,.004)
 for(let j=0;j<5;j++)box(M,1.77,.659,.041+j*.015,1.206,.003,.008)
 for(let i=0;i<16;i++)box(W,1.174+i*.079,.662,.071,.009,.004,.079)
 wire(M,.019,[1.16,.606,.078],[1.073,.606,.078],[1.073,.606,0])
 wire(W,.027,[1.083,.606,.078],[.998,.606,.078])
 ball(W,.998,.606,.078,.01,.054,.054)
 wire(M,.013,[2.378,.2,.073],[2.404,.2,.073],[2.404,.2,0])
 group('У тахты',3.18,0,0,-PI/2);socket(2.506,.219)
 // Фон за пределами тура расположен дальше полностью открытого полотна.
 group('Фон за дверью')
 grid('514e4a',1,1,(u,v)=>[2.57+(u-.5)*8,12*v-7,4.55])
 group('Потолок')
 box('a9a09a',1.59,3.166,1.735,3.174,.012,3.468)
 for(let j=0;j<10;j++)box('ab7f5e',1.59,3.134,.135+j*.355,3.174,.049,.104)
 for(let [x,z] of [[1.59,1.735],[1.64,2.32]]){
   box('dbdcde',x,3.086,z,.102,.049,.1)
   for(let s of sides)wire('857f79',.011,[x,3.08,z],[x+s*.776,3.093,z+s*.362],[x+s*1.52,3.096,z+s*.586])
 }
 wire(M,.012,[1.59,3.076,.046],[1.59,3.065,1.735],[1.64,3.074,2.32],[1.64,3.088,3.45])
 cyl(W,1.59,3.02,1.735,.033,.108);ball('fff4cd',1.59,2.942,1.735,.091,.119,.091)
 cyl(W,2.765,3.009,2.852,.056,.17)
 return {parts:[...parts.values()],blocks}
}


function blueTexture(id){
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')
 canvas.width=512;canvas.height=256
 function rect(c,x,y,w,h){ctx.fillStyle=c;ctx.fillRect(x,y,w,h)}
 function type(c,t,x,y,size){ctx.fillStyle=c;ctx.font=size+'px Arial';ctx.textAlign='center';ctx.fillText(t,x,y)}
 rect('#faf8f3',0,0,512,256)
 if(id==='screen'){
   // Абстрактные обои в стиле macOS Big Sur.
   function band(colors,points){
     const gradient=ctx.createLinearGradient(0,0,512,256)
     colors.forEach((color,index)=>gradient.addColorStop(index/(colors.length-1),color))
     ctx.fillStyle=gradient
     ctx.beginPath()
     ctx.moveTo(...points[0])
     for(const curve of points.slice(1))ctx.bezierCurveTo(...curve)
     ctx.lineTo(512,256)
     ctx.lineTo(0,256)
     ctx.closePath()
     ctx.fill()
   }
   band(['#1765eb','#7062ef'],[[0,0],[180,0,320,0,512,0]])
   band(['#fa5555','#faaa63'],[[0,114],[148,48,244,10,512,61]])
   band(['#ee3459','#fc7a96'],[[0,180],[149,73,262,94,512,158]])
   band(['#3122ab','#5566f5'],[[0,153],[207,269,341,98,512,111]])
   band(['#15146d','#5530a4'],[[0,223],[171,113,347,303,512,173]])
 }else if(id==='mat'){
   rect('#252427',0,0,512,256)
   for(let i=0;i<6;i++)for(let j=0;j<31;j++){
     if(j%10===0)rect('#aba49e',6+84*i,5+8*j,78,6)
     else type('#afaead',['Ctrl + S     Сохранить','Ctrl + Z     Отменить','Ctrl + C     Копировать'][j%3],45+i*84,10+j*8,5)
   }
 }else if(id==='world'){
   rect('#5487ae',0,0,512,256)
   for(let p of [[[17,51],[121,26],[135,64],[91,89],[97,109],[41,76]],[[88,109],[150,128],[107,218]],[[210,84],[261,73],[294,120],[260,185],[237,136],[202,119]],[[197,65],[260,30],[409,19],[467,41],[389,111],[352,89],[327,123],[290,77],[234,68]],[[393,169],[436,144],[457,187],[405,199]]]){
     ctx.beginPath();for(let [x,y] of p)ctx.lineTo(x,y);ctx.fillStyle='#8c9955';ctx.fill()
   }
   for(let j=0;j<512;j+=21){rect('#34548577',j,0,1,256);rect('#34548577',0,j,512,1)}
 }else if(id==='album'){
   rect('#efdbe0',22,69,468,75);type('#44414c','11 класс',256,46,32);type('#41353b','Выпускной',256,114,75);type('#514448','АЛЬБОМ',256,145,35);type('#4a4741','2026',256,214,44)
 }else if(id==='pink'){
   rect('#d94c79',0,0,512,256);ctx.fillStyle='#fab547';ctx.beginPath();ctx.arc(256,126,122,0,7);ctx.fill()
   rect('#982240',52,69,408,119);type('white',"Lay’s",256,165,113)
 }else{
   if(id!=='fan')rect('#212125',0,0,512,256)
   type(id==='fan'?'black':'white',({fan:'Maxwell',clock:'15:34',monitor:'SAMSUNG',medal:'PRIDE'})[id],256,172,id==='clock'?172:102)
 }
 return canvas
}

// Сглаживание только внутри одной поверхности.
function normals({p,i}){
 const n=new Float32Array(p.length)
 for(let k=0;k<i.length;k+=3){
   const a=3*i[k],b=3*i[k+1],c=3*i[k+2]
   const x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2]
   const u=p[c]-p[a],v=p[c+1]-p[a+1],w=p[c+2]-p[a+2]
   for(let j of [a,b,c]){n[j]+=y*w-z*v;n[j+1]+=z*u-x*w;n[j+2]+=x*v-y*u}
 }
 for(let k=0;k<n.length;k+=3){
   const l=Math.hypot(n[k],n[k+1],n[k+2])||1
   n[k]/=l;n[k+1]/=l;n[k+2]/=l
 }
 return n
}
function uploadBlue(g,parts){
 return parts.map(part=>{
   const {name,p,i,uv,color}=part,vao=g.createVertexArray()
   g.bindVertexArray(vao)
   for(let [k,data] of [new Float32Array(p),normals(part),new Float32Array(uv)].entries()){
     g.bindBuffer(g.ARRAY_BUFFER,g.createBuffer())
     g.bufferData(g.ARRAY_BUFFER,data,g.STATIC_DRAW)
     g.enableVertexAttribArray(k);g.vertexAttribPointer(k,k===2?2:3,g.FLOAT,false,0,0)
   }
   g.bindBuffer(g.ELEMENT_ARRAY_BUFFER,g.createBuffer())
   g.bufferData(g.ELEMENT_ARRAY_BUFFER,new Uint32Array(i),g.STATIC_DRAW)
   let tex,tint=[1,1,1,1]
   if(color.startsWith('@')){
     tex=g.createTexture();g.bindTexture(g.TEXTURE_2D,tex)
     g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,blueTexture(color.slice(1)))
     g.generateMipmap(g.TEXTURE_2D)
   }else tint=[...color.match(/../g).map(s=>(parseInt(s,16)/255)**2.2),1]
   return {vao,a:{count:i.length,componentType:g.UNSIGNED_INT},tex,tint,glass:false,n:{name,furniture:part.furniture,extras:{blanket:part.blanket,ceiling:name==='Потолок'}}}
 })
}
