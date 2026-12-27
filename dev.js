import {database} from './local.js'
import {handle} from './service.js'
import fs from 'node:fs'
import http from 'node:http'
import {Readable} from 'node:stream'
const port=Number(process.env.PORT||process.argv[process.argv.indexOf('--port')+1])||4173
fs.mkdirSync('.local',{recursive:true})
const env={DB:database('.local/data.sqlite'),BUCKET:{
 async put(id,body){fs.writeFileSync('.local/'+id,Buffer.from(await new Response(body).arrayBuffer()))},
 async get(id){const body=fs.readFileSync('.local/'+id);return{body,size:body.length}},
 async delete(id){fs.rmSync('.local/'+id,{force:true})}
}}
http.createServer(async(req,res)=>{
 try{
 const origin='http://'+req.headers.host,url=new URL(req.url,origin),p=url.pathname
 if(p.startsWith('/api/')){
  const headers=new Headers(req.headers)
  headers.delete('oai-authenticated-user-id')
  if(process.env.LOCAL_CREATOR)headers.set('oai-authenticated-user-id',process.env.LOCAL_CREATOR)
  const reply=await handle(new Request(url,{headers,method:req.method,...(req.method==='POST'?{body:Readable.toWeb(req),duplex:'half'}:{})}),env)
  res.writeHead(reply.status,Object.fromEntries(reply.headers));res.end(Buffer.from(await reply.arrayBuffer()));return
 }
 if(p==='/signin-with-chatgpt'){res.end('Sign-in is available on the hosted site. Use LOCAL_CREATOR for a local test account.');return}
 const path=p==='/'||p==='/battles'?'index.html':p.slice(1)
 if(!/^[a-z0-9_-]+\.[a-z0-9]+$/i.test(path)||!fs.existsSync('public/'+path)){res.writeHead(404);res.end();return}
 res.setHeader('Content-Type',({html:'text/html',js:'application/javascript',css:'text/css',mp4:'video/mp4',webp:'image/webp'})[path.split('.').pop()]||'text/plain')
 fs.createReadStream('public/'+path).pipe(res)
 }catch{res.writeHead(500);res.end()}
}).listen(port,'0.0.0.0',()=>console.log('Local preview at http://localhost:'+port))
