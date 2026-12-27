const fs=require('node:fs')
const {generateSQLiteDrizzleJson,generateSQLiteMigration}=require('drizzle-kit/api')
;(async()=>{
 const path='drizzle/meta/',journal=path+'_journal.json'
 const j=fs.existsSync(journal)?JSON.parse(fs.readFileSync(journal)):{version:'7',dialect:'sqlite',entries:[]}
 const idx=j.entries.length, num=i=>String(i).padStart(4,'0')
 const prev=idx?JSON.parse(fs.readFileSync(path+num(idx-1)+'_snapshot.json')):await generateSQLiteDrizzleJson({})
 if(!idx)prev.id='00000000-0000-0000-0000-000000000000'
 const snap=await generateSQLiteDrizzleJson(require('./schema.cjs'),prev.id)
 const sql=await generateSQLiteMigration(prev,snap)
 if(!sql.length)return
 const tag=num(idx)+'_aiverse'
 j.entries.push({idx,version:snap.version,when:Date.now(),tag,breakpoints:true})
 fs.writeFileSync('drizzle/'+tag+'.sql',sql.join('\n--> statement-breakpoint\n')+'\n',{flag:'wx'})
 fs.writeFileSync(path+num(idx)+'_snapshot.json',JSON.stringify(snap,null,2),{flag:'wx'})
 fs.writeFileSync(journal,JSON.stringify(j,null,2))
})()
