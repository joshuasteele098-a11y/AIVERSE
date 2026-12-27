'use strict'
let tool='',job=null,frame=0,loop,ctx,publishing=null
const studios={Animation:'Animate a light across keyframes.',Storyboard:'Plan a sequence of shots with captions.',Music:'Write a 16-step loop on eight pitches.',Games:'Design a timed star chase.',Brief:'Plan an image, app, video or voiceover.'}
const stop=()=>{clearInterval(loop);clearTimeout(loop);if(ctx){ctx.close().catch(()=>{});ctx=null}document.querySelectorAll('.step').forEach(n=>n.classList.remove('step'))}
const frameLimit=()=>trial()?(feed.me.tier==='Pro'?48:24):12
function blank(which){
 return {title:'',category:which,data:which==='Games'?{seconds:20,size:54,skin:'gold'}:which==='Music'?{notes:Array.from({length:8},()=>Array(16).fill(0)),tempo:108}:which==='Brief'?{mode:'Video',model:'Auto',text:''}:{frames:[{x:20,y:46,seconds:2,art:'b',text:''},{x:76,y:20,seconds:2,art:'b',text:''}]}}
}
function loadTool(which,project){
 stop();tool=which;frame=0;job=project||get('current-'+which,blank(which));navigate('Studio')
}
function persist(){if(job)set('current-'+tool,job)}
function select(id,opts,v){return `<select id="${id}">${opts.map(o=>`<option ${o==v?'selected':''}>${esc(o)}</option>`).join('')}</select>`}
function strip(d){return d.notes.map((r,y)=>`<div class="track">${r.map((v,x)=>`<button data-note="${y},${x}" aria-label="Pitch ${8-y}, beat ${x+1}" aria-pressed="${!!v}" class="${v?'on':''}"></button>`).join('')}</div>`).join('')}
function screen(f){return `<div id="screen" class="frame ${f.art}">${tool==='Animation'?`<i class="orb" style="left:${f.x}%;top:${f.y}%"></i>`:''}<b>${esc(f.text)}</b></div>`}
function workspace(){
 const d=job.data,f=d.frames?.[frame]
 if(f)return `${screen(f)}<div class="tabs">${d.frames.map((_,i)=>`<button data-frame="${i}" class="pill ${i===frame?'sel':''}">${i+1}</button>`).join('')}<button class="pill" data-add>+ Frame</button></div>
 ${tool==='Animation'?'<p>Tap the picture to place the light in this frame.</p>':''}
 <label for="caption">Shot caption</label><input id="caption" maxlength="180" value="${esc(f.text)}">
 <div class="columns"><label>Setting${select('art',['Garden','Station','Saturn','Eclipse','Sunfall','Tidebreak'],({a:'Eclipse',b:'Garden',c:'Station',d:'Saturn',sky:'Sunfall',tide:'Tidebreak'})[f.art])}</label><label>Seconds<input id="duration" type="number" min=".2" max="12" step=".1" value="${f.seconds}"></label></div>
 <div class="row"><button class="primary" data-screen>Play sequence</button><button class="action" data-shift="-1">Earlier</button><button class="action" data-shift="1">Later</button><button class="action" data-drop>Remove</button></div>`
 if(tool==='Games')return `<div class="frame d" id="viewer"></div><p id="score">Tap the star to score. Set your own challenge below.</p><div class="columns"><label>Time (s)${select('seconds',[10,20,30,45],d.seconds)}</label><label>Size (px)${select('size',[38,54,72],d.size)}</label><label>Color${select('skin',['gold','mint','rose'],d.skin)}</label></div><button class="primary" data-play>Test game</button>`
 if(tool==='Music')return `<p>Tap squares to add notes. Higher rows play higher notes.</p><div id="steps">${strip(d)}</div><label>Tempo · <span id="bpm">${d.tempo}</span> BPM<input id="tempo" type="range" min="60" max="200" value="${d.tempo}"></label><div class="row"><button class="primary" data-hear>Play loop</button><button class="secondary" data-stop>Stop</button><button class="action" data-clear>Clear notes</button><button class="action" data-wav>Save WAV</button></div>`
 return `<label>Format${select('mode',['Video','Image','Voice','App','Music','Game'],d.mode)}</label><label>Preferred tool${select('model',['Auto',...models.map(m=>m[0])],d.model)}</label><label>Idea<textarea id="briefText" maxlength="1600">${esc(d.text)}</textarea></label><button class="primary" data-brief>Build brief</button><pre id="output">${esc(d.output)}</pre><button class="action" data-copybrief>Copy brief</button>`
}
function studio(){
 if(!tool)return `<div class="bar"><h1>Creator studio</h1><button data-post="Movies" class="primary">Upload a creation</button></div><div class="cards">${Object.entries(studios).map(([k,desc])=>`<button class="box tile" data-tool="${k}">${icon(({Animation:'Play',Music:'Models',Storyboard:'Movies',Games:'Games'})[k]||'Studio',26)}<h3>${k}</h3><span class="muted">${desc}</span></button>`).join('')}<button class="box tile" data-post="Battles">${icon('Battles',26)}<h3>Anime battle</h3><span class="muted">Share your video and open a vote.</span></button></div><div class="bar"><h2>Saved projects</h2></div>${get('projects',[]).map((p,i)=>`<div class="item between"><button data-project="${i}">${esc(p.title)}</button><small>${p.category} · This device</small></div>`).join('')||'<p>Your projects will appear here when you save them.</p>'}${get('drafts',[]).map(x=>`<details><summary>${esc(x.prompt||x.title||'Saved brief')}</summary><pre>${esc(x.text)}</pre></details>`).join('')}`
 return `<div class="bar"><h1>${tool} studio</h1><button class="secondary" data-back>All tools</button></div><div class="split"><div class="box">${workspace()}</div>
 <div class="box"><h2>Project</h2><label>Name<input id="projectName" maxlength="75" placeholder="Untitled project" value="${esc(job.title)}"></label><div class="row"><button class="primary" data-snapshot>Save project</button><button class="secondary" data-export>Export</button>${tool==='Brief'?'':'<button class="secondary" data-send>Share</button>'}<button data-fresh>New</button></div><small>Drafts autosave on this device. Export saves a JSON copy.</small><hr><details><summary>Assistant · optional</summary><label>Choose an assistant${select('provider',['Mood finder','Style match','Local suggestions',...('LanguageModel' in window?['On-device AI']:[]),...feed.available],'Mood finder')}</label><p class="note">Mood finder and Style match classify your text on this device. Local suggestions use rules. Cloud assistants receive only your request.</p><label>What do you need help with?<textarea id="ask" maxlength="900" placeholder="Try a more dramatic opening"></textarea></label><button class="secondary" data-assist>Suggest edits</button><pre id="ideas"></pre><button data-page="Models">Browse provider tools</button></details></div></div>`
}
function playGame(d,id){
 stop();let box=$('#viewer');if(!box)return
 const time=Date.now()+1000*d.seconds,score=$('#score'),key='best:'+id;let points=0
 box.innerHTML=`<button aria-label="Catch star" class="target" style="width:${d.size}px;height:${d.size}px">★</button>`
 const target=$('.target')
 function next(){target.style.background=feed.me?.color?'hsl('+Math.random()*360+' 90% 72%)':{gold:'#ffe078',mint:'#98ffce',rose:'#fb8db3'}[d.skin];target.style.left=(d.size/2+Math.random()*(box.clientWidth-d.size))+'px';target.style.top=(d.size/2+Math.random()*(box.clientHeight-d.size))+'px'}
 const update=()=>{const left=Math.ceil((time-Date.now())/1000);score.textContent='Score '+points+'  ·  '+left+'s';if(left<=0){stop();target.remove();const best=Math.max(points,get(key,id==='relay'?get('best',0):0));set(key,best);score.textContent='Round over · '+points+' caught · Best '+best}}
 target.onclick=()=>{if(Date.now()<time){points++;update();next()}};next();update();loop=setInterval(update,150)
}
function playFrames(d,animate){
 stop();const box=$(entry?'#viewer':'#screen');if(!box)return
 box.innerHTML=(animate?'<i class="orb"></i>':'')+'<b></b>';let i=0
 function show(){
  const f=d.frames[i],next=d.frames[i+1];box.className='frame '+f.art;box.querySelector('b').textContent=f.text
  if(animate){let orb=box.querySelector('i');orb.style.transition='none';orb.style.left=f.x+'%';orb.style.top=f.y+'%';orb.getBoundingClientRect();if(next){orb.style.transition='all '+f.seconds+'s linear';orb.style.left=next.x+'%';orb.style.top=next.y+'%'}}
  if(++i<d.frames.length)loop=setTimeout(show,f.seconds*1000)
  else if(!entry)loop=setTimeout(render,f.seconds*1000)
 }show()
}
function writeNote(ac,t,y,seconds){
 const osc=ac.createOscillator(),amp=ac.createGain();osc.frequency.value=440*2**(([12,11,9,7,5,4,2,0][y]-9)/12);osc.type='triangle';osc.connect(amp);amp.connect(ac.destination);amp.gain.setValueAtTime(0,t);amp.gain.linearRampToValueAtTime(.095,t+.008);amp.gain.exponentialRampToValueAtTime(.0001,t+seconds);osc.start(t);osc.stop(t+seconds+.02)
}
function playNotes(d){
 stop();ctx=new AudioContext();ctx.resume();let index=0
 const tick=()=>{if(!ctx)return;document.querySelectorAll('.track button').forEach((b,i)=>b.classList.toggle('step',i%16===index));d.notes.forEach((row,y)=>{if(row[index])writeNote(ctx,ctx.currentTime,y,.32)});index=(index+1)%16;loop=setTimeout(tick,15000/d.tempo)};tick()
}
function download(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),3000)}
async function wav(d){
 const n=Math.round(44100*240/d.tempo),ac=new OfflineAudioContext(1,n,44100)
 d.notes.forEach((row,y)=>row.forEach((on,i)=>{if(on)writeNote(ac,i*15/d.tempo,y,Math.min(.3,15/d.tempo))}))
 const data=(await ac.startRendering()).getChannelData(0),buf=new ArrayBuffer(44+2*n),v=new DataView(buf)
 for(const [k,str] of [[0,'RIFF'],[8,'WAVEfmt '],[36,'data']])for(let i=0;i<str.length;i++)v.setUint8(k+i,str.charCodeAt(i))
 for(const [p,m] of [[4,36+2*n],[16,16],[24,44100],[28,88200],[40,2*n]])v.setUint32(p,m,true)
 for(const [p,m] of [[20,1],[22,1],[32,2],[34,16]])v.setUint16(p,m,true)
 data.forEach((s,i)=>v.setInt16(44+2*i,s*32767,true));download(new Blob([buf],{type:'audio/wav'}),'AIverse-loop.wav')
}
function brief(d){
 if(!d.text.trim())return toast('Add your idea first.')
 const prompts={Video:'Open on a close-up. Cut to a wider shot and end with the change in the scene.',Game:'Define one win condition. Test the controls, then tune the round length.',Image:'Frame the subject, set a light source and choose two main colors.',App:'Sketch the first task, its empty state and its confirmation screen.',Music:'Choose a tempo, mark the pulse and test where your loop restarts.',Voice:'Read the opening aloud. Mark one breath and emphasize the closing phrase.'}
 d.output=d.mode+' · '+d.model+'\n\n'+d.text+'\n\n'+prompts[d.mode];$('#output').textContent=d.output;set('drafts',[{prompt:d.text,text:d.output},...get('drafts',[])])
}
async function assist(){
 const provider=$('#provider').value,prompt=$('#ask').value.trim(),el=$('#ideas');if(!prompt)return toast('Write a request first.')
 el.textContent='Working…'
 if(['Mood finder','Style match'].includes(provider))return recommend(el,prompt,provider)
 if(provider==='Local suggestions'){
  const tips={Animation:'Move the light further across the second frame. Use 0.5 seconds for a quick pass and 3 seconds for a drift.',Storyboard:'Start on the detail that changes. Cut wide in frame two, then show the consequence in the third.',Music:'Leave the last two steps empty. Change the tempo by 10 BPM and listen to the space before the loop repeats.',Games:'Try a 10-second round with 54px targets. Reduce the size only after players can hit ten in a row.',Brief:'Name a specific audience, a length and a final moment. Then build a brief to copy into your preferred tool.'}
  el.textContent=(/dark|dramatic|tension|mystery/i.test(prompt)?'Hold the reveal until the final beat. ':'')+tips[tool];return
 }
 if(provider==='On-device AI'){if(await LanguageModel.availability()!=='available'){el.textContent='Browser AI is unavailable. Choose Mood finder or Style match.';return}let lm=await LanguageModel.create();try{el.textContent=await lm.prompt(tool+' studio. '+prompt)}finally{lm.destroy()}return}
 el.textContent=(await api('assist',{provider,prompt:tool+' studio. '+prompt})).text
}
function editInput(e){
 if(page!=='Studio'||!job||dialog.open)return
 const el=e.target,v=el.value,d=job.data,f=d.frames?.[frame]
 if(el.id==='projectName')job.title=v
 if(['mode','model'].includes(el.id))d[el.id]=v
 if(el.id==='briefText')d.text=v
 if(el.id==='caption'){f.text=v;$('#screen b').textContent=v}
 if(el.id==='art'){f.art={Garden:'b',Station:'c',Saturn:'d',Eclipse:'a',Sunfall:'sky',Tidebreak:'tide'}[v];$('#screen').className='frame '+f.art}
 if(el.id==='duration')f.seconds=Math.max(.2,Math.min(12,+v||1))
 if(el.id==='skin')d.skin=v
 if(['tempo','seconds','size'].includes(el.id))d[el.id]=+v
 if(el.id==='tempo')$('#bpm').textContent=v
 persist()
}
document.addEventListener('input',editInput)

