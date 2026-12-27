const types=['Battles','Games','Movies','Art','Music','Storyboard','Animation','Apps']
const validSupport=s=>!s||/^https:\/\/(?:www\.)?(?:ko-fi\.com|buymeacoffee\.com|patreon\.com)\/[\w.-]{1,70}$/.test(s)
const clean=(s,n=100)=>typeof s==='string'?s.trim().slice(0,n):''
const answer=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}})
const bad=(message,status=400)=>answer({error:message},status)
const idPattern=/^[a-z0-9-]{1,50}$/
const providers={
  OpenAI:['OPENAI_API_KEY','OPENAI_MODEL','https://api.openai.com/v1/chat/completions'],
  Gemini:['GEMINI_API_KEY','GEMINI_MODEL','https://generativelanguage.googleapis.com/v1beta/openai/chat/completions']
}
function project(type,d){
  if(!d)return {}
  if(type==='Games')return {seconds:[10,20,30,45].includes(d.seconds)?d.seconds:20,size:[38,54,72].includes(d.size)?d.size:54,skin:['gold','mint','rose'].includes(d.skin)?d.skin:'gold'}
  if(type==='Music')return {notes:Array.from({length:8},(_,r)=>Array.from({length:16},(_,i)=>+!!d.notes?.[r]?.[i])),tempo:Math.min(Math.max(Number(d.tempo)||110,60),200)}
  if(type==='Animation'||type==='Storyboard')return {frames:Array.isArray(d.frames)?d.frames.slice(0,48).map(x=>({text:clean(x.text,180),x:Math.max(0,Math.min(100,Number(x.x)||0)),y:Math.max(0,Math.min(100,Number(x.y)||0)),art:['a','b','c','d','sky','tide'].includes(x.art)?x.art:'b',seconds:Math.max(.2,Math.min(12,Number(x.seconds)||2))})):[]}
  if(type==='Battles')return {a:clean(d.a,25)||'Fire',b:clean(d.b,25)||'Void'}
  return {}
}
async function api(req,env){
  const url=new URL(req.url), route=url.pathname.slice(5), uid=req.headers.get('oai-authenticated-user-id')||''
  const query=(sql,...args)=>env.DB.prepare(sql).bind(...args)
  const one=(...a)=>query(...a).first(), list=async(...a)=>(await query(...a).all()).results
  if(req.method==='GET'&&route.startsWith('media/')){
    let key=route.slice(6)
    if(!idPattern.test(key))return bad('Invalid file')
    const file=await one('SELECT media FROM posts WHERE id=?',key)
    if(!file?.media)return bad('Media unavailable',404)
    const item=await env.BUCKET.get(key,{range:req.headers})
    if(!item)return bad('Media unavailable',404)
    const range=item.range,headers={'Accept-Ranges':'bytes','Content-Type':file.media,'X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'",'Cache-Control':'private,max-age=60'}
    if(range&&Number.isInteger(range.offset)&&Number.isInteger(range.length)){
      headers['Content-Range']='bytes '+range.offset+'-'+(range.offset+range.length-1)+'/'+item.size
      headers['Content-Length']=String(range.length)
      return new Response(item.body,{status:206,headers})
    }
    headers['Content-Length']=String(item.size)
    return new Response(item.body,{headers})
  }
  const me=uid?await one('SELECT handle,bio,support,tier,trial,color,tokens FROM creators WHERE uid=?',uid):null
  const available=Object.entries(providers).filter(([,p])=>env[p[0]]&&env[p[1]]&&env.ENABLE_ASSIST==='yes').map(([k])=>k)
  if(req.method==='GET'&&route==='feed'){
    const id=clean(url.searchParams.get('id'),50)
    const posts=await list(`SELECT p.id,p.title,p.description,p.stamp,p.category,p.data,p.media,c.handle as user,c.support,c.bio,(p.uid=?) as mine
      FROM posts p JOIN creators c ON p.uid=c.uid ORDER BY p.id=? DESC,p.stamp DESC LIMIT 60`,uid,id)
    const counts=await list("SELECT target,kind,value,count(*) AS n FROM reactions WHERE kind IN ('vote','like','follow') GROUP BY target,kind,value LIMIT 1000")
    const my=me?await list('SELECT target,kind,value FROM reactions WHERE uid=?',uid):[]
    const income=me?await one('SELECT coalesce(sum(amount),0) AS amount FROM gifts WHERE receiver=?',uid):null
    return answer({signed:!!uid,me,posts:posts.map(p=>({...p,data:JSON.parse(p.data)})),counts,my,earned:income?.amount||0,available})
  }
  if(req.method!=='POST')return bad('Unknown route',404)
  if(!uid)return bad('Sign in first.',401)
  if(req.headers.get('origin')!==url.origin||req.headers.get('x-verse')!=='1')return bad('Invalid origin.',403)
  const upload=route==='upload'
  if(Number(req.headers.get('content-length'))>(upload?26*1024*1024:65536))return bad('File too large.',413)
  const form=upload?await req.formData():null
  const data=upload?JSON.parse(form.get('meta')):await req.json()
  if(!data||typeof data!=='object')return bad('Missing fields.')
  const {id}=data,now=Date.now()
  if(route==='profile'){
    const handle=clean(data.handle,23).toLowerCase(),support=clean(data.support,160)
    if(!/^[a-z][a-z0-9_]{2,21}$/.test(handle)||['aiverse','system','admin','studio'].includes(handle))return bad('Use 3–22 letters, numbers or underscores. Start with a letter.')
    if(!validSupport(support))return bad('Use a direct HTTPS creator page on Ko-fi, Patreon or Buy Me a Coffee.')
    if(me&&me.handle!==handle)return bad('Your public username is permanent.')
    const saved=await query('INSERT INTO creators(uid,handle,bio,support) VALUES(?,?,?,?) ON CONFLICT(uid) DO UPDATE SET bio=excluded.bio,support=excluded.support ON CONFLICT(handle) DO NOTHING',uid,handle,clean(data.bio,240),support).run()
    return saved.meta.changes?answer({ok:true}):bad('That username is taken.',409)
  }
  if(!me)return bad('Choose a username in Profile first.',403)
  if(route==='trial'){
    if(!['Plus','Pro'].includes(data.plan)||me.trial)return bad('One trial per account.')
    await query('UPDATE creators SET tier=?,trial=? WHERE uid=? AND trial IS NULL',data.plan,now+14*86400000,uid).run()
    return answer({ok:true})
  }
  if(route==='assist'){
    if(!available.includes(data.provider))return bad('This model is offline.',503)
    const [key,model,endpoint]=providers[data.provider]
    const result=await fetch(endpoint,{method:'POST',headers:{Authorization:'Bearer '+env[key],'Content-Type':'application/json'},body:JSON.stringify({model:env[model],messages:[{role:'system',content:'Help a creative director. Offer three concrete, original production suggestions. Keep it brief.'},{role:'user',content:clean(data.prompt,1000)}],max_tokens:300})})
    if(!result.ok)return bad('Model unavailable. Try the offline tools.',502)
    return answer({text:(await result.json()).choices?.[0]?.message?.content||''})
  }
  if(route==='publish'||upload){
    const title=clean(data.title,75),category=data.category,description=clean(data.description,600)
    if(!title||!types.includes(category)||data.rights!==true)return bad('Check the title, category and rights.')
    const file=form?.get('file'),key=crypto.randomUUID()
    if(file&&(!['image/png','image/webp','image/jpeg','video/mp4','video/webm','audio/mpeg','audio/mp4','audio/wav'].includes(file.type)||file.size>25*1024*1024||!file.size))return bad('Use a supported file up to 25 MB.')
    const payload=project(category,data.data)
    if(payload.frames?.length>(me.trial>now?(me.tier==='Pro'?48:24):12))return bad('Too many frames for your plan.');
    if(!file&&!description&&!payload.seconds&&!payload.notes&&!payload.frames?.length)return bad('Add a description or a file.')
    if((await one('SELECT count(*) AS n FROM posts WHERE uid=? AND stamp>?',uid,now-86400000)).n>=20)return bad('Daily sharing limit reached.',429)
    if(file)await env.BUCKET.put(key,file.stream(),{httpMetadata:{contentType:file.type}})
    try{await query('INSERT INTO posts VALUES(?,?,?,?,?,?,?,?)',key,uid,title,category,description,JSON.stringify(payload),file?.type||'',now).run()}
    catch(err){if(file)await env.BUCKET.delete(key);throw err}
    return answer({id:key})
  }
  if(route==='react'){
    const kind=data.kind,target=clean(data.target,50),value=clean(data.value,10)
    if(!/^[a-z0-9_-]{1,50}$/.test(target)||!['vote','follow','like','report'].includes(kind))return bad('Invalid action.')
    if(!value)await query('DELETE FROM reactions WHERE uid=? AND target=? AND kind=?',uid,target,kind).run()
    else if(kind==='vote'?['a','b'].includes(value):value==='1')await query('INSERT INTO reactions VALUES(?,?,?,?) ON CONFLICT(uid,target,kind) DO UPDATE SET value=excluded.value',uid,target,kind,value).run()
    else return bad('Invalid reaction.')
    return answer({ok:true})
  }
  if(route==='skin'){
    if(me.color)return bad('Already unlocked.')
    const r=await query("UPDATE creators SET color='prism',tokens=tokens-5 WHERE uid=? AND tokens>=5 AND color IS NULL",uid).run()
    return r.meta.changes?answer({ok:true}):bad('You need five credits.')
  }
  if(!idPattern.test(id||''))return bad('No such creation.',404)
  if(route==='tip'){
    const post=await one('SELECT uid FROM posts WHERE id=?',id)
    if(!post||post.uid===uid)return bad('Choose another creator.')
    const key=crypto.randomUUID()
    const changes=await env.DB.batch([
      query('INSERT INTO gifts SELECT ?,uid,?,?,5,? FROM creators WHERE uid=? AND tokens>=5',key,post.uid,id,now,uid),
      query('UPDATE creators SET tokens=tokens-5 WHERE uid=? AND EXISTS(SELECT 1 FROM gifts WHERE id=?)',uid,key),
      query('UPDATE creators SET tokens=tokens+5 WHERE uid=? AND EXISTS(SELECT 1 FROM gifts WHERE id=?)',post.uid,key)])
    return changes[0].meta.changes?answer({ok:true}):bad('You need five credits.')
  }
  if(route==='remove'){
    const r=await query('DELETE FROM posts WHERE uid=? AND id=?',uid,id).run()
    if(!r.meta.changes)return bad('Only your posts can be removed.',403)
    await query('DELETE FROM reactions WHERE target=?',id).run()
    await env.BUCKET.delete(id)
    return answer({ok:true})
  }
  return bad('Unknown action.',404)
}
export async function handle(req,env){
  try{return await api(req,env)}catch(e){return bad('Unable to process this request. Check the fields and try again.',503)}
}
