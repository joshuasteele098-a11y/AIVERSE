// Two small, offline text classifiers. The UI exposes the prediction and
// editable settings. A creator decides whether to apply a recommendation.
const styles=[
 ['Suspense','dark horror dramatic eerie tense shadow suspense mystery silent scary ghost secret detective','c',79,30,54,'rose',3,'Open on the clue. Let the background go quiet. Return to the clue with one detail missing.'],
 ['Action','fast energy fight race chase battle action speed storm rival hard exciting energetic','sky',151,10,38,'gold',.65,'Lead with the collision. Cut back to the setup, then end on the reaction.'],
 ['Dream','calm soft garden quiet gentle chill love warm dreamy slow easy relax peaceful','b',75,45,72,'mint',4,'Begin with a wide view. Follow a small change in the light, then hold on the empty scene.'],
 ['Exploration','space sci-fi galaxy planet adventure discovery travel alien futuristic science wonder world stars','d',106,20,54,'mint',2.5,'Start close to the surface. Pull back to reveal scale and introduce a distant landmark.'],
 ['Fantasy','magic underwater ocean dragon fantasy water anime spell sea legendary myth ice blue','tide',122,20,54,'rose',1.5,'Reveal the creature in silhouette. Show the source of its power before the final wide shot.']
]
const terms=text=>text.toLowerCase().match(/[a-z-]+/g)||[]
function classify(text,method){
 const q=terms(text),docs=styles.map(x=>terms(x[1])),vocab=new Set(docs.flat())
 const scores=docs.map(doc=>method==='Mood finder'?
  q.filter(w=>vocab.has(w)).reduce((s,w)=>s+Math.log((1+doc.filter(x=>x===w).length)/(doc.length+vocab.size)),0):
  [...new Set(q)].filter(w=>doc.includes(w)).length/Math.sqrt(Math.max(1,q.length)*doc.length))
 return q.some(w=>vocab.has(w))?styles[scores.indexOf(Math.max(...scores))]:null
}
function recommend(el,prompt,provider){
 const result=classify(prompt,provider)
 if(!result){el.textContent='Describe the mood or pace. Try “eerie mystery”, “fast chase” or “calm garden”.';return}
 const [name,,art,tempo,seconds,size,skin,duration,story]=result
 const recommendation=tool==='Music'?tempo+' BPM. '+(tempo>120?'Space the accents two steps apart.':'Leave air between notes. Try holding the first beat empty.'):tool==='Games'?seconds+' seconds, '+size+' px targets, '+skin+' theme.':tool==='Brief'?story:duration+' seconds per frame. '+story
 el.textContent=name+' · '+recommendation+'\n\n'
 const btn=document.createElement('button');btn.className='action';btn.textContent=tool==='Brief'?'Append suggestion':'Apply settings'
 btn.onclick=()=>{
  const d=job.data
  if(tool==='Music')d.tempo=tempo
  else if(tool==='Games')Object.assign(d,{seconds,size,skin})
  else if(tool==='Brief')d.text=(d.text+'\n'+story).trim()
  else if(d.frames)d.frames.forEach(f=>Object.assign(f,{art,seconds:duration}))
  persist();stop();render();toast('Settings updated.')
 }
 el.append(btn)
}

