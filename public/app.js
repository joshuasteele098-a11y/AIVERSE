'use strict'
const $=s=>document.querySelector(s),esc=s=>String(s??'').replace(/[<>&"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
function get(k,def){try{return JSON.parse(localStorage.getItem('verse:'+k))??def}catch{return def}}
function set(k,data){try{localStorage.setItem('verse:'+k,JSON.stringify(data))}catch{toast('Storage full. Export a copy of your work.')}}
const paths={
 Discover:'M12 2a10 10 0 1 0 .01 0M16 8l-3 6-5 2 3-6z',Battles:'M3 3l4 1 12 12-3 3L4 7zM14 20l6-6m-3 4 4 4M3 21l5-5m-4-2 6 6M14 8l4-4 3-1-1 4-4 4',
 Games:'M8 6h8q4 0 5 7t-4 4l-2-2H9l-2 2q-5 3-4-4t5-7M6 11h4m-2-2v4m7-2h.1m2-2h.1',
 Movies:'M3 5h18v14H3zM10 9l5 3-5 3z',Studio:'M13 4H4v16h16v-9M9 15l1-4L19 2l3 3-9 9z',
 Models:'M12 2l10 5-10 5L2 7zM2 12l10 5 10-5M2 17l10 5 10-5',Saved:'M5 3h14v18l-7-5-7 5z',Profile:'M12 3a4 4 0 1 0 .01 0 M4 21q0-7 8-7t8 7',
 Plans:'M3 6h18v13H3zM3 10h18M6 15h4',Marketplace:'M5 7h14l2 14H3zM9 9V6q0-6 6 0v3',Search:'M10 3a7 7 0 1 0 .01 0M15 15l6 6',
 More:'M3 6h18M3 12h18M3 18h18',Play:'M6 3l15 9-15 9z',Following:'M3 21q0-7 7-7t7 7M10 3a4 4 0 1 0 .01 0 M17 10l2 2 4-5'}
function icon(k,n=20){return `<svg width="${n}" height="${n}" viewBox="0 0 24 24" fill="${k==='Play'?'currentColor':'none'}" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[k]||paths.More}"/></svg>`}
const catalog=[
 ['tide','Tidebreak','Battles','tide','A water dragon meets a clockwork giant. Watch the clash and vote for your winner.',{a:'Mira',b:'Gilded Titan'}],
 ['eden','Beyond Eden','Games','b','Catch the lights in the floating city. A shorter round with smaller targets.',{seconds:10,size:38,skin:'mint'}],
 ['midnight','The Last Train','Movies','c','A train stops at a station that vanished decades ago. An animated storyboard.',{frames:[{art:'c',x:84,y:48,seconds:2,text:'12:03 AM · Last service'},{art:'c',x:19,y:32,seconds:2,text:'The station was missing from the map.'},{art:'d',x:47,y:20,seconds:3,text:'When the doors opened, the sky had changed.'}]}],
 ['sky','Sunfall','Battles','sky','Two sky racers. One last stretch before sunset. Who crosses the line first?',{a:'Ember',b:'Sol'}],
 ['orbit','In the Shadow of Saturn','Art','d','An expedition beneath the rings of Saturn.'],
 ['rival','Eclipse · Fire vs. Void','Battles','a','Two rivals compete for the energy core of a shattered sky arena. Choose a champion.',{a:'Fire',b:'Void'}],
 ['relay','Star Relay','Games','d','Tap the stars before your 20 seconds run out.',{seconds:20,size:54,skin:'gold'}],
 ['pulse','Neon District','Music','c','An empty sequencer for a late-night city soundtrack. Make your own loop.']
].map(([id,title,category,art,description,data={}])=>({id,title,category,art,description,data,user:'AIverse',sample:true,video:['sky','tide'].includes(id)?'/'+id+'.mp4':''}))
const menu=['Discover','Battles','Games','Movies','Following','Studio','Models','Saved','Marketplace','Profile','Plans'],categories=['Battles','Games','Movies','Animation','Storyboard','Music','Art','Apps']
const dialog=$('dialog'),home=$('main'),legacy=get('profile',{name:'J',bio:''}),saved=get('saved',{}),likes=get('likes',{}),votes=get('votes',{}),old=get('uploads',[])
let page=location.pathname==='/battles'?'Battles':'Discover',filter='All',featured=0,annual=false,search='',entry='',feed={me:null,posts:[],counts:[],my:[],available:[]},offline=false,timer,pending=false
const trial=()=>feed.me?.trial>Date.now(),entries=()=>[...feed.posts,...catalog,...old.map(x=>({...x,local:true,data:{}}))]
function toast(t){let el=$('#toast');if(dialog.open)dialog.append(el);else document.body.append(el);el.hidden=false;el.textContent=t;clearTimeout(timer);timer=setTimeout(()=>el.hidden=true,3100)}
function modal(html){stop();$('#detail').innerHTML=html;if(!dialog.open)dialog.showModal();dialog.scrollTop=0}
function closeModal(){stop();dialog.close();$('#detail').innerHTML='';entry='';document.body.append($('#toast'))}
dialog.oncancel=e=>{e.preventDefault();closeModal()}
async function api(path,data){
 const form=data instanceof FormData
 const res=await fetch('/api/'+path,data?{method:'POST',headers:{'X-Verse':'1',...(!form?{'Content-Type':'application/json'}:{})},body:form?data:JSON.stringify(data)}:{cache:'no-store'})
 const obj=await res.json();if(!res.ok)throw new Error(obj.error||'Please try again.');return obj
}
const linkID=new URLSearchParams(location.search).get('post')||new URLSearchParams(location.search).get('battle')
async function sync(){try{feed=await api('feed?id='+encodeURIComponent(linkID||''));offline=false}catch{offline=true}}
function navItem(k){return `<button data-page="${k}" class="${page===k?'sel':''}">${icon(k)}${k}</button>`}
function navigate(k){closeModal();page=k;filter='All';search=$('#search').value='';history.replaceState(null,'','/');render();scrollTo(0,0)}
function tabs(list){return `<div class="tabs">${list.map(x=>`<button data-filter="${x}" class="pill ${filter===x?'sel':''}">${x}</button>`).join('')}</div>`}
const count=(target,kind,value='1')=>feed.counts.find(r=>r.target===target&&r.kind===kind&&r.value===value)?.n||0
const mine=(target,kind)=>feed.my.find(r=>r.target===target&&r.kind===kind)?.value
const art=x=>x.art||x.data?.frames?.[0]?.art||({Games:'b',Battles:'a',Music:'c'}[x.category]||'d')
const cover=x=>x.media?.startsWith('image/')?`style="background-image:url(/api/media/${x.id});background-size:cover;background-position:center"`:''
function grid(rows){
 if(!rows.length)return '<p class="notice">Nothing here yet. Find a creation in Discover or make one in the studio.</p>'
 return `<section class="grid">${rows.map(x=>`<article><button class="cover ${art(x)}" ${cover(x)} aria-label="Open ${esc(x.title)}" data-open="${esc(x.id)}"><span>${x.local?'Local':x.video?'0:10':x.data?.seconds?'Play':esc(x.category)}</span></button><div class="by"><button data-open="${esc(x.id)}">${esc(x.title)}</button><button aria-label="${saved[x.id]?'Unsave':'Save'} ${esc(x.title)}" class="${saved[x.id]?'selected':''}" data-save="${esc(x.id)}">${icon('Saved',17)}</button></div><small>${esc(x.user)} · ${esc(x.category)}</small></article>`).join('')}</section>`
}
function banner(){
 const shots=[catalog[3],catalog[0]],x=shots[featured]
 return `<section class="banner" style="--img:url('/${x.art}.webp')"><div class="feature"><span class="over">Featured battle</span><h1>${x.title}</h1><p>${x.description}</p><button class="primary" data-open="${x.id}">${icon('Play',15)} Watch & vote</button></div><div class="dots">${shots.map((y,i)=>`<button class="${i===featured?'sel':''}" data-feature="${i}" aria-label="Feature ${y.title}"></button>`).join('')}</div></section>`
}
function browse(){
 const explore=page==='Discover',q=search.toLowerCase().trim()
 let list=entries().filter(x=>[x.title,x.description,x.category,x.user].join(' ').toLowerCase().includes(q))
 if(!explore)list=list.filter(x=>page==='Saved'?saved[x.id]:page==='Following'?mine(x.user,'follow'):x.category===page)
 if(filter!=='All')list=list.filter(x=>x.category===filter)
 return (explore&&!q?banner():'')+`<div class="bar"><h2>${explore?(q?'Search results':'Explore creations'):page==='Battles'?'Anime battles':page}</h2>${['Saved','Following'].includes(page)?'':`<button class="action" data-post="${page==='Battles'?'Battles':page==='Games'?'Games':'Movies'}">+ ${page==='Battles'?'Add battle':'Share a creation'}</button>`}</div>`+(explore?tabs(['All',...categories]):'')+grid(list)
}
function profile(){
 const m=feed.me
 return `<h1>${m?'@'+esc(m.handle):'Your profile'}</h1><p>${m?m.tokens+' Verse credits · '+feed.earned+' received in tips · '+count(m.handle,'follow')+' followers':'Create a username to publish, follow artists and collect credits.'}</p>
 <section class="split"><div class="box"><h2>${feed.signed?'Public profile':'On this device'}</h2>
 <label for="handle">${feed.signed?'Username · permanent':'Display name'}</label><input id="handle" maxlength="22" value="${esc(m?.handle||(!feed.signed?legacy.name:''))}" ${m?'readonly':''}>
 <label for="bio">Bio</label><textarea id="bio" maxlength="240">${esc(m?.bio??legacy.bio)}</textarea>
 ${feed.signed?`<label for="support">Support page · optional</label><input id="support" placeholder="https://ko-fi.com/yourname" value="${esc(m?.support)}"><small>Ko-fi, Patreon or Buy Me a Coffee. Visitors can open this link from your posts.</small>`:''}
 <div class="row"><button class="primary" data-profile>Save profile</button>${feed.signed?'<a target="_top" href="/signout-with-chatgpt?return_to=/">Sign out</a>':'<a target="_top" href="/signin-with-chatgpt?return_to=/?profile=1">Sign in with ChatGPT</a>'}</div></div>
 <div class="box"><h2>Creator tools</h2><p>Share a post, collect tips or set up external support. Verse credits have no cash value.</p><div class="row"><button class="secondary" data-post="Art">New post</button><button class="secondary" data-page="Plans">View plans</button></div><button data-page="Studio">Open saved projects</button></div></section>
 <div class="bar"><h2>My posts</h2></div>${grid(entries().filter(x=>x.mine||x.local))}`
}
function plans(){
 return `<h1>Plans</h1><p>Preview an upgrade for 14 days. No payment details, billing or automatic renewal. The prices below are proposed launch prices.</p>
 <div class="row"><button class="pill ${!annual?'sel':''}" data-bill="m">Monthly</button><button class="pill ${annual?'sel':''}" data-bill="y">Yearly</button></div><section class="cards">${[['Free',0,0,12],['Plus',4.99,39.99,24],['Pro',9.99,79.99,48]].map(([k,m,y,n])=>`<div class="plan"><h2>${k}</h2><span class="money">$${annual?y:m}</span> / ${annual?'year':'month'}<p>Community posts, free games, music studio and up to ${n} frames per new project.</p>${!m?'Included':feed.me?.trial?trial()&&k===feed.me.tier?'Active until '+new Date(feed.me.trial).toLocaleDateString():'Trial already used':`<button class="primary" data-trial="${k}">Try ${k} for 14 days</button>`}</div>`).join('')}</section>`
}
function directory(){return '<h1>Model directory</h1><p>These links open the provider’s own tools. Connected assistants also appear inside Studio.</p>'+tabs(['All',...new Set(models.map(m=>m[1]))])+`<div class="cards">${models.filter(m=>(filter==='All'||filter===m[1])&&m.join(' ').toLowerCase().includes(search.toLowerCase())).map(([name,type,p,url,desc])=>`<a target="_blank" rel="noopener noreferrer" class="tile box" href="${url}"><small>${p} · ${type}</small><h3>${name}</h3><span class="muted">${desc}</span></a>`).join('')}</div>`}
function marketplace(){return `<h1>Marketplace</h1><p>Spend Verse credits on game extras, or support a creator through their own page.</p><section class="box"><h2>Prism star</h2><p>Unlock a color-changing target across all of your games. Balance · ${feed.me?.tokens||0} credits.</p>${feed.me?.color?'Unlocked':`<button class="primary" data-skin>Unlock for 5 credits</button>`}</section><div class="bar"><h2>Creators accepting support</h2></div>${grid(feed.posts.filter(x=>x.support))}`}
function render(){
 $('aside').innerHTML=menu.map((k,i)=>(i===5?'<small>Workspace</small>':i===9?'<div class="tail"></div>':'')+navItem(k)).join('')
 $('nav').innerHTML=['Discover','Battles','Studio','Games','More'].map(navItem).join('')
 $('.avatar').textContent=(feed.me?.handle||legacy.name||'J')[0].toUpperCase()
 home.innerHTML=(offline?'<p class="notice">Community offline. Your local projects are available. <button data-retry>Retry</button></p>':'')+({Profile:profile,Studio:studio,Plans:plans,Marketplace:marketplace,Models:directory,More:()=>'<h1>More</h1><div class="cards">'+menu.slice(3).map(k=>`<div class="box">${navItem(k)}</div>`).join('')+'</div>'}[page]||browse)()
}
function openPost(id){
 const x=entries().find(c=>c.id===id);if(!x)return toast('This post is unavailable.')
 entry=id;const url='/api/media/'+id,d=x.data||{},video=x.video||(x.media?.startsWith('video')?url:null)
 const media=(d.frames?.length||d.seconds)?`<div class="frame ${art(x)}" id="viewer"></div>`:video?`<video playsinline controls preload="metadata" ${x.video?'poster="/'+id+'.webp"':''} src="${video}"></video>`:x.media?.startsWith('audio')?`<audio controls src="${url}"></audio>`:x.media?.startsWith('image')?`<img src="${url}" alt="${esc(x.title)}">`:`<div class="frame ${art(x)}" id="viewer"></div>`
 const choice=feed.me?mine(id,'vote'):votes[id],liked=feed.me?mine(id,'like'):likes[id]
 modal(`${media}<h2>${esc(x.title)}</h2><small>${esc(x.user)} · ${x.local?'Local post':esc(x.category)}</small><p>${esc(x.description)}</p>
 ${d.seconds?`<button class="primary" data-play>Play game · ${d.seconds}s</button><p id="score">Best on this device · ${get('best:'+id,id==='relay'?get('best',0):0)}</p>`:''}
 ${d.frames?.length?'<button class="primary" data-screen>Play sequence</button>':''}
 ${d.notes?'<button class="primary" data-hear>Play loop</button>':''}
 ${id==='pulse'?'<button class="primary" data-tool="Music">Open sequencer</button>':''}
 ${x.category==='Battles'?`<h3>Who wins?</h3><div class="row">${['a','b'].map((v,i)=>`<button class="${choice===v?'primary':'secondary'}" data-vote="${v}">${esc(d[v]||['Fire','Void'][i])} · ${count(id,'vote',v)}</button>`).join('')}</div>${!feed.me?'<small>Guest votes stay on this device. Sign in to count publicly.</small>':''}`:''}
 <div class="row"><button class="action" data-like>${liked?'Liked':'Like'} · ${count(id,'like')}</button><button class="action" data-save="${id}">${saved[id]?'Saved':'Save'}</button>${!x.local?'<button class="action" data-share>Copy link</button>':''}
 ${x.mine||x.local?'<button class="action" data-remove>Remove</button>':`<button class="action" data-follow>${mine(x.user,'follow')?'Following':'Follow'}</button>${x.sample?'':'<button class="action" data-tip>Tip 5 credits</button><button data-report>Report</button>'}`}
 </div>${x.bio?`<p>${esc(x.bio)}</p>`:''}${x.support?`<a target="_blank" rel="noopener noreferrer" href="${esc(x.support)}">Support @${esc(x.user)} on ${esc(new URL(x.support).hostname)}</a>`:''}`)
}
function composer(type,project){
 modal(`<h2>${project?'Share project':'New post'}</h2><p>${feed.me?'Your post will be visible to anyone.':'Save a private draft or sign in through Profile to publish.'}</p>
 <label for="title">Title</label><input id="title" maxlength="75" value="${esc(project?.title)}">
 <label for="category">Category</label><select id="category" ${project?'disabled':''}>${categories.map(k=>`<option ${type===k?'selected':''}>${k}</option>`).join('')}</select>
 <div id="fighters" class="columns" ${type!=='Battles'?'hidden style="display:none"':''}><label>First fighter<input id="first" maxlength="25"></label><label>Second fighter<input id="second" maxlength="25"></label></div>
 <label for="description">Description</label><textarea id="description" maxlength="600"></textarea>
 ${project?'':'<label for="file">Image, video or audio · up to 25 MB</label><input id="file" type="file" accept="video/mp4,video/webm,image/jpeg,image/png,image/webp,audio/mpeg,audio/wav,audio/mp4"><div id="preview"></div>'}
 <label><input id="rights" type="checkbox"> I have permission to share this work publicly.</label>
 <div class="row">${feed.me?'<button class="primary" data-publish>Publish publicly</button>':'<button class="secondary" data-page="Profile">Set up profile</button>'}<button class="secondary" data-local>Save on device</button></div><small>Local posts save text and studio settings only. Exported media stays on your device.</small>`)
 $("#category").onchange=e=>{$("#fighters").hidden=e.target.value!=="Battles";$("#fighters").style.display=e.target.value==='Battles'?'flex':'none'}
 if($('#file'))$('#file').onchange=e=>{let f=e.target.files[0];if(!f)return;let tag=f.type.startsWith('image')?'img':f.type.startsWith('video')?'video':'audio';$('#preview').innerHTML=`<${tag} controls src="${URL.createObjectURL(f)}"></${tag}>`}
}


async function react(x,kind,target,value){
 if(!feed.me){
  if(kind==='vote'){votes[target]=value;set('votes',votes)}
  else if(kind==='like'){likes[target]=value;set('likes',likes)}
  else {navigate('Profile');return toast('Sign in and claim a username first.')}
 }else{await api('react',{kind,target,value});await sync()}
 render();openPost(x.id)
}
function mustSign(){if(feed.me)return false;navigate('Profile');toast('Sign in and choose a username first.');return true}
async function action(b){
 const d=b.dataset,x=entries().find(p=>p.id===entry),k=job?.data
 if('page'in d){if(d.page==='Studio')tool='';return navigate(d.page)}
 if('retry'in d){await sync();return render()}
 if('close'in d)return closeModal()
 if('feature'in d){featured=+d.feature;return render()}
 if('filter'in d){filter=d.filter;return render()}
 if('open'in d)return openPost(d.open)
 if('post'in d){publishing=null;return composer(d.post)}
 if('save'in d){saved[d.save]=!saved[d.save];set('saved',saved);if(entry)b.textContent=saved[d.save]?'Saved':'Save';else render();return toast(saved[d.save]?'Saved to this device.':'Removed from saved.')}
 if('like'in d)return react(x,'like',entry,(feed.me?mine(entry,'like'):likes[entry])?'':'1')
 if('vote'in d)return react(x,'vote',entry,d.vote)
 if('follow'in d)return react(x,'follow',x.user,mine(x.user,'follow')?'':'1')
 if('report'in d){await react(x,'report',entry,'1');if(feed.me)toast('Report recorded.');return}
 if('share'in d){const link=location.origin+'/?post='+encodeURIComponent(entry);try{await navigator.clipboard.writeText(link);toast('Link copied.')}catch{prompt('Copy this link',link)}return}
 if('profile'in d){
  const handle=$('#handle').value,bio=$('#bio').value
  if(feed.signed){await api('profile',{handle,bio,support:$('#support').value});await sync()}
  else{Object.assign(legacy,{name:handle,bio});set('profile',legacy)}
  render();return toast('Profile saved.')
 }
 if('local'in d||'publish'in d){
  const meta={title:$('#title').value.trim(),category:$('#category').value,description:$('#description').value,rights:$('#rights').checked,data:publishing?.data||{a:$('#first').value||'Fire',b:$('#second').value||'Void'}}
  if(!meta.title)return toast('Enter a title.')
  if('local'in d){old.unshift({...meta,id:'local-'+Date.now(),user:legacy.name});set('uploads',old);navigate('Profile');return toast('Text and settings saved locally.')}
  if(!meta.rights)return toast('Confirm your sharing rights first.')
  const f=$('#file')?.files?.[0];let response
  if(f){if(f.size>25*1024*1024)return toast('Choose a file under 25 MB.');let form=new FormData();form.set('file',f);form.set('meta',JSON.stringify(meta));response=await api('upload',form)}
  else response=await api('publish',meta)
  await sync();navigate('Discover');openPost(response.id);return toast('Published publicly.')
 }
 if('remove'in d){if(!confirm('Remove this post?'))return
  if(x.local){old.splice(old.findIndex(p=>p.id===entry),1);set('uploads',old)}
  else{await api('remove',{id:entry});await sync()}closeModal();return render()}
 if('bill'in d){annual=d.bill==='y';return render()}
 if('trial'in d||'tip'in d||'skin'in d){
  if(mustSign())return
  const route='trial'in d?'trial':'tip'in d?'tip':'skin'
  if(!confirm(route==='trial'?'Start your one-time 14-day '+d.trial+' trial? It ends automatically.':route==='tip'?'Give @'+x.user+' five noncash credits?':'Spend five noncash credits to unlock the Prism star?'))return
  await api(route,{plan:d.trial,id:entry});await sync();render();if(entry)openPost(entry);return toast('Account updated.')
 }
 if('tool'in d)return loadTool(d.tool)
 if('project'in d){let p=get('projects',[])[+d.project];return loadTool(p.category,p)}
 if('back'in d){tool='';return navigate('Studio')}
 if('fresh'in d){if(confirm('Start over? Save your current project first if you need a copy.')){job=blank(tool);frame=0;persist();stop();render()}return}
 if('snapshot'in d||'send'in d){
  if(!job.title.trim())return toast('Name your project first.')
  job.id ||=crypto.randomUUID();persist();set('projects',[job,...get('projects',[]).filter(p=>p.id!==job.id)])
  if('send'in d){publishing=job;return composer(tool,job)}
  return toast('Saved on this device.')
 }
 if('export'in d)return download(new Blob([JSON.stringify(job,null,2)],{type:'application/json'}),'AIverse-project.json')
 if('play'in d)return playGame(x?.data||k,entry||'test')
 if('screen'in d)return playFrames(x?.data||k,(x?.category||tool)==='Animation')
 if('hear'in d){if(ctx){stop();b.textContent='Play loop'}else{playNotes(x?.data||k);b.textContent='Stop loop'}return}
 if('stop'in d){stop();$('[data-hear]').textContent='Play loop';return}
 if('wav'in d)return wav(k)
 if('assist'in d)return assist()
 if('brief'in d){brief(k);return persist()}
 if('copybrief'in d){if(!k.output)return toast('Build a brief first.');await navigator.clipboard.writeText(k.output);return toast('Copied.')}
 if('note'in d){let [y,p]=d.note.split(',');k.notes[y][p]=+!k.notes[y][p];b.classList.toggle('on');b.setAttribute('aria-pressed',!!k.notes[y][p]);return persist()}
 if(!k)return
 if('clear'in d)k.notes=blank('Music').data.notes
 else if('frame'in d)frame=+d.frame
 else if('add'in d){if(k.frames.length>=frameLimit())return toast('Frame limit reached. See Plans for larger projects.');k.frames.splice(frame+1,0,{...k.frames[frame]});frame++}
 else if('drop'in d){if(k.frames.length<2)return toast('Keep at least one frame.');k.frames.splice(frame,1);frame=Math.max(0,frame-1)}
 else if('shift'in d){let to=frame+Number(d.shift);if(to<0||to>=k.frames.length)return;[k.frames[to],k.frames[frame]]=[k.frames[frame],k.frames[to]];frame=to}
 else return
 stop();persist();render()
}
document.addEventListener('click',async e=>{
 const screen=e.target.closest('#screen')
 if(screen&&tool==='Animation'){stop();const r=screen.getBoundingClientRect(),f=job.data.frames[frame];f.x=(e.clientX-r.left)/r.width*100;f.y=(e.clientY-r.top)/r.height*100;persist();render();return}
 const b=e.target.closest('button');if(!b||b.classList.contains('target')||pending)return
 try{pending=true;await action(b)}catch(err){toast(err.message||'Please try again.')}finally{pending=false}
})
$('#search').oninput=e=>{stop();search=e.target.value;if(!['Discover','Models'].includes(page)){page='Discover';filter='All'}render()}
document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();$('#search').focus()}})
$('#lens').innerHTML=icon('Search',18)
if(location.search.includes('profile=1'))page='Profile'
render()
sync().then(()=>{if(!dialog.open&&page!=='Studio'&&!$('main input:focus'))render();if(linkID&&!dialog.open)openPost(linkID)})

