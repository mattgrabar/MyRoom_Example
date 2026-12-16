const StorageAPI = (() => {
  const {url,key}=window.roomConfig
  const ready=Boolean(url&&key)
  async function request(path,data,token){
    if(!ready)throw Error('Подключите Supabase')
    const headers={'Content-Type':'application/json',apikey:key}
    if(token)headers.Authorization='Bearer '+token
    const response=await fetch(url+path,{method:'POST',headers,body:JSON.stringify(data),
      signal:AbortSignal.timeout(token?10000:5000),cache:'no-store'})
    if(!response.ok){
      const error=await response.json().catch(()=>({}))
      if(error.message==='conflict')throw Error('Версия изменилась в другой вкладке. Войдите заново.')
      if(response.status===401||response.status===403)throw Error('Нет доступа или истекла сессия. Войдите заново.')
      throw Error('Ошибка сервера ('+response.status+'). Повторите попытку.')
    }
    return response.status===204?null:response.json()
  }
  async function published(){
    if(ready)try{
      const data=await request('/rest/v1/rpc/room_public',{})
      if(!Room.error(data))return data
    }catch{ /* При недоступности базы используем исходную сцену. */ }
    return Room.initial
  }
  function login(email){
    const redirect=location.origin+location.pathname
    return request('/auth/v1/otp?redirect_to='+encodeURIComponent(redirect),{email,create_user:false})
  }
  function edit(token,action='read',revision=null,layout=null){
    return request('/rest/v1/rpc/room_edit',{action,revision,layout},token)
  }
  function versions(token,before=null){
    return request('/rest/v1/rpc/room_versions',{before_id:before},token)
  }
  return {ready,published,login,edit,versions,logout:token=>request('/auth/v1/logout?scope=local',{},token)}
})()
