'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const p=require('../AIverse/Studio/project.js');
for(const mode of p.tools)test(mode+' survives save and import',()=>{
  const job=p.fresh(mode);
  assert.deepEqual(p.read(JSON.parse(JSON.stringify(job))),job);
});
test('A file from the web studio can omit mobile-only fields',()=>{
 const file={title:'First story',category:'Storyboard',data:{frames:[{x:20,y:46,seconds:2,art:'b',text:'First shot'}]}};
 const draft=p.read(file);
 assert.equal(draft.data.frames[0].photo,'');
 assert.equal(draft.data.portrait,false);
 assert.equal(draft.data.frames[0].text,'First shot');
});
test('Rejects malformed or oversized projects and unsafe image sources',()=>{
 const image=p.fresh('Animation');
 for(const src of ['file:///etc/hosts','https://invalid/','data:image/jpeg;base64,/9j/" onclick="','data:image/jpeg;base64,/9j/'+('a'.repeat(1800000))]){
   image.data.frames[0].photo=src;assert.throws(()=>p.read(image))
 }
 for(const input of [null,{}, {category:'Games'}, {category:'Music',data:{notes:[[]]}},{category:'Storyboard',data:{frames:[]}},{category:'Animation',data:{frames:Array(49).fill({})}}])assert.throws(()=>p.read(input))
});
test('Imported IDs are ignored and numeric fields are constrained',()=>{
 const x=p.fresh('Animation');x.id='reuse';Object.assign(x.data.frames[0],{x:789,y:-200,seconds:0,art:'__proto__',text:'x'.repeat(200)});
 const item=p.read(x);assert(!item.id);
 assert.deepEqual(item.data.frames[0],{x:100,y:0,seconds:.2,art:'b',text:'x'.repeat(180),photo:''});
});
test('Motion and hold timing follow the sequence',()=>{
 const frames=[p.frame('a',0,100,2),p.frame('c',100,0,1)];
 assert.equal(p.duration({frames}),3);
 assert.equal(p.sample(frames,.5).x,15.625);
 assert.equal(p.sample(frames,1).y,50);
 assert.equal(p.sample(frames,2).art,'c');
 assert.equal(p.sample(frames,3).x,100);
});
test('WAV uses 44.1 kHz PCM and only user-selected notes',()=>{
 const d=p.fresh('Music').data;d.tempo=120;
 const buf=Buffer.from(p.wave(d));assert.equal(buf.readUInt32LE(24),44100);
 assert.equal(buf.toString('ascii',0,4),'RIFF');assert.equal(buf.toString('ascii',8,12),'WAVE');
 assert.equal(buf.length,44+2*44100*2);assert(buf.subarray(44).every(x=>!x));
 d.notes[4][0]=1;const played=Buffer.from(p.wave(d));assert(played.subarray(44).some(Boolean));
});
