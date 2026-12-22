'use strict';
// Lay out horizontal PDF.js text runs in viewport points, not PDF stream order.
// Save normalized line rectangles, so that a paragraph survives zoom and resize.
const pdfParagraphs=(()=>{
 function rowsOf(content,{width,height,transform:[a,b,c,d,e,f]}){
  const runs=[];
  for(const item of content.items){
   const text=item.str?.replace(/\u00ad/g,'').replace(/\s+/g,' ').trim();
   if(!text)continue;
   const [u,v,,,px,py]=item.transform;
   const dx=a*u+c*v,dy=b*u+d*v;
   if(Math.abs(dy)>Math.abs(dx)*.45)continue; // vertical watermarks
   const x=a*px+c*py+e,y=b*px+d*py+f,scale=Math.hypot(a,b);
   const h=Math.max(1,scale*item.height||Math.hypot(dx,dy)),end=x+scale*item.width;
   if(end<0||x>width||y<0||y>height+h)continue;
   runs.push({x,y,end,h,text});
  }
  runs.sort((l,r)=>l.y-r.y||l.x-r.x);
  const rows=[];
  for(const run of runs){
   const row=rows.at(-1);
   if(!row||run.y-row.y>Math.max(run.h,row.h)*.49)rows.push({y:run.y,h:run.h,runs:[run]});
   else{
    row.runs.push(run);
    row.h=Math.max(run.h,row.h);
   }
  }
  return rows.map(row=>row.runs.sort((l,r)=>l.x-r.x));
 }
 function line(parts){
  let text='',end=-Infinity,y=0,h=0;
  for(const run of parts){
   if(run.end<=end+.3&&text.endsWith(run.text))continue;
   if(text&&run.x-end>run.h*.12&&!/^[.,:;!?)]/.test(run.text))text+=' ';
   text+=run.text;
   if(run.h>h){h=run.h;y=run.y}
   end=Math.max(end,run.end);
  }
  return {text,x:parts[0].x,end,y,h};
 }
 function columns(rows,width){
  // Look for a repeated central gutter between substantial runs of prose.
  // Full-width titles, figures and captions divide the page into bands.
  const halves=rows.map(row=>{
   const i=row.findIndex((r,i)=>i>0&&r.x>=width*.47&&r.x<width*.60&&row[i-1].end<=width*.53&&
    r.x-row[i-1].end>Math.max(r.h*1.05,width*.013));
   return i<0?[line(row)]:[line(row.slice(0,i)),line(row.slice(i))];
  });
  const prose=l=>l.end-l.x>width*.21&&/[a-z]{3}/i.test(l.text);
  const left=halves.flat().filter(l=>l.end<width*.525&&l.x<width*.28&&prose(l));
  const right=halves.flat().filter(l=>l.x>=width*.48&&l.x<width*.59&&prose(l));
  if(Math.min(left.length,right.length)<3)return [rows.map(line)];
  const gutter=right.map(l=>l.x).sort((a,b)=>a-b)[Math.floor(right.length*.2)];
  const bands=[];
  let l=[],r=[],spanning=[];
  function flush(){
   if(l.length)bands.push(l);
   if(r.length)bands.push(r);
   l=[];r=[];
  }
  for(const row of rows){
   // The gutter is now known. A short equation may start well inside the
   // right column, beyond the search window used for detecting the gutter.
   const split=row.findIndex((run,i)=>i>0&&run.x>=gutter-width*.007&&
    row[i-1].end<=gutter&&run.x-row[i-1].end>Math.max(5,width*.011));
   const pair=split<0?[line(row)]:[line(row.slice(0,split)),line(row.slice(split))];
   for(const run of pair){
    if(run.x<gutter-width*.025&&run.end>gutter+width*.005){
     flush();spanning.push(run);
    }else{
     if(spanning.length){bands.push(spanning);spanning=[]}
     (run.x<gutter-width*.025?l:r).push(run);
    }
   }
  }
  if(spanning.length)bands.push(spanning);
  flush();
  return bands;
 }
 function kindOf({text,h},typical){
  // Require a label and a real identifier. "algorithms, such as ..." can
  // start a wrapped line in a sentence, not an Algorithm S caption.
  const label=text.match(/^(?:fig(?:ure)?|table|algorithm|scheme)\b\.?\s*(\S+)/i)?.[1];
  if(label&&/^(?:[A-Z]?\d+(?:[.-]\d+)*|[IVXLCDM]+|[A-Z])(?:[.:()—–]|$)/.test(label))return 'caption';
  const letters=(text.match(/[a-z]/gi)||[]).length;
  const math=(text.match(/[=∑∫∇±×≥≤→∞∈√∥≈∏⊂∂^{}]/g)||[]).length;
  const numbers=(text.match(/\d+(\.\d+)?/g)||[]).length;
  if(!/[a-z]{2}/i.test(text)||numbers>=4&&letters<numbers*3&&!text.includes('[')||math&&letters<12||
      /^(?:\d+,\s*otherwise[.,]?|[A-Z]{1,2})$/.test(text)||
      /^(https?:|arXiv:|[\w.-]+@)/i.test(text))return 'literal';
  if(text.length<130&&(h>typical*1.14||/^(?:abstract|references|acknowledg[e]?ments?|introduction|conclusion[s]?|related work)$/i.test(text)||
    /^\d{1,2}(?:\.\d{1,2})+\.?\s+[A-Z][^.!?;]*[a-zA-Z)]$/.test(text)&&text.length<96||
    text.length<48&&/^(?:\d+(?:\.\d+)*\.?|[IVX]+\.)\s+[A-Z][^.!?,:-]+$/.test(text)))return 'heading';
  return 'body';
 }
 function parse(content,viewport,page){
  const {width,height}=viewport,results=[];
  const rows=rowsOf(content,viewport);
  const sizes=rows.flat().filter(r=>r.text.length>14).map(r=>r.h).sort((a,b)=>a-b);
  const typical=sizes[Math.floor(sizes.length/2)]||10;
  for(const band of columns(rows,width)){
   let prev,block;
   for(const l of band){
    const {x,end,y,h,text}=l;
    if((y<height*.13||y>height*.9)&&/^\d{1,4}$/.test(text))continue;
    if((page>1&&y<height*.079&&h<=typical*1.01)||(y<height*.11&&/\s\d{1,3}$/.test(text)&&h<=typical))continue;
    // A reference can wrap onto its own line. Keep it with the sentence,
    // and do not break after an author's "et al." or a figure abbreviation.
    const citation=block?.kind==='body'&&/^\[[\d, –—-]+\][.,;]?$/.test(text)&&!/[.!?]$/.test(prev.text);
    const kind=citation?'body':kindOf(l,typical);
    const rect={x:x/width,y:(y-h*.86)/height,w:(end-x)/width,h:h*1.12/height};
    const stop=prev&&/[.?!:]["”)\]]?$/.test(prev.text)&&!/\b(?:et al|e\.g|i\.e|figs?|eqs?|ref|sec|vs)\.$/i.test(prev.text);
    const title=page===1&&kind==='heading'&&y<height*.2&&h>typical*1.14;
    const join=prev&&y-prev.y<Math.max(prev.h,h)*(title?2.1:1.77)&&
     (block.kind===kind||block.kind==='caption'&&kind==='body'&&!stop)&&
     (kind==='literal'||kind==='heading'&&h>typical*1.14&&Math.abs(h-prev.h)<1||
       kind==='body'&&h/prev.h<1.17&&prev.h/h<1.17&&
        !(stop&&(prev.end-end<-h*2||x>prev.x+h*.75||block.text.length>260||prev.text.length<32))&&
        !/^(?:[•▪●]|\d+\. )/.test(text));
    if(join){
     if(kind==='literal')block.text+='\n'+text;
     else if(/[a-z]-$/.test(block.text)&&/^[a-z]/.test(text)){
      const keep=/\b(?:non|pre|post|multi|inter|intra|self|cross|fine|zero|few|high|low|real|long|short|large|well|end|code|test|task|text|data|goal|time|state|model|domain|closed|open|history|agent|language|tool)-$/i.test(block.text);
      block.text=(keep?block.text:block.text.slice(0,-1))+text;
     }else block.text+=' '+text;
     block.rects.push(rect);
    }else{
     block={kind,text,rects:[rect]};
     results.push(block);
    }
    prev=l;
   }
  }
  // Merge rows of numeric tables with intervening model labels. Preserve the
  // original text for search and use the rendered region for the translation.
  const compact=[];
  for(const [i,block] of results.entries()){
   const prev=compact.at(-1),next=results[i+1];
   const numeric=b=>b?.kind==='literal'&&/\d+\.\d+.*\d+\.\d+.*\d+\.\d+/.test(b.text);
   const header=numeric(next)&&block.kind==='body'&&block.text.length<260&&
    block.rects[0].h<=next.rects[0].h*1.05&&Math.abs(next.rects[0].y-block.rects.at(-1).y)<.025;
   const table=numeric(block)||header||(prev?.table&&numeric(next)&&block.text.length<64);
   if(table&&prev?.table&&Math.abs(block.rects[0].y-prev.rects.at(-1).y)<.05){
    prev.text+='\n'+block.text;
    prev.rects.push(...block.rects);
    continue;
   }
   if(table){block.kind='literal';block.table=true}
   if(block.kind==='literal'&&(table||/[=∑∫∇±×≥≤→∞∈√∥≈∏⊂∂^{}]/.test(block.text)))block.figure=true;
   compact.push(block);
  }
  return compact;
 }
 // Reflow only a clear continuation between two matching body paragraphs.
 // Shift the shorter fragment across the page break, never an entire block.
 // Keep the original page text and its PDF selection rectangles untouched.
 function continuation(before,after){
  if(!(before?.length>1&&after?.length>1))return;
  const a=before.at(-1),b=after[0];
  if(a.kind!=='body'||b.kind!=='body'||!/[a-z],?$/.test(a.text)||!/^[a-z]{2,}\b/.test(b.text))return;
  const end=a.rects.at(-1),start=b.rects[0];
  if(end.y<.72||start.y>.2||Math.abs(end.h/start.h-1)>.1||Math.abs(end.w-start.w)>.14)return;
  const boundary=/[.!?] (?=[A-Z])/g;
  const split=Array.from(a.text.matchAll(boundary)).at(-1);
  const left=split?split.index+2:0,right=b.text.search(boundary);
  if(right<0&&!b.text.endsWith('.'))return;
  const head=b.text.slice(0,right<0?b.text.length:right+1);
  const tail=a.text.slice(left);
  if(head.length+tail.length>350||!/[a-z]{3}/i.test(tail))return;
  if(right>=0&&(!left||head.length<=tail.length)){
   return [a.text+' '+head,b.text.slice(right+2)];
  }
  if(left)return [a.text.slice(0,left-1),tail+' '+b.text];
 }
 return {parse,continuation};
})();
