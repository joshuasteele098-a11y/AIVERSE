'use strict';
// The portable file matches { title, category, data } in the AIverse web studio.
// New keys keep personal photos and canvas orientation inside the local project.
const Project = (() => {
  const tools = ['Animation','Storyboard','Music','Games','Brief'];
  const scenes = {a:'Eclipse',b:'Garden',c:'Station',d:'Saturn',sky:'Sunfall',tide:'Tidebreak'};
  const colors = {mint:'#c3f48d',rose:'#ff8ca3',gold:'#ffcf72'};
  const modes = ['Video','Image','Game','App','Voice','Music'];
  const clamp = (x,min,max,d) => Number.isFinite(+x) ? Math.max(min,Math.min(max,+x)) : d;
  const str = (x,len) => typeof x==='string' ? x.slice(0,len) : '';
  const frame = (art='b',x=24,y=62,seconds=2,text='')=>({art,x,y,seconds,text});
  const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
  const validatePhoto = s => {
    if(!s)return '';
    if(typeof s!=='string'||s.length>1800000||!/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(s))throw Error('Choose a smaller JPEG.');
    return s;
  };
  function read(source) {
    if(!source||!tools.includes(source.category)||!source.data)throw Error('Choose an AIverse project in JSON format.');
    const category=source.category, d=source.data;
    let data;
    if (category==='Animation'||category==='Storyboard') {
      if(!Array.isArray(d.frames)||!d.frames.length||d.frames.length>48)throw Error('A sequence needs 1 to 48 frames.');
      const frames=d.frames.map(f=>{
        if(!f||typeof f!=='object')throw Error('A frame is missing.');
        const art=typeof f.art==='string'&&own(scenes,f.art)?f.art:'b';
        return {...frame(art,clamp(f.x,0,100,50),clamp(f.y,0,100,50),Math.round(10*clamp(f.seconds,.2,12,2))/10,str(f.text,180)),photo:validatePhoto(f.photo)};
      });
      data={frames,portrait:d.portrait===true};
    }else if(category==='Music') {
      if(!Array.isArray(d.notes)||d.notes.length!==8||!d.notes.every(x=>Array.isArray(x)&&x.length===16))throw Error('Choose an eight-row, sixteen-step loop.');
      data={tempo:Math.round(clamp(d.tempo,60,200,108)),notes:d.notes.map(r=>r.map(v=>Number(v===1||v===true)))};
    }else if(category==='Games') {
      data={seconds:[10,20,30,45].includes(+d.seconds)?+d.seconds:20,size:[38,54,72].includes(+d.size)?+d.size:54,skin:typeof d.skin==='string'&&own(colors,d.skin)?d.skin:'gold'};
    }else{
      data={mode:modes.includes(d.mode)?d.mode:'Video',model:str(d.model,60)||'Auto',text:str(d.text,1600),output:str(d.output,4000)};
    }
    return {title:str(source.title,75).trim()||'Untitled '+category.toLowerCase(),category,data};
  }
  function fresh(category){
    const data=category==='Music'?{tempo:108,notes:Array.from({length:8},()=>Array(16).fill(0))}:category==='Games'?{seconds:20,size:54,skin:'gold'}:category==='Brief'?{mode:'Video',model:'Auto',text:''}:{portrait:true,frames:[frame('b',22,68),frame('b',76,37)]};
    return read({title:'',category,data});
  }
  function duration(d){return d.frames.reduce((sum,f)=>sum+f.seconds,0)}
  function sample(frames,t) {
    let index=0;
    while(index+1<frames.length&&t>=frames[index].seconds){t-=frames[index].seconds;index++}
    const f=frames[index],next=frames[index+1]||f;
    let v=clamp(t/f.seconds,0,1,0);v=v*v*(3-2*v);
    return {...f,x:f.x+(next.x-f.x)*v,y:f.y+(next.y-f.y)*v,index};
  }
  // Build one exact loop. Project notes are entered by the user.
  function wave(d) {
    const rate=44100, n=Math.round(rate*240/d.tempo),buf=new ArrayBuffer(44+2*n),view=new DataView(buf);
    const samples=new Float32Array(n);
    for(const [k,s] of [[0,'RIFF'],[8,'WAVEfmt '],[36,'data']])for(let j=0;j<s.length;j++)view.setUint8(k+j,s.charCodeAt(j));
    for(const [k,v] of [[4,36+2*n],[16,16],[24,rate],[28,rate*2],[40,2*n]])view.setUint32(k,v,true);
    for(const [k,v] of [[20,1],[22,1],[32,2],[34,16]])view.setUint16(k,v,true);
    d.notes.forEach((r,y)=>r.forEach((v,x)=>{
      if(!v)return;
      const freq=440*2**(([12,11,9,7,5,4,2,0][y]-9)/12);
      const len=Math.min(.34,29/d.tempo),start=Math.round(n*x/16);
      for(let k=0;k<len*rate;k++){
        const t=k/rate,amp=.105*Math.min(1,t/.007)*Math.exp(-7*t/len);
        samples[(start+k)%n]+=amp*Math.sin(Math.PI*2*freq*t);
      }
    }));
    samples.forEach((v,i)=>view.setInt16(44+2*i,Math.round(Math.max(-1,Math.min(1,v))*32767),true));
    return new Uint8Array(buf)
  }
  return {tools,scenes,colors,modes,read,fresh,frame,duration,sample,wave,validatePhoto};
})();
if(typeof module!=='undefined')module.exports=Project;
