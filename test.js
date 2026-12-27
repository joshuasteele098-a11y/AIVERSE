import test from 'node:test'
import assert from 'node:assert/strict'
import {database} from './local.js'
import {handle} from './service.js'
const env={DB:database(),BUCKET:{files:new Map(),async put(k,v){let b=await new Response(v).arrayBuffer();this.files.set(k,{body:b,size:b.byteLength})},get(k){return this.files.get(k)},delete(k){this.files.delete(k)}}}
function call(uid,path,data,origin='https://aiverse.test'){
 const form=data instanceof FormData
 return handle(new Request('https://aiverse.test/api/'+path,{method:data?'POST':'GET',headers:{'oai-authenticated-user-id':uid,'X-Verse':'1',origin},body:form?data:JSON.stringify(data)}),env)
}
const get=async(uid,path='feed',data)=>{const r=await call(uid,path,data),json=await r.json();assert.equal(r.status,200,JSON.stringify(json).slice(0,130));return json}
const status=async(...args)=>(await call(...args)).status
let post
test('visitors can read but cannot publish or forge an origin',async()=>{
 assert.deepEqual((await get('')).posts,[])
 assert.equal(await status('','publish',{}),401)
 assert.equal(await status('abc','profile',{handle:'name'},'https://elsewhere.test'),403)
})
test('unique names and allowed support destinations',async()=>{
 assert.equal(await status('owner','profile',{handle:'one',support:'javascript:bad'}),400)
 await get('owner','profile',{handle:'one',support:'https://ko-fi.com/one'})
 assert.equal(await status('other','profile',{handle:'ONE'}),409)
 await get('other','profile',{handle:'two'})
 assert.equal((await get('owner')).me.tokens,100)
})
test('game settings are bounded, rights required, user identifiers private',async()=>{
 let payload={title:'Relay',category:'Games',data:{seconds:9,size:38,skin:'gold',code:'<script>'}}
 assert.equal(await status('owner','publish',payload),400)
 post=(await get('owner','publish',{...payload,rights:true})).id
 const view=(await get('')).posts[0]
 assert.equal(view.id,post);assert.deepEqual(view.data,{seconds:20,size:38,skin:'gold'})
 assert.equal(view.user,'one');assert.equal(view.uid,undefined)
})
test('one vote per user, changes replace old votes',async()=>{
 for(const value of ['a','b'])await get('other','react',{target:'sky',kind:'vote',value})
 assert.deepEqual((await get('')).counts,[{target:'sky',kind:'vote',value:'b',n:1}])
})
test('credits conserved, no overdrafts or self-tipping',async()=>{
 assert.equal(await status('owner','tip',{id:post}),400)
 await get('other','skin',{})
 for(let i=0;i<19;i++)await get('other','tip',{id:post})
 assert.equal(await status('other','tip',{id:post}),400)
 assert.equal((await get('other')).me.tokens,0)
 const recipient=await get('owner');assert.equal(recipient.earned,95);assert.equal(recipient.me.tokens,195)
})
test('one time-limited trial without billing',async()=>{
 await get('owner','trial',{plan:'Plus'})
 const {me}=await get('owner');assert.ok(Math.abs(me.trial-Date.now()-14*86400000)<10000)
 assert.equal(await status('owner','trial',{plan:'Pro'}),400)
})
test('no cloud use unless configured',async()=>{
 assert.deepEqual((await get('owner')).available,[])
 assert.equal(await status('owner','assist',{provider:'Gemini'}),503)
})
test('media stream and deletion ownership',async()=>{
 const f=new FormData();f.set('meta',JSON.stringify({title:'Clash',category:'Battles',rights:true,data:{a:'North',b:'South'}}))
 f.set('file',new Blob(['fixture'],{type:'video/mp4'}),'sample.mp4')
 const {id}=await get('owner','upload',f)
 assert.equal(await (await call('','media/'+id)).text(),'fixture')
 assert.equal(await status('other','remove',{id}),403)
 await get('owner','remove',{id});assert.equal(await status('','media/'+id),404)
})

import fs from 'node:fs'
import vm from 'node:vm'
test('offline suggestions choose relevant settings or abstain',()=>{
 const context=vm.createContext({})
 vm.runInContext(fs.readFileSync('public/assist.js','utf8'),context)
 for(const model of ['Mood finder','Style match']){
  assert.equal(context.classify('calm garden',model)[0],'Dream')
  assert.equal(context.classify('fast chase',model)[0],'Action')
  assert.equal(context.classify('unknown',model),null)
 }
})
test('frame limits are enforced on the server',async()=>{
 const p={category:'Animation',data:{frames:Array.from({length:16},()=>({art:'b'}))},rights:true,title:'Night shift'}
 assert.equal(await status('other','publish',p),400)
 assert.equal(await status('owner','publish',p),200)
})
