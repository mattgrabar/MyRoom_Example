// Метры от внутреннего угла у окна и шкафа. Угол в градусах вокруг Y.
const Room = (() => {
  const names = {bed:'Тахта', desk:'Стол', chair:'Кресло', wardrobe:'Шкаф'}
  const ids = Object.keys(names)
  const initial = {
    bed:{x:2.357,z:2.648,angle:0}, desk:{x:3.137,z:1.08,angle:0},
    chair:{x:2.368,z:.919,angle:0}, wardrobe:{x:.306,z:.81,angle:0}
  }
  // Ориентированные прямоугольники. Край пледа проходит под столешницей.
  const shapes = {
    bed:[[2.357,2.648,1.098,.522]],
    desk:[[3.137,1.08,.326,1.06]],
    chair:[[2.362,.919,.358,.352]],
    wardrobe:[[.31,.558,.303,.511],[.231,1.318,.227,.246]]
  }
  const fixtures = [
    {x:.345,z:2.57,w:.345,d:.45,a:0,label:'дверной проём'},
    {x:1.74,z:.062,w:.91,d:.062,a:0,label:'радиатор и подоконник'}
  ]
  function pose(layout,id){
    const target=layout[id], base=initial[id], a=target.angle*Math.PI/180
    const c=Math.cos(a),s=Math.sin(a)
    function point(x,z){
      const dx=x-base.x,dz=z-base.z
      return {x:target.x+c*dx+s*dz,z:target.z-s*dx+c*dz}
    }
    const offset=point(-10.76,12.5)
    return {a,point,translation:[offset.x+10.76,0,offset.z-12.5],
      rotation:[0,Math.sin(a/2),0,Math.cos(a/2)]}
  }
  function boxes(layout){
    return ids.flatMap(id=>{
      const transform=pose(layout,id)
      return shapes[id].map(([x,z,w,d])=>({id,...transform.point(x,z),w,d,a:transform.a}))
    })
  }
  function extent(b,axis){
    return Math.abs(Math.cos(b.a-axis))*b.w+Math.abs(Math.sin(b.a-axis))*b.d
  }
  function overlaps(b,c){
    return [b.a,c.a,b.a+Math.PI/2,c.a+Math.PI/2].every(axis=>{
      const gap=Math.abs((b.x-c.x)*Math.cos(axis)-(b.z-c.z)*Math.sin(axis))
      return gap<extent(b,axis)+extent(c,axis)-1e-7
    })
  }
  function contains(b,x,z){
    const dx=x-b.x,dz=z-b.z,c=Math.cos(b.a),s=Math.sin(b.a)
    return Math.abs(c*dx-s*dz)<=b.w && Math.abs(s*dx+c*dz)<=b.d
  }
  function error(layout){
    if(!layout||ids.some(id=>{
      const p=layout[id]
      return !p||![p.x,p.z,p.angle].every(Number.isFinite)||Math.abs(p.angle)>360
    }))return 'Проверьте координаты и угол'
    const all=boxes(layout)
    for(const b of all){
      const w=extent(b,0),d=extent(b,Math.PI/2)
      if(b.x-w< -1e-7||b.z-d< -1e-7||b.x+w>3.4700001||b.z+d>3.1800001)return names[b.id]+' выходит за стену'
      const obstacle=fixtures.find(f=>overlaps(b,f))
      if(obstacle)return names[b.id]+' перекрывает '+obstacle.label
      const others=all.filter(f=>b.id!==f.id&&overlaps(b,f))
      // У исходной расстановки край ткани заходит под стол на 14 мм.
      for(const other of others){
        const fabric=[b.id,other.id].includes('desk')&&[b.id,other.id].includes('bed')
        const desk=layout.desk,bed=layout.bed
        if(fabric&&bed.angle===0&&desk.angle===0&&bed.z-desk.z>=1.568-1e-7)continue
        return names[b.id]+' и '+names[other.id]+' пересекаются'
      }
    }
    return ''
  }
  return {names,ids,initial,pose,boxes,contains,error}
})()
