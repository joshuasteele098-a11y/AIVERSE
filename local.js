import {DatabaseSync} from 'node:sqlite'
import fs from 'node:fs'
export function database(path=':memory:'){
 const db=new DatabaseSync(path)
 db.exec('CREATE TABLE IF NOT EXISTS migrations(name TEXT PRIMARY KEY)')
 for(const name of fs.readdirSync('drizzle').filter(x=>x.endsWith('.sql')).sort()){
  if(!db.prepare('select 1 from migrations where name=?').get(name)){
   db.exec(fs.readFileSync('drizzle/'+name,'utf8'))
   db.prepare('insert into migrations values (?)').run(name)
  }
 }
 return {
  prepare(sql){const st=db.prepare(sql);return{bind(...args){return {run:()=>({meta:st.run(...args)}),first:()=>st.get(...args),all:()=>({results:st.all(...args)})}}}},
  batch(steps){db.exec('BEGIN');try{const r=steps.map(s=>s.run());db.exec('COMMIT');return r}catch(e){db.exec('ROLLBACK');throw e}}
 }
}
