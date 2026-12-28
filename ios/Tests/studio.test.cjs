'use strict';
// Exercise application logic without an iOS runtime. No WebKit or Swift validation.
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
async function studio(initial=''){
 const elements=new Map(),listeners={},calls=[];
 let saved=initial;
 const node=()=>({style:{},open:false,textContent:'',innerHTML:'',value:'',parentElement:{},
    focus(){},addEventListener(){},showModal(){this.open=true},close(){this.open=false},
    classList:{toggle(){},remove(){}},setAttribute(){}});
 const lookup=k=>{
   if(k==='video')return null;
   if(!elements.has(k))elements.set(k,node());
   return elements.get(k)
 };
 const env=vm.createContext({
  window:{scrollTo(){},webkit:{messageHandlers:{studio:{postMessage:async msg=>{
   calls.push(msg);
   if(msg.type==='load')return saved;
   if(msg.type==='save')saved=msg.value;
   return 'OK'
  }}}}},
  document:{querySelector:lookup,querySelectorAll:()=>[],addEventListener:(name,fn)=>listeners[name]=fn},
  crypto:require('node:crypto').webcrypto,TextEncoder,btoa,
  cancelAnimationFrame(){},scrollTo(){},clearTimeout(){},setTimeout(){},clearInterval(){}
 });
 for(const file of ['../../public/assist.js','../AIverse/Studio/project.js','../AIverse/Studio/app.js']){
  vm.runInContext(fs.readFileSync(path.join(__dirname,file),'utf8'),env,{filename:file})
 }
 const run=s=>vm.runInContext(s,env);
 await new Promise(resolve=>setImmediate(resolve));
 assert(run('booted'));
 const drain=async()=>{await run('saving')};
 const action=async dataset=>{await env.handle({...node(),dataset});await drain()};
 return {action,run,lookup,calls,drain,value:()=>saved,data:()=>JSON.parse(saved),edit:async(id,value)=>{listeners.input({target:{id,value}});await drain()}};
}
test('Home, local pick, bookmark and battle remix survive relaunch',async()=>{
 const s=await studio();
 assert.match(s.lookup('main').innerHTML,/Sunfall/);
 await s.action({mark:'eden'});await s.action({open:'tide'});await s.action({pick:'1'});await s.action({act:'remixBattle'});
 assert.equal(s.data().projects[0].data.frames[0].art,'tide');
 const t=await studio(s.value());
 assert.equal(t.run('db.votes.tide'),1);assert.equal(t.run('db.marks[0]'),'eden');
 await t.action({go:'library'});assert.match(t.lookup('main').innerHTML,/Tidebreak/);
});
test('Frame edits, share, reimport, delete and confirm erase',async()=>{
 const s=await studio();
 await s.action({new:'Storyboard'});await s.edit('title','Market');await s.edit('caption','<city>');
 await s.action({act:'add'});await s.action({shift:'1'});await s.action({act:'orientation'});
 assert.equal(s.data().projects[0].data.frames[2].text,'<city>');
 assert.equal(s.data().projects[0].data.portrait,false);
 assert(!s.lookup('main').innerHTML.includes('<city>'));
 await s.action({out:'movie'});assert.equal(s.calls.at(-1).type,'movie');
 await s.action({out:'json'});const file=JSON.parse(s.calls.at(-1).value);
 assert.equal(file.kind,'json');const text=Buffer.from(file.base64,'base64').toString('utf8');
 assert(!JSON.parse(text).id);
 await s.action({go:'library'});s.run('importText('+JSON.stringify(text)+')');await s.drain();
 assert.equal(s.data().projects.length,2);assert.equal(s.data().projects[0].title,'Market 2');
 await s.action({act:'delete'});assert.equal(s.data().projects.length,2);
 await s.action({act:'deleteYes'});assert.equal(s.data().projects.length,1);
 await s.action({go:'settings'});await s.action({act:'eraseYes'});assert.equal(s.data().projects.length,0);
});
test('Imported damage and unreadable local saves never overwrite drafts',async()=>{
 const s=await studio();await s.action({new:'Brief'});const first=s.value();
 s.run('importText("broken")');await s.drain();assert.equal(s.value(),first);
 const broken=await studio('corrupt');assert(broken.run('panic'));
 await broken.action({new:'Music'});assert.equal(broken.value(),'corrupt');
});
test('Local mood suggestions, step editing, WAV payload and production brief',async()=>{
 const s=await studio();await s.action({new:'Music'});await s.action({bank:'1'});await s.action({pad:'4,11'});
 s.lookup('#moodText').value='fast chase';await s.action({act:'suggest'});await s.action({act:'apply'});
 const song=s.data().projects[0];assert.equal(song.data.tempo,151);assert.equal(song.data.notes[4][11],1);
 await s.action({out:'wav'});assert.equal(JSON.parse(s.calls.at(-1).value).kind,'wav');
 await s.action({go:'create'});await s.action({new:'Brief'});await s.edit('idea','A quiet garden');await s.action({act:'brief'});
 assert.match(s.data().projects[0].data.output,/Dream direction/);
});
