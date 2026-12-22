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
  if(!match)return '';
  const zh=headings.get(match[2].toLowerCase());
  if(zh)return match[1]+zh;
  // Only compose numbered headings whose noun phrases are all known.
  if(!match[1])return '';
  const relation=match[2].match(/^(.+?) (in|for) (.+)$/i);
  if(!relation)return '';
  const term=phrase=>{
   const mapped=glossary.find(([pattern])=>phrase.match(pattern)?.[0]===phrase);
   return mapped?.[1]||headings.get(phrase.toLowerCase());
  };
  const subjects=relation[1].split(/ and /i).map(term),field=term(relation[3]);
  if(!field||!subjects.every(Boolean))return '';
  return match[1]+(relation[2].toLowerCase()==='in'?field+'中的':'用于'+field+'的')+subjects.join('与');
 }
 // Bind ambiguous engineering terms before translation. Keep system names
 // like Airfoil-GAN intact and leave the surrounding syntax to the model.
 const glossary=[
  [/\blarge language models? \(LLMs?\)/gi,'大语言模型（LLM）'],
  [/\bLLMs?\b(?!\))/g,'大语言模型'],
  [/\bagentic AI\b/gi,'智能体 AI'],
  [/\bengineering design\b/gi,'工程设计'],
  [/\bgenerative artificial intelligence\b/gi,'生成式人工智能'],
  [/\btool invocation\b/gi,'工具调用'],
  [/\bmesh generation\b/gi,'网格生成'],
  [/\bsolver configuration\b/gi,'求解器配置'],
  [/\bpost-processing\b/gi,'后处理'],
  [/\bgenerative models?\b/gi,'生成模型'],
  [/\bprobabilistic inverse design\b/gi,'概率逆向设计'],
  [/\baerodynamic shape design\b/gi,'气动外形设计'],
  [/\baerodynamic design\b/gi,'气动设计'],
  [/\bairfoils?\b(?!-\w)/gi,'翼型'],
  [/\bangle[- ]of[- ]attack\b/gi,'攻角'],
  [/\blift[- ]to[- ]drag(?: ratio)?\b/gi,'升阻比'],
  [/\bflow constraints?\b/gi,'流动约束'],
  [/\bfilm[- ]cooling holes?\b/gi,'气膜冷却孔'],
  [/\btemperature field prediction\b/gi,'温度场预测'],
  [/\bgated recurrent units?\b/gi,'门控循环单元'],
  [/\bunsteady flow features?\b/gi,'非定常流动特征'],
  [/\bunsteady flow\b/gi,'非定常流动'],
  [/\bhigh[- ]pressure turbines?\b/gi,'高压涡轮'],
  [/\bshock interactions?\b/gi,'激波相互作用'],
  [/\bwake evolution\b/gi,'尾迹演化'],
  [/\bGaussian process(?:es)?\b/gi,'高斯过程'],
  [/\bconditional invertible neural networks?\b/gi,'条件可逆神经网络'],
  [/\bgas turbine blades?\b/gi,'燃气轮机叶片'],
  [/\bcompressor blades?\b/gi,'压气机叶片'],
  [/\btransonic single[- ]?rotor compressor case\b/gi,'跨声速单转子压气机算例'],
  [/\btransonic single[- ]?rotor compressor\b/gi,'跨声速单转子压气机'],
  [/\bmeta-prompt-driven optimization agent\b/gi,'元提示驱动的优化智能体'],
  [/\bisentropic efficiency\b/gi,'等熵效率'],
  [/\bmass flow rate\b/gi,'质量流量'],
  [/\btotal pressure ratio\b/gi,'总压比'],
  [/\bprior[- ]guided diffusion models?\b/gi,'先验引导的扩散模型'],
  [/\boperating conditions?\b/gi,'工况']
 ];
 function protect(source){
  if(/XQ\s*\d/i.test(source))return;
  const values=[];
  const token=value=>'XQ'+values.push(value);
  let input=source.replace(/\b([A-Z][a-zA-Z'-]+) et al\./g,(_,name)=>token(name+' 等人'));
  input=input.replace(/\b(?:[A-Za-z][A-Za-z0-9]*-[A-Z]{2,}\d*|[A-Z][a-z]+[A-Z][A-Za-z0-9]+|[a-z][A-Z]{2,}|[A-Z]{2,}\d+[A-Za-z][A-Za-z0-9]*)\b/g,token);
  input=input.replace(/\[[\d, –—-]+\]/g,token);
  for(const [pattern,zh] of glossary){
   if(zh==='大语言模型'&&/\b(?:law|laws|degree|legal)\b/i.test(source)&&!/\b(?:AI|agents?|models?)\b/i.test(source))continue;
   input=input.replace(pattern,()=>token(zh));
  }
  if(!values.length)return;
  input=input.replace(/XQ(\d+) \(([A-Z][A-Z0-9]{1,9}s?)\)/g,(_,id,abbr)=>{
   values[id-1]+='（'+abbr+'）';
   return 'XQ'+id;
  });
  return {input,restore(text){
   // If even one tag was lost, duplicated or invented, do not guess which
   // term it meant. Retry the original, unmodified sentence instead.
   const seen=new Set();
   let valid=true;
   const result=text.replace(/XQ\s*(\d+)/gi,(_,id)=>{
    const i=Number(id)-1;
    if(!values[i]||seen.has(i))valid=false;
    seen.add(i);
    return values[i]||'';
   });
   if(valid&&seen.size===values.length&&!/XQ/i.test(result)){
    return result.replace(/([\u3400-\u9fff，。（）]) +(?=[\u3400-\u9fff，。（）])/g,'$1');
   }
  }};
 }
 // Compare decimal values and percentages, not word order or reference IDs.
 function numbersDiffer(source,zh){
  const values=text=>(text.normalize('NFKC').replace(/−/g,'-').replace(/\s+%/g,'%')
   .match(/[-+]?\d+(?:\.\d+)?%|[-+]?\d+\.\d+/g)||[]).sort().join('|');
  return values(source)!==values(zh);
 }
 async function translate(engine,source,signal){
  const terms=protect(source);
  let text;
  if(terms){
   const candidate=terms.restore(await engine.translate(terms.input,{signal}));
   if(candidate&&!numbersDiffer(source,candidate))text=candidate;
  }
  if(signal.aborted)throw Error('cancelled');
  if(!text&&/\[[\d, –—-]+\]/.test(source)){
   const pieces=[];
   for(const [i,piece] of source.split(/(\[[\d, –—-]+\])/g).entries()){
    if(piece.trim())pieces.push(i%2?piece:await translate(engine,piece.trim(),signal));
   }
   return pieces.join(' ');
  }
  if(!text)text=await engine.translate(source,{signal});
  if(!text?.trim())throw Error('empty');
  return terminology(source,text.trim());
 }
 function terminology(en,zh){
  if(/\bagents?\b/i.test(en)&&!/\b(proxy|surrogate|broker|agency|chemical|reagent)\b/i.test(en)){
   zh=zh.replace(/代理人?(?!模型|变量|服务|商|指标)/g,'智能体');
   if(/\bmulti[- ]agent/i.test(en))zh=zh.replace(/多智能(?!体)/g,'多智能体');
  }
  if(/\bsurrogate models?\b/i.test(en))zh=zh.replace(/(?:代孕|代用|替代)模型/g,'代理模型');
  if(/\bLLMs?\b/.test(en)&&/\b(?:AI|agents?|models?|engineering)\b/i.test(en))zh=zh.replace(/法学硕士/g,'大语言模型');
  if(/\bairfoils?\b/i.test(en))zh=zh.replace(/(?:空对)+机油|空油/g,'翼型');
  if(/\bgenetic algorithms?\b/i.test(en))zh=zh.replace(/基因算法/g,'遗传算法');
  if(/\bparticle swarm optimization \(PSO\)/i.test(en))zh=zh.replace(/粒子群优化）（PSO）/g,'粒子群优化（PSO））');
  if(/\bforward design\b/i.test(en))zh=zh.replace(/前瞻性设计|前向设计/g,'正向设计');
  if(/\bthrough[- ]?flow design\b/i.test(en))zh=zh.replace(/穿流设计|贯流设计/g,'通流设计');
  if(/\bmean[- ]line design\b/i.test(en))zh=zh.replace(/单线设计|平?均线设计/g,'平均线设计');
  if(/\bflow simulations?\b/i.test(en))zh=zh.replace(/流量模拟/g,'流动模拟');
  if(/\bisentropic efficiency\b/i.test(en))zh=zh.replace(/(?:占占单位|占温|占星|等熵性)效率/g,'等熵效率');
  if(/\bmass flow rate\b/i.test(en))zh=zh.replace(/质量流速/g,'质量流量');
  if(/\btotal pressure ratio\b/i.test(en))zh=zh.replace(/总压力比/g,'总压比');
  if(/\btransonic single[- ]?rotor compressor\b/i.test(en))zh=zh.replace(/跨声单旋翼压缩机/g,'跨声速单转子压气机');
  if(/\bmeta-prompt-driven optimization agent\b/i.test(en))zh=zh.replace(/元(?:即兴|提示驱动的)优化剂/g,'元提示驱动的优化智能体');
  for(const [name] of en.matchAll(/\b[A-Z][A-Za-z0-9]+Agent\b/g))zh=zh.replaceAll(name.slice(0,-1)+'特',name);
  if(/\bturbomachinery\b/i.test(en))zh=zh.replace(/\bturbomachinery\b|涡轮机械|涡机(?=气动设计)/gi,'叶轮机械');
  if(/\bthrust-to-weight ratios?\b/i.test(en))zh=zh.replace(/推力重量比|推重重量比/g,'推重比');
  if(/\bblades?\b/i.test(en)&&/\b(?:turbomachinery|turbines?|compressors?|throughflow|aerodynamic)\b/i.test(en)){
   zh=zh.replace(/刀片/g,'叶片');
   if(/\bsweep and bend\b/i.test(en))zh=zh.replace(/(?:扫描|扫转)和弯曲/g,'掠和弯');
  }
  if(/^key\s*words\s*:/i.test(en))zh=zh.replace(/^(?:大键词|关键字|关键词)\s*[:：]\s*/,'关键词：');
  if(/\bvariational auto[- ]?encoders?\b/i.test(en))zh=zh.replace(/变数自动编码器/g,'变分自动编码器');
  return zh.replace(/([\u3400-\u9fff)）])[,;:](?=[\u3400-\u9fff])/g,(s,word)=>word+({',':'，',';':'；',':':'：'})[s[1]])
   .replace(/, *(?=[\u3400-\u9fff])/g,'，').replace(/([\u3400-\u9fff]), *(?=[A-Z])/g,'$1，');
 }
 // Keep equations, URLs, identifiers and bracketed citations out of the model.
 // Split on sentence/clause boundaries to stay within both engines' input limits.
 function chunks(text){
  const parts=[];
  const name=text.match(/^[A-Z][A-Za-z0-9]+Agent:\s+/);
  if(name){parts.push({raw:name[0].trim().slice(0,-1)+'：'});text=text.slice(name[0].length)}
  const protectedText=/(https?:\/\/[^\s]+|[\w.+-]+@[\w.-]+\.\w+|\[[\d, –—-]+\]|\$[^$\n]+\$|\b[\wα-ωΑ-Ω]+(?:\([^)\n]{1,20}\))?\s*[=≤≥≈≠]\s*[-+.\d\wα-ωΑ-Ω]+(?:\s*[+×/*^−-]\s*[\w.α-ωΑ-Ω]+)*|\b10\.\d{4,9}\/\S+)/gi;
  for(const [index,part] of text.split(protectedText).entries()){
   let rest=part.trim();
   if(!rest)continue;
   if(index%2===0&&/^\.(?:\s|$)/.test(rest)&&parts.at(-1)?.raw?.startsWith('[')){
    parts.at(-1).raw+='。';rest=rest.slice(1).trimStart();
    if(!rest)continue;
   }
   if(index%2||!/[a-z]{2}/i.test(rest)){parts.push({raw:rest});continue}
   while(rest){
    let cut=rest.length;
    if(cut>360){
     const prefix=rest.slice(0,360);
     cut=0;
     for(const m of prefix.matchAll(/[.!?] /g)){
      if(!/\b(?:et al|e\.g|i\.e|figs?|eqs?|ref|sec|vs)\.$/i.test(prefix.slice(0,m.index+1)))cut=m.index+1;
     }
     if(!cut)cut=Math.max(prefix.lastIndexOf('; '),prefix.lastIndexOf(', '))+1;
     if(!cut)cut=prefix.lastIndexOf(' ');
     if(cut<1)cut=360;
    }
    parts.push({source:rest.slice(0,cut).trim()});
    rest=rest.slice(cut).trim();
   }
  }
  // Keep the subject and predicate together around an inline reference.
  // Stand-alone or sentence-final references stay outside translation.
  const joined=[];
  for(const part of parts){
   const prev=joined.at(-2),ref=joined.at(-1)?.raw;
   if(prev?.source&&ref&&/^\[[\d, –—-]+\]$/.test(ref)&&part.source?.length>5&&
      prev.source.length+ref.length+part.source.length<358){
    prev.source+=' '+ref+(/^[,;]/.test(part.source)?'':' ')+part.source;
    joined.pop();
   }else joined.push(part);
  }
  return joined;
 }
 return {availability,portable,start,chunks,heading,terminology,translate,protect,numbersDiffer};
})();
