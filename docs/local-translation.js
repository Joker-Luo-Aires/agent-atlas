'use strict';
// The only two engines run on the reader's device. Never send text to a remote API.
const localTranslation=(()=>{
 const pair={sourceLanguage:'en',targetLanguage:'zh'};
 const portable=()=>!!(globalThis.Worker&&globalThis.WebAssembly&&globalThis.DecompressionStream&&globalThis.crypto?.subtle);
 async function availability(){
  try{return await globalThis.Translator.availability(pair)}
  catch{return 'unavailable'}
 }
 function bundled(progress,signal){
  return new Promise((resolve,reject)=>{
   const worker=new Worker('translation-worker.js?v=1');
   let id=0,stopped=false,timer;
   const pending=new Map();
   function fail(){
    if(stopped)return;
    stopped=true;
    clearTimeout(timer);
    worker.terminate();
    const error=Error('translation-worker');
    reject(error);
    for(const job of pending.values())job.reject(error);
    pending.clear();
   }
   function timeout(){clearTimeout(timer);timer=setTimeout(fail,90000)}
   signal.addEventListener('abort',fail,{once:true});
   worker.onerror=worker.onmessageerror=fail;
   worker.onmessage=({data})=>{
    if(stopped)return;
    clearTimeout(timer);
    if(data.type==='progress'){progress(data.value);timeout();return}
    if(data.type==='error')return fail();
    if(data.type==='ready'){
     resolve({translate(text){
      return new Promise((resolve,reject)=>{
       if(stopped)return reject(Error('stopped'));
       pending.set(++id,{resolve,reject});
       timeout();
       worker.postMessage({id,text});
      });
     }});
     return;
    }
    const job=pending.get(data.id);
    if(!job)return;
    pending.delete(data.id);
    if(data.type==='result')job.resolve(data.text);
    else job.reject(Error('sentence'));
   };
   timeout();
  });
 }
 async function start(kind,progress,signal){
  if(signal.aborted)throw Error('cancelled');
  if(kind==='pack')return bundled(progress,signal);
  // Keep create() in the original click handler when a language pack is needed.
  const translator=await globalThis.Translator.create({...pair,signal,monitor(m){
   m.addEventListener('downloadprogress',e=>progress(e.loaded));
  }});
  const destroy=()=>translator.destroy?.();
  if(signal.aborted){destroy();throw Error('cancelled')}
  signal.addEventListener('abort',destroy,{once:true});
  return translator;
 }
 // A single word such as "Abstract" is ambiguous to a general-purpose
 // translator. Match whole headings only, retaining section numbers.
 const headings=new Map(Object.entries({
  abstract:'摘要',introduction:'引言',background:'研究背景',motivation:'研究动机',
  'related work':'相关工作','related works':'相关工作','literature review':'文献综述',
  methodology:'研究方法',method:'方法',methods:'方法','materials and methods':'材料与方法',
  experiments:'实验',experiment:'实验','experimental setup':'实验设置',evaluation:'评估',
  'experimental results':'实验结果',results:'结果',discussion:'讨论','results and discussion':'结果与讨论',
  'ablation study':'消融实验','ablation studies':'消融实验','case study':'案例研究',
  conclusion:'结论',conclusions:'结论',limitations:'局限性','future work':'未来工作',
  acknowledgements:'致谢',acknowledgments:'致谢',references:'参考文献',appendix:'附录'
 }));
 function heading(text){
  const match=text.match(/^((?:(?:\d+(?:\.\d+)*|[IVX]+)\.?\s+)?)([a-z ]+?)[:.]?$/i);
  const zh=match&&headings.get(match[2].toLowerCase());
  return zh?match[1]+zh:'';
 }
 function terminology(en,zh){
  if(/\bagents?\b/i.test(en)&&!/\b(proxy|surrogate|broker|agency|chemical|reagent)\b/i.test(en)){
   zh=zh.replace(/代理人?(?!模型|变量|服务|商|指标)/g,'智能体');
   if(/\bmulti[- ]agent/i.test(en))zh=zh.replace(/多智能(?!体)/g,'多智能体');
  }
  if(/\bsurrogate models?\b/i.test(en))zh=zh.replace(/(?:代用|替代)模型/g,'代理模型');
  return zh.replace(/([\u3400-\u9fff])[,;:](?=[\u3400-\u9fff])/g,(s,word)=>word+({',':'，',';':'；',':':'：'})[s[1]]);
 }
 // Keep equations, URLs, identifiers and bracketed citations out of the model.
 // Split on sentence/clause boundaries to stay within both engines' input limits.
 function chunks(text){
  const parts=[];
  const protectedText=/(https?:\/\/[^\s]+|[\w.+-]+@[\w.-]+\.\w+|\[[\d, –—-]+\]|\$[^$\n]+\$|\b[\wα-ωΑ-Ω]+(?:\([^)\n]{1,20}\))?\s*[=≤≥≈≠]\s*[-+.\d\wα-ωΑ-Ω]+(?:\s*[+×/*^−-]\s*[\w.α-ωΑ-Ω]+)*|\b10\.\d{4,9}\/\S+)/gi;
  for(const [index,part] of text.split(protectedText).entries()){
   let rest=part.trim();
   if(!rest)continue;
   if(index%2||!/[a-z]{2}/i.test(rest)){parts.push({raw:rest});continue}
   while(rest){
    let cut=rest.length;
    if(cut>360){
     const prefix=rest.slice(0,360);
     cut=Math.max(prefix.lastIndexOf('. '),prefix.lastIndexOf('? '),prefix.lastIndexOf('! '))+1;
     if(cut<100)cut=Math.max(prefix.lastIndexOf('; '),prefix.lastIndexOf(', '))+1;
     if(cut<100)cut=prefix.lastIndexOf(' ');
     if(cut<1)cut=360;
    }
    parts.push({source:rest.slice(0,cut).trim()});
    rest=rest.slice(cut).trim();
   }
  }
  return parts;
 }
 return {availability,portable,start,chunks,heading,terminology};
})();
