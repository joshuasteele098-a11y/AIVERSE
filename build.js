import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
for (const f of ['service.js','public/app.js','public/models.js','public/studio.js','public/assist.js','dev.js'])execFileSync(process.execPath,['--check',f])
fs.rmSync('dist',{recursive:true,force:true})
fs.mkdirSync('dist/server',{recursive:true})
fs.cpSync('public','dist/client',{recursive:true})
const code=fs.readFileSync('service.js','utf8')
const page=fs.readFileSync('public/index.html','utf8')
fs.writeFileSync('dist/server/index.js',code+'\nconst index='+JSON.stringify(page)+`;\nexport default {async fetch(req,env){
 const path=new URL(req.url).pathname
 if(path.startsWith('/api/'))return handle(req,env)
 if(path==='/'||path==='/battles')return new Response(index,{headers:{'Content-Type':'text/html;charset=utf-8'}})
 return env.ASSETS?env.ASSETS.fetch(req):new Response('Not found',{status:404})
}}`)
