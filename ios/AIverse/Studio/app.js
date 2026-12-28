'use strict';
const $=q=>document.querySelector(q), $$=q=>[...document.querySelectorAll(q)];
const safe=t=>String(t??'').replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]));
const native=window.webkit?.messageHandlers?.studio;
const request=(type,value='')=>native.postMessage({type,value});
const icons={
 discover:'M12 2a10 10 0 1 0 .01 0M16 8l-3 6-5 2 3-6z',
 create:'M3 8V5a2 2 0 0 1 2-2h3M3 16v3a2 2 0 0 0 2 2h3M16 3h3a2 2 0 0 1 2 2v3M21 16v3a2 2 0 0 1-2 2h-3M12 7v10M7 12h10',
 library:'M4 4v16M9 3v17M14 6l5-1 3 14-5 1z',
 settings:'M4 7h5m4 0h7M4 17h8m4 0h4M9 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0M12 17a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
 plus:'M12 5v14M5 12h14', play:'M6 4l13 8-13 8z',saved:'M6 4q0-1 1-1h10q1 0 1 1v17l-6-4-6 4z',
 next:'M9 6l6 6-6 6',back:'M15 6l-6 6 6 6',search:'M10 3a7 7 0 1 0 .01 0M15 15l6 6',
 Storyboard:'M3 5h18v14H3zM3 9h18M9 9v10M7 5l3 4M14 5l3 4',
 Animation:'M10 3l2.5 6.5L19 12l-6.5 2.5L10 21l-2.5-6.5L1 12l6.5-2.5zM18 3h5m-2.5-2.5v5M18 20h4m-2-2v4',
 Games:'M8 6h8q4 0 5 7t-4 4l-2-2H9l-2 2q-5 3-4-4t5-7M6 11h4m-2-2v4m7-2h.1m2-2h.1',
 Music:'M9 17V5l11-2v12M9 18a3 2.5 0 1 0-6 0 3 2.5 0 1 0 6 0M20 16a3 2.5 0 1 0-6 0 3 2.5 0 1 0 6 0',
 Brief:'M5 3h10l4 4v14H5zM9 12h6m-6 4h4M14 3v5h5',
 share:'M4 11v9h16v-9M12 15V3m-4 4 4-4 4 4',photo:'M3 4h18v16H3zM3 16l5-5 4 4 3-3 6 6M15 8h1',
 vote:'M4 5l3 3 4-5M13 6h7M4 15l3 3 4-5M13 16h7'
};
const icon=(k,n=22,fill=false)=>'<svg aria-hidden="true" width="'+n+'" height="'+n+'" viewBox="0 0 24 24" fill="'+(fill?'currentColor':'none')+'" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[k]+'"/></svg>';
const options=(values,v,names={})=>values.map(a=>'<option value="'+a+'" '+(v==a?'selected':'')+'>'+safe(names[a]||a)+'</option>').join('');
const f=Project.frame;
const catalog=[
 {id:'sky',title:'Sunfall',category:'Battles',art:'sky',pair:['Ember','Sol'],desc:'Two sky racers. One last stretch before sunset.'},
 {id:'tide',title:'Tidebreak',category:'Battles',art:'tide',pair:['Mira','Gilded Titan'],desc:'A water dragon meets a clockwork giant.'},
 {id:'train',title:'The Last Train',category:'Storyboard',art:'c',data:{frames:[f('c',78,20,2,'12:03 AM'),f('c',12,42,2,'This stop was missing from the map.'),f('d',27,45,3,'Then the doors opened.')]}},
 {id:'eden',title:'Beyond Eden',category:'Games',art:'b',data:{seconds:10,size:38,skin:'mint'}},
 {id:'orbit',title:'Saturn Rising',category:'Animation',art:'d',data:{frames:[f('d',12,70,2),f('d',40,35,2),f('d',78,22,1),f('d',83,60,1.5)]}},
 {id:'fire',title:'Fire vs. Void',category:'Animation',art:'a',data:{portrait:true,frames:[f('a',10,55,.8),f('a',90,56,1),f('a',50,30,1.2)]}},
 {id:'star',title:'Star Relay',category:'Games',art:'d',data:{seconds:20,size:54,skin:'gold'}}
];
const copy={Animation:'Place lights on keyframes and export a movie.',Storyboard:'Time shots, add photos and write captions.',Music:'Compose a 16-step loop and save a WAV.',Games:'Set the rules for a star-catching challenge.',Brief:'Turn an idea into a short production plan.'};
const home=$('main'),modal=$('#sheet');
let db={projects:[],marks:[],votes:{},scores:{}},page='discover',filter='All',shelf='Projects',feature=0,origin='discover',entry,job,index=0,bank=0;
let booted=false;
let timer,clock=0,raf=0,player=null,saving=Promise.resolve(),playing=false,panic=false,pendingPhoto;
let query='',showSearch=false;
const topbar=()=>'<div class="row"><button class="back" data-go="'+origin+'">'+icon('back',17)+(origin==='library'?'Library':origin==='create'?'Create':'Discover')+'</button><div class="grow"></div>';
function tell(t){clearTimeout(timer);let status=$('#status');status.textContent=t;status.hidden=false;timer=setTimeout(()=>status.hidden=true,3300)}
function sheet(title,content){$('#dialogTitle').textContent=title;$('#details').innerHTML=content;if(!modal.open)modal.showModal()}
function persist(){
 if(panic){if($('#saved'))$('#saved').textContent='Saving disabled. Export edits.';return}
 if(job){db.projects=[job,...db.projects.filter(p=>p.id!==job.id)];}
 const value=JSON.stringify(db);
 saving=saving.then(()=>native?request('save',value):localStorage.setItem('aiverse-phone-v1',value))
 .then(()=>{if($('#saved'))$('#saved').textContent='Saved on this device'})
 .catch(()=>{if($('#saved'))$('#saved').textContent='Not saved. Export a copy.';tell('Not saved. Check storage and export a copy.')});
}
function saveEdit(){if($('#saved'))$('#saved').textContent='Saving…';persist()}
function stop(){
 clearInterval(clock);cancelAnimationFrame(raf);playing=false;
 if(player){player.pause();URL.revokeObjectURL(player.src);player=null}
 const movie=$('video');if(movie)movie.pause();
}
function go(p){stop();if(modal.open)modal.close();page=p;job=null;filter='All';query='';showSearch=false;render();window.scrollTo(0,0)}
function newId(){
 const buf=crypto.getRandomValues(new Uint8Array(16));
 return [...buf].map(n=>n.toString(16).padStart(2,'0')).join('')
}
function openJob(p,id){
 let v=Project.read(p);
 job={...v,id:id||newId()};
 if(!id){const title=job.title;let n=1;while(db.projects.some(other=>other.title===job.title))job.title=title.slice(0,69)+' '+(++n)}
 stop();index=bank=0;page='edit';persist();render();scrollTo(0,0)
}
function atlas(a){
 if(!'abcd'.includes(a)||a.length!==1)return '';
 const x='bd'.includes(a)?770:2,y='cd'.includes(a)?514:2;
 return '<svg class="world" viewBox="'+x+' '+y+' 764 508" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><image width="1536" height="1024" href="../worlds.webp"/></svg>'
}
function hero(){
 const v=catalog[feature];
 return '<section class="hero cover '+v.id+'"><span class="topTag">0:10</span><span class="eyebrow">Featured battle</span><h1>'+v.title+'</h1><div class="row"><button data-open="'+v.id+'" class="white">'+icon('play',15,true)+' Watch &amp; vote</button><span class="grow"></span><div class="pagers">'+catalog.slice(0,2).map((m,i)=>'<button aria-label="Feature '+m.title+'" data-feature="'+i+'" class="'+(i===feature?'picked':'')+'"></button>').join('')+'</div></div></section>'
}
function cards(items){
 if(!items.length)return '<p class="empty">No matching creations.</p>';
 return '<div class="grid">'+items.map(v=>{
   const mark=db.marks.includes(v.id);
   return '<article class="tile"><button aria-label="Open '+v.title+'" class="cover '+v.art+'" data-open="'+v.id+'">'+atlas(v.art)+'<span class="badge">'+icon(v.pair?'play':v.category,13,!!v.pair)+(v.pair?'0:10':v.category==='Games'?v.data.seconds+'s':v.data.frames.length+' frames')+'</span></button><button class="tileTitle" data-open="'+v.id+'">'+v.title+'</button><small>'+v.category+'</small><button class="bookmark '+(mark?'marked':'')+'" data-mark="'+v.id+'" aria-pressed="'+mark+'" aria-label="Bookmark '+v.title+'">'+icon('saved',18,mark)+'</button></article>'
 }).join('')+'</div>';
}
function pills(list,active,action){return '<div class="pills">'+list.map(s=>'<button class="'+(s===active?'sel':'')+'" aria-pressed="'+(s===active)+'" data-'+action+'="'+s+'">'+s+'</button>').join('')+'</div>'}
function results(){return cards(catalog.filter(v=>(filter==='All'||v.category===filter)&&(v.title+' '+v.category).toLowerCase().includes(query.trim().toLowerCase())))}
function discover(){
 return hero()+'<div class="heading"><h2>Explore creations</h2><i class="grow"></i><button data-act="search" aria-label="Search creations">'+icon('search',21)+'</button></div>'+(showSearch?'<input type="search" id="search" placeholder="Search creations" aria-label="Search" value="'+safe(query)+'">':'')+pills(['All','Battles','Games','Animation','Storyboard'],filter,'filter')+'<section id="results">'+results()+'</section>'
}
function glyph(k){return '<span class="glyph '+k+'">'+icon(k,25)+'</span>'}
function createScreen(){
 return '<h1>Create</h1><p>Choose your canvas. Drafts save on this device.</p>'+Project.tools.map(k=>'<button data-new="'+k+'" class="cell">'+glyph(k)+'<span><strong>'+k+'</strong><small>'+copy[k]+'</small></span>'+icon('next',18)+'</button>').join('')+'<div class="buttons"><button data-act="import" class="action">Import AIverse project</button></div>'
}
function library(){
 return '<h1>Library</h1><div style="height:8px"></div>'+pills(['Projects','Bookmarks'],shelf,'shelf')+(shelf==='Bookmarks'?(db.marks.length?cards(catalog.filter(v=>db.marks.includes(v.id))):'<p class="empty">Tap a bookmark in Discover to save it here.</p>'):(db.projects.length?db.projects.map((p,i)=>'<button data-project="'+i+'" class="cell">'+glyph(p.category)+'<span><strong>'+safe(p.title||'Untitled')+'</strong><small>'+p.category+(p.data.frames?' · '+p.data.frames.length+' frames':'')+'</small></span>'+icon('next',17)+'</button>').join(''):'<div class="empty"><h3>Your first project starts here</h3><p>Remix a sample or start a blank project.</p><button data-go="create" class="primary">Create a project</button></div>')+'<button data-act="import" class="action big">Import project from Files</button>')
}
function settings(){return '<h1>Settings</h1><section class="card"><h3>About AIverse</h3><p>Studio 1.0 · Create and edit offline. Import project files from the AIverse web studio using Library.</p><p>Votes and bookmarks are personal to this device. Public publishing is available separately on the website.</p><button class="action" data-act="web">Open AIverse on the web</button></section><section class="card"><h3>Privacy policy</h3><p>This edition keeps your drafts, imported photos, scores and choices in the app on your device. Your device backup settings may include this data. We do not collect it, show ads or track you.</p><p>Photo selection includes only what you pick. Exports can contain your photos and text. You choose where to send them. The optional website opens separately in your browser and has its own accounts and data practices.</p><p>Remove one project from its editor or erase all local app data below. This does not delete copies you have shared.</p></section><button class="danger big" data-act="erase">Erase local app data</button>'}
function battle(){
 return topbar()+'</div><video controls playsinline preload="metadata" poster="../'+entry.id+'.webp" src="../'+entry.id+'.mp4"></video><span class="eyebrow">Original battle</span><h1>'+entry.title+'</h1><p>'+entry.desc+'</p><section class="card"><h3>Who takes the win?</h3><div class="buttons">'+entry.pair.map((name,i)=>'<button data-pick="'+i+'" class="'+(db.votes[entry.id]===i?'selected':'action')+'">'+name+'</button>').join('')+'</div><small>'+(db.votes[entry.id]===undefined?'Your pick stays on this device.':'Your pick · '+entry.pair[db.votes[entry.id]])+'</small></section><button class="action big" data-act="remixBattle">Animate the cover</button>'
}
function visualFrame(v,animate){return (v.photo?'<img class="photo" alt="" src="'+v.photo+'">':atlas(v.art))+(animate?'<i class="orb" style="left:'+v.x+'%;top:'+v.y+'%"></i>':'')+'<span class="caption">'+safe(v.text)+'</span>'}
function visualEditor(d,animate){
 const v=d.frames[index];
 return '<div class="stage '+v.art+(d.portrait?' tall':'')+'" id="stage" aria-label="Frame preview">'+visualFrame(v,animate)+'</div>'+
 '<div class="row"><button class="primary flex1" data-act="preview" id="preview">'+icon('play',15,true)+' Play '+Project.duration(d).toFixed(1)+'s</button><button class="action" data-act="orientation">'+(d.portrait?'9:16':'16:9')+'</button><button class="action" aria-label="Choose a photo" data-act="photo">'+icon('photo')+'</button></div>'+
 (animate?'<p class="hint">Drag the light to set its position in this frame.</p>':'')+
 '<div class="frames">'+d.frames.map((_,i)=>'<button aria-label="Frame '+(i+1)+'" data-frame="'+i+'" class="'+(i===index?'selected':'')+'">'+(i+1)+'</button>').join('')+'<button class="action" data-act="add" aria-label="Duplicate frame">+ Frame</button></div>'+
 '<label>Shot caption<input id="caption" maxlength="180" value="'+safe(v.text)+'" placeholder="Add a caption"></label><div class="split"><label>Setting<select id="art">'+(v.photo?'<option value="photo" selected>My photo</option>':'')+options(Object.keys(Project.scenes),v.photo?'photo':v.art,Project.scenes)+'</select></label><label>Duration · <span id="duration">'+v.seconds+'</span>s<input type="range" id="length" min=".2" max="12" step=".1" value="'+v.seconds+'"></label></div>'+
 '<div class="buttons"><button class="action" data-shift="-1" '+(!index?'disabled':'')+'>Earlier</button><button class="action" data-shift="1" '+(index===d.frames.length-1?'disabled':'')+'>Later</button><button class="danger" data-act="remove" '+(d.frames.length===1?'disabled':'')+'>Remove</button></div>'
}
function music(d){
 return '<p>Tap to place notes. The top row is highest.</p><div class="row"><button data-bank="0" class="flex1 '+(!bank?'selected':'action')+'">Steps 1–8</button><button data-bank="1" class="flex1 '+(bank?'selected':'action')+'">9–16</button></div><div class="gridnotes">'+d.notes.map((r,y)=>r.slice(bank*8,bank*8+8).map((on,z)=>'<button data-pad="'+y+','+(z+8*bank)+'" aria-label="Pitch '+(8-y)+', step '+(z+8*bank+1)+'" aria-pressed="'+!!on+'" class="pad '+(on?'on':'')+'"></button>').join('')).join('')+'</div><label>Tempo · <span id="bpm">'+d.tempo+'</span> BPM<input type="range" min="60" max="200" value="'+d.tempo+'" id="tempo"></label><div class="buttons"><button class="primary" id="playMusic" data-act="music">Play loop</button><button class="action" data-act="clear">Clear</button><button class="action" data-act="wave">Save WAV</button></div>'
}
function game(d,editor,key){
 return '<div class="cover d game" id="game">'+atlas('d')+'<button class="primary" data-act="start">Start '+d.seconds+'s round</button></div><div id="score" class="score">Best score · '+(db.scores[key]||0)+'</div><p>Tap the star as many times as you can.</p>'+(editor?'<div class="split"><label>Time in seconds<select id="seconds">'+options([10,20,30,45],d.seconds)+'</select></label><label>Target size<select id="size">'+options([38,54,72],d.size,{38:'Small',54:'Medium',72:'Large'})+'</select></label></div><label>Star color<select id="skin">'+options(['mint','rose','gold'],d.skin,{mint:'Mint',rose:'Rose',gold:'Gold'})+'</select></label>':'')
}
function brief(d){return '<label>Format<select id="mode">'+options(Project.modes,d.mode)+'</select></label><label>Your idea<textarea id="idea" maxlength="1600" placeholder="A quiet station at midnight…">'+safe(d.text)+'</textarea></label><button class="primary big" data-act="brief">Build brief</button><p class="notes" id="brief">'+safe(d.output)+'</p>'}
function editor(){
 const {category:k,data:d}=job;
 return topbar()+'<button class="primary" data-act="share">'+icon('share',18)+' Export</button></div><span class="eyebrow">'+k+' studio</span><input id="title" maxlength="75" aria-label="Project name" placeholder="Name your project" value="'+safe(job.title)+'">'+
 (d.frames?visualEditor(d,k==='Animation'):k==='Games'?game(d,true,job.id):k==='Music'?music(d):brief(d))+
 '<details id="mood"><summary>Mood finder</summary><p>Suggest settings using the on-device word classifier.</p><input id="moodText" aria-label="Describe the mood" placeholder="A fast chase or a quiet mystery"><button class="action big" data-act="suggest">Suggest settings</button><div id="suggestion"></div></details>'+
 '<div class="row"><small id="saved">Saved on this device</small><div class="grow"></div><button class="danger" data-act="delete">Delete project</button></div>'
}
function render(){
 stop();const tab=page==='edit'||page==='battle'||page==='sample'?origin:page;
 $('nav').innerHTML=['discover','create','library'].map(k=>'<button data-go="'+k+'" class="'+(tab===k?'sel':'')+'">'+icon(k,23)+k[0].toUpperCase()+k.slice(1)+'</button>').join('');
 $('#create').innerHTML=icon('plus',17)+' Create';$('#settings').innerHTML=icon('settings',23);
 const screens={discover,create:createScreen,settings,library,battle,edit:editor,sample:()=>topbar()+'</div><h1>'+entry.title+'</h1>'+game(entry.data,false,entry.id)+'<button class="action big" data-act="remix">Remix game</button>'};
 home.innerHTML=screens[page]();
 if(panic&&$('#saved'))$('#saved').textContent='Saving disabled. Export edits.';
 const curr=$('.frames .selected');if(curr)curr.parentElement.scrollLeft=Math.max(0,curr.offsetLeft-170);
 if($('#stage')&&job?.category==='Animation')enableDrag();
 if($('.hero'))enableSwipe();
}
function enableSwipe(){
 const node=$('.hero');let x,y;
 node.addEventListener('touchstart',e=>{x=e.touches[0].clientX;y=e.touches[0].clientY},{passive:true});
 node.addEventListener('touchend',e=>{
   const t=e.changedTouches[0];if(Math.abs(t.clientX-x)>55&&Math.abs(t.clientY-y)<45){feature=1-feature;render()}
 },{passive:true})
}
function enableDrag(){
 const stage=$('#stage');
 function position(e){
  if(playing||!stage.hasPointerCapture(e.pointerId))return;
  const b=stage.getBoundingClientRect(),f=job.data.frames[index],orb=stage.querySelector('.orb');
  const percent=v=>Math.max(0,Math.min(100,Math.round(1000*v)/10));
  f.x=percent((e.clientX-b.left)/b.width); f.y=percent((e.clientY-b.top)/b.height);
  orb.style.left=f.x+'%';orb.style.top=f.y+'%';
 }
 stage.onpointerdown=e=>{if(!playing){stage.setPointerCapture(e.pointerId);position(e)}};
 stage.onpointermove=position;
 stage.onlostpointercapture=()=>{if(job&&!playing)saveEdit()}
}
function preview(){
 if(playing){render();return}
 const start=performance.now(),d=job.data,stage=$('#stage'),duration=Project.duration(d),motion=job.category==='Animation';
 let last=-1;
 playing=true;$('#preview').textContent='Stop';
 function tick(t){
  const s=(t-start)/1000;if(s>=duration){render();return}
  const v=Project.sample(d.frames,s);
  if(v.index!==last){
   last=v.index;stage.className='stage '+v.art+(d.portrait?' tall':'');
   stage.innerHTML=visualFrame(v,motion);
   $$('[data-frame]').forEach(el=>el.classList.toggle('selected',+el.dataset.frame===last))
  }
  if(motion){const o=$('.orb');o.style.left=v.x+'%';o.style.top=v.y+'%'}
  raf=requestAnimationFrame(tick);
 }
 raf=requestAnimationFrame(tick)
}
function pauseMusic(){
 stop();$('#playMusic').textContent='Play loop';$$('.pad.now').forEach(p=>p.classList.remove('now'))
}
async function playMusic(){
 if(player){pauseMusic();return}
 const clip=new Audio(URL.createObjectURL(new Blob([Project.wave(job.data)],{type:'audio/wav'})));
 clip.loop=true;player=clip;playing=true;$('#playMusic').textContent='Stop';
 try{await clip.play()}catch{if(clip===player){pauseMusic();tell('Could not play this loop.')}return}
 if(clip!==player)return;
 clock=setInterval(()=>{
  const n=Math.floor(clip.currentTime*job.data.tempo/15)%16;
  $$('.pad').forEach(p=>p.classList.toggle('now',+p.dataset.pad.split(',')[1]===n))
 },40)
}
function startGame(){
 stop();const {data:d,id}=job||entry,board=$('#game'),score=$('#score');
 const star=document.createElement('button');star.textContent='★';star.className='target';star.ariaLabel='Catch star';
 Object.assign(star.style,{backgroundColor:Project.colors[d.skin],width:d.size+'px',height:d.size+'px'});
 let points=0;const end=performance.now()+1000*d.seconds;
 function place(){
   for(const [k,s] of [['left',board.clientWidth],['top',board.clientHeight]])star.style[k]=(d.size/2+Math.random()*(s-d.size))+'px';
 }
 function update(){
  const left=Math.ceil((end-performance.now())/1000);
  if(left>0){score.textContent=points+(points===1?' hit · ':' hits · ')+left+'s left';return}
  clearInterval(clock);playing=false;
  db.scores[id]=Math.max(db.scores[id]||0,points);persist();render();$('#score').textContent='You scored '+points+' · Best '+db.scores[id]
 }
 board.querySelector('button').replaceWith(star);place();update();playing=true;
 star.onclick=()=>{if(performance.now()<end){points++;place()}update()};
 clock=setInterval(update,125)
}
function showExport(){
 if(playing)render();
 const d=job.data;let extra='';
 if(d.frames&&native)extra='<button class="primary big" data-out="movie">Export silent MP4</button><small>720p · Up to 90 seconds</small>';
 if(d.notes)extra='<button class="primary big" data-out="wav">Save loop as WAV</button>';
 if(d.output)extra='<button class="primary big" data-out="txt">Save brief as text</button>';
 sheet('Export project',extra+'<button class="action big" data-out="json">Share editable project</button><p>A project file includes your text and any photos used in it. Choose who can open your copy.</p>')
}
function bytes64(data){
 let t='';for(let i=0;i<data.length;i+=16384)t+=String.fromCharCode(...data.subarray(i,i+16384));return btoa(t)
}
async function output(kind){
 if(modal.open)modal.close();
 const p=Project.read(job);
 if(kind==='movie'){
  if(Project.duration(p.data)>90.0001)return tell('Trim the sequence to 90 seconds for video export.');
  tell('Preparing your movie…');await request('movie',JSON.stringify(p));return
 }
 const data=kind==='wav'?Project.wave(p.data):new TextEncoder().encode(kind==='txt'?p.title+'\n\n'+p.data.output:JSON.stringify(p,null,2));
 if(native){await request('share',JSON.stringify({kind,base64:bytes64(data)}));return}
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data]));a.download='AIverse.'+kind;
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
function putPhoto(src){
 if(!src||!job||job.id!==pendingPhoto?.id||index!==pendingPhoto.index)return;
 const v=job.data.frames[index],prev=v.photo;v.photo=Project.validatePhoto(src);
 if(JSON.stringify(job).length>11600000){v.photo=prev;return tell('This project is full. Try a smaller photo.')}
 saveEdit();render()
}
$('#readPhoto').onchange=async e=>{
 const file=e.target.files[0];e.target.value='';if(!file)return;
 try{
  const img=await createImageBitmap(file),canvas=document.createElement('canvas'),s=Math.min(1,1280/Math.max(img.width,img.height));
  canvas.width=img.width*s;canvas.height=img.height*s;canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);img.close();
  putPhoto(canvas.toDataURL('image/jpeg',.79))
 }catch{tell('Could not read this photo.')}
};
function importText(text){
 if(!text)return;
 try{const p=Project.read(JSON.parse(text));origin=page;shelf='Projects';openJob(p);tell('Imported a new copy.')}
 catch{tell('Choose a valid AIverse project. Your drafts are unchanged.')}
}
$('#readProject').onchange=async e=>{
 const file=e.target.files[0];e.target.value='';if(!file)return;
 if(file.size>12582912)return tell('Choose a project smaller than 12 MB.');
 try{importText(await file.text())}catch{tell('Could not read this file.')}
};
function suggest(apply){
 const d=job.data,r=classify($('#moodText').value,'Mood finder');
 if(!r){$('#suggestion').textContent='Try “fast chase”, “space” or “quiet garden”.';return}
 const [name,,art,tempo,seconds,size,skin,duration,story]=r;
 const secs=Math.round(duration*10)/10;
 const msg=d.frames?Project.scenes[art]+' · '+secs+'s per frame. Keep your photos.':d.notes?tempo+' BPM':d.size?seconds+'s · '+size+' pt · '+skin:story;
 if(!apply){$('#suggestion').innerHTML='<p><strong>'+name+'</strong> · '+msg+'</p><button class="action big" data-act="apply">Apply to project</button>';return}
 if(d.frames)d.frames.forEach(v=>{if(!v.photo)v.art=art;v.seconds=secs});
 else if(d.notes)d.tempo=tempo;
 else if(d.size)Object.assign(d,{seconds,size,skin});
 else d.output=((d.output?d.output+'\n\n':'')+name+' · '+story).slice(0,4000);
 saveEdit();render();tell(name+' settings applied.')
}
function buildBrief(){
 const d=job.data,t=d.text.trim();if(!t)return tell('Add your idea first.');
 const directions={Video:'Plan a wide shot, a close detail and a final reveal.',Image:'Sketch a silhouette. Separate subject and background with light.',Game:'Define a goal, one control, the obstacle and a replay cue.',App:'Sketch the first screen. Show one action and its result.',Voice:'Start with a question. Mark a breath before the answer.',Music:'Set the pace, choose a sound and leave one beat of space.'};
 const m=classify(t,'Mood finder');
 d.output=d.mode+' concept\n'+t+'\n\nFirst pass\n'+directions[d.mode]+'\n\n'+(m?m[0]+' direction\n'+m[8]:'Review\nWhat should someone remember five seconds later?');
 $('#brief').textContent=d.output;saveEdit()
}
document.addEventListener('input',e=>{
 const {id,value}=e.target;
 if(id==='search'){query=value;$('#results').innerHTML=results();return}
 if(!job)return;
 if(id==='moodText'){$('#suggestion').textContent='';return}
 if(!['title','idea','caption','length','tempo'].includes(id))return;
 const d=job.data;
 if(id==='title')job.title=value;
 if(id==='idea')d.text=value;
 if(id==='caption'||id==='length'){
  if(playing){stop();$('#stage').className='stage '+d.frames[index].art+(d.portrait?' tall':'');$('#stage').innerHTML=visualFrame(d.frames[index],job.category==='Animation')}
  if(id==='caption'){d.frames[index].text=value;$('.caption').textContent=value}
  if(id==='length'){d.frames[index].seconds=+value;$('#duration').textContent=value}
  $('#preview').innerHTML=icon('play',15,true)+' Play '+Project.duration(d).toFixed(1)+'s'
 }
 if(id==='tempo'){pauseMusic();d.tempo=+value;$('#bpm').textContent=value}
 saveEdit()
});
document.addEventListener('change',e=>{
 const {id,value}=e.target;if(!job||!['mode','art','seconds','size','skin'].includes(id))return;
 if(id==='art'){if(value==='photo')return;Object.assign(job.data.frames[index],{art:value,photo:''})}
 else job.data[id]=['size','seconds'].includes(id)?+value:value;
 saveEdit();render()
});
async function handle(b){
 const a=b.dataset,d=job?.data;
 if(a.go)return go(a.go);
 if(a.new){origin='create';return openJob(Project.fresh(a.new))}
 if(a.open){
  entry=catalog.find(v=>v.id===a.open);origin=page;
  if(entry.data?.frames)return openJob(entry);
  page=entry.pair?'battle':'sample';render();scrollTo(0,0);return
 }
 if(a.pick!==undefined){
  db.votes[entry.id]=+a.pick;persist();
  $$('[data-pick]').forEach(p=>p.className=p===b?'selected':'action');
  $('.card small').textContent='Your pick · '+entry.pair[+a.pick];return
 }
 if(a.mark){
  const remove=db.marks.includes(a.mark);
  db.marks=remove?db.marks.filter(m=>m!==a.mark):[...db.marks,a.mark];persist();render();return
 }
 if(a.feature!==undefined){feature=+a.feature;return render()}
 if(a.filter){filter=a.filter;return render()}
 if(a.shelf){shelf=a.shelf;return render()}
 if(a.project!==undefined){const p=db.projects[+a.project];origin='library';return openJob(p,p.id)}
 if(a.bank!==undefined){bank=+a.bank;return render()}
 if(a.pad){
  pauseMusic();const [y,x]=a.pad.split(',').map(Number);
  const on=d.notes[y][x]=1-d.notes[y][x];b.classList.toggle('on',!!on);b.setAttribute('aria-pressed',String(!!on));saveEdit();return
 }
 if(a.frame!==undefined){index=+a.frame;return render()}
 if(a.shift){
  const n=index+Number(a.shift);if(!d.frames[n])return;
  [d.frames[index],d.frames[n]]=[d.frames[n],d.frames[index]];index=n;saveEdit();return render()
 }
 if(a.out)return output(a.out);
 switch(a.act){
 case 'close':modal.close();break;
 case 'search':showSearch=!showSearch;query='';render();$('#search')?.focus();break;
 case 'web':if(native)await request('web');else window.open('https://aiverse-create-explore.agilebutterfly256.chatgpt.site','_blank','noopener');break;
 case 'share':showExport();break;
 case 'remix':openJob(entry);break;
 case 'remixBattle':{
  const p=Project.fresh('Animation');p.title=entry.title+' · Remix';p.data.portrait=false;
  p.data.frames.forEach(v=>v.art=entry.art);openJob(p);break
 }
 case 'import':if(native)importText(await request('import'));else $('#readProject').click();break;
 case 'photo':
  if(playing)render();pendingPhoto={id:job.id,index};
  if(native)putPhoto(await request('photo'));else $('#readPhoto').click();break;
 case 'orientation':d.portrait=!d.portrait;saveEdit();render();break;
 case 'add':
  if(d.frames.length>=48||JSON.stringify(job).length+JSON.stringify(d.frames[index]).length>11600000)return tell('Frame limit reached. Start a new sequence.');
  d.frames.splice(index+1,0,{...d.frames[index]});index++;saveEdit();render();break;
 case 'remove':if(d.frames.length>1){d.frames.splice(index,1);index=Math.min(index,d.frames.length-1);saveEdit();render()}break;
 case 'preview':preview();break;
 case 'start':startGame();break;
 case 'music':await playMusic();break;
 case 'wave':await output('wav');break;
 case 'suggest':suggest(false);break;
 case 'apply':suggest(true);break;
 case 'brief':buildBrief();break;
 case 'erase':case 'delete':case 'clear':{
  if(playing)render();
  const label={erase:'Erase all local data',delete:'Delete project',clear:'Clear notes'}[a.act];
  sheet(label+'?','<p>This cannot be undone. Shared copies stay where you sent them.</p><button class="danger big" data-act="'+a.act+'Yes">'+label+'</button><button class="action big" data-act="close">Cancel</button>');break
 }
 case 'eraseYes':job=null;db={projects:[],marks:[],votes:{},scores:{}};panic=false;persist();go('discover');tell('Local data cleared.');break;
 case 'deleteYes':db.projects=db.projects.filter(p=>p.id!==job.id);delete db.scores[job.id];job=null;persist();shelf='Projects';go('library');break;
 case 'clearYes':modal.close();d.notes.forEach(r=>r.fill(0));saveEdit();render();break
 }
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!booted||!b||b.disabled)return;
 handle(b).catch(err=>tell(String(err.message||err||'Action failed.').slice(0,120)))
});
document.addEventListener('visibilitychange',()=>{if(document.hidden){if(playing)render();stop()}});
async function boot(){
 try{
  const saved=native?await request('load'):localStorage.getItem('aiverse-phone-v1');
  if(saved){
   const raw=JSON.parse(saved);
   const projects=raw.projects.map(p=>{
    if(typeof p.id!=='string'||!/^[a-z0-9-]{1,64}$/i.test(p.id))throw Error('Invalid ID');
    return {...Project.read(p),id:p.id}
   });
   const ids=catalog.map(x=>x.id),keys=ids.concat(projects.map(p=>p.id));
   const votes=Object.fromEntries(Object.entries(raw.votes).filter(([k,v])=>ids.includes(k)&&[0,1].includes(v)));
   const scores=Object.fromEntries(Object.entries(raw.scores).filter(([k,v])=>keys.includes(k)&&Number.isSafeInteger(v)&&v>=0));
   db={projects,marks:raw.marks.filter(id=>ids.includes(id)),votes,scores}
  }
 }catch{panic=true}
 booted=true;render();
 if(panic)sheet('Library unavailable','<p>Could not load your drafts. The original data is untouched. Close and reopen the app to retry, or export new edits manually. You can reset all data in Settings.</p><button class="action big" data-act="close">Continue without saving</button>')
}
boot();
