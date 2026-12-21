'use strict';
// No document metadata goes on the network. Only the static language pack and
// the manifest may be cached. All inference and decompression run off the UI thread.
const base='assets/bergamot-0.6/',pack=base+'en-zh-v1/';
importScripts(base+'bergamot-translator.js');
let translate;

async function loadPack(){
 const cache=await self.caches?.open('agent-atlas-translation-en-zh-v1').catch(()=>null);
 const manifest=new URL(pack+'manifest.json',self.location).href;
 const response=await cache?.match(manifest).catch(()=>null)||await fetch(manifest);
 if(!response.ok)throw Error('pack');
 const files=await response.json();
 if(files.map(f=>f.key).join()!=='engine,model,lex,src,trg')throw Error('pack');
 if(cache)await cache.put(manifest,Response.json(files)).catch(()=>{});
 const total=files.flatMap(f=>f.files).reduce((n,f)=>n+f.size,0);
 let loaded=0,reported=0;
 async function verify(data,hash){
  const digest=await crypto.subtle.digest('SHA-256',data);
  const actual=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
  if(actual!==hash)throw Error('digest');
 }
 async function part({name,size,hash}){
  if(!/^[a-z]+(-\d\d)?\.bin$/.test(name))throw Error('name');
  const url=new URL(pack+name,self.location).href;
  for(let attempt=0;attempt<2;attempt++){
   let offset=0;
   try{
    const cached=!attempt&&await cache?.match(url).catch(()=>null);
    const response=cached||await fetch(url,{cache:attempt?'reload':'default'});
    if(!response.ok)throw Error('pack');
    const data=new Uint8Array(size);
    const reader=response.body.getReader();
    while(true){
     const {done,value}=await reader.read();
     if(done)break;
     data.set(value,offset);
     offset+=value.length;loaded+=value.length;
     if(loaded-reported>=total/200||loaded===total){
      postMessage({type:'progress',value:loaded/total});
      reported=loaded;
     }
    }
    if(offset!==size)throw Error('size');
    await verify(data,hash);
    if(cache&&!cached)await cache.put(url,new Response(data)).catch(()=>{});
    return data;
   }catch(e){
    loaded-=offset;
    if(attempt)throw e;
    await cache?.delete(url).catch(()=>{});
   }
  }
 }
 async function read({files,sha256}){
  const chunks=[];
  for(let i=0;i<files.length;i+=3){
   chunks.push(...await Promise.all(files.slice(i,i+3).map(part)));
  }
  const stream=new Blob(chunks).stream().pipeThrough(new DecompressionStream('gzip'));
  const raw=await new Response(stream).arrayBuffer();
  await verify(raw,sha256);
  return raw;
 }
 const engine=await read(files[0]);
 const api=await new Promise((resolve,reject)=>{
  const runtime=loadBergamot({wasmBinary:new Uint8Array(engine),print(){},printErr(){},
   onAbort(){reject(Error('wasm'))},onRuntimeInitialized(){queueMicrotask(()=>resolve(runtime))}});
 });
 const parts={};
 for(const file of files.slice(1)){
  const raw=await read(file);
  const mem=new api.AlignedMemory(raw.byteLength,file.key==='model'?256:64);
  mem.getByteArrayView().set(new Uint8Array(raw));
  parts[file.key]=mem;
 }
 const vocab=new api.AlignedMemoryList();
 vocab.push_back(parts.src);vocab.push_back(parts.trg);
 const config=`beam-size: 1
normalize: 1.0
word-penalty: 0
max-length-break: 128
mini-batch-words: 256
workspace: 32
max-length-factor: 2.0
skip-cost: true
cpu-threads: 0
quiet: true
quiet-translation: true
gemm-precision: int8shiftAlphaAll
alignment: soft
`;
 const model=new api.TranslationModel('en','zh-Hans',config,parts.model,parts.lex,vocab,null);
 const service=new api.BlockingService({cacheSize:0});
 return text=>{
  const inputs=new api.VectorString(),options=new api.VectorResponseOptions();
  let results,first;
  try{
   inputs.push_back(text);
   options.push_back({qualityScores:false,alignment:false,html:false});
   results=service.translate(model,inputs,options);
   first=results.get(0);
   return first.getTranslatedText();
  }finally{
   first?.delete();results?.delete();options.delete();inputs.delete();
  }
 };
}
self.onmessage=({data})=>{
 try{postMessage({type:'result',id:data.id,text:translate(data.text)})}
 catch{postMessage({type:'failed',id:data.id})}
};
loadPack().then(fn=>{translate=fn;postMessage({type:'ready'})},()=>postMessage({type:'error'}));
