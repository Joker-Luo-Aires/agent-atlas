'use strict';

// Personal collections use their own local key. Only paper IDs enter the regular reader.
const {topicButton,showTopics,topicReturn}=(()=>{
 const key='atlas-topics',limit=48;
 function readTopics(){
  const rows=JSON.parse(localStorage.getItem(key)??'[]');
  if(!Array.isArray(rows)||!rows.every(row=>Array.isArray(row)&&row.length===2&&
   typeof row[0]==='string'&&row[0].trim()&&row[0].length<=limit&&
   Array.isArray(row[1])&&row[1].every(id=>typeof id==='string')))throw Error();
  const topics=new Map(rows);
  if(topics.size!==rows.length)throw Error();
  return topics;
 }
 function label(id){
  let n=0;
  try{for(const ids of readTopics().values())if(ids.includes(id))n++}catch{}
  return ic('folder-open',16)+(n?'专题 · '+n:'加入专题');
 }
 function topicButton(p){
  return p.level?`<button class="btn" data-topic-paper="${esc(p.id)}" aria-haspopup="dialog">${label(p.id)}</button>`:'';
 }
 function badge(){
  const b=paper.querySelector('[data-topic-paper]');
  if(b)b.innerHTML=label(b.dataset.topicPaper);
 }
 function position(){
  const open=[...panel.querySelectorAll('details[data-topic][open]')].map(el=>el.dataset.topic);
  return {open,top:panel.scrollTop};
 }
 function topicReturn(){
  if(!panel.open||!panel.querySelector('[data-topic-list]'))return;
  const state=position(),active=document.activeElement?.closest('[data-open]');
  const id=active?.dataset.id,name=active?.closest('details')?.dataset.topic;
  return ()=>{
   draw(null,state);
   const group=[...panel.querySelectorAll('details[open]')].find(el=>el.dataset.topic===name);
   if(group)[...group.querySelectorAll('[data-open]')].find(a=>a.dataset.id===id)?.focus({preventScroll:true});
  };
 }
 function collection(name,ids,open){
  const rows=ids.map(id=>index.get(id)).filter(p=>p?.level);
  return `<details class="queue" data-topic="${esc(name)}" ${open?'open':''}>
   <summary><b>${esc(name)}</b> · ${rows.length} 篇</summary>
   ${rows.map(p=>`<section>
    ${quickRow(p)}<button class="icon-btn" data-topic-remove="${esc(p.id)}" title="从这个专题移除" aria-label="从专题移除 ${esc(p.zh||p.title)}">${ic('x',17)}</button>
   </section>`).join('')}
   ${!ids.length?'<p>在论文详情中点「加入专题」即可添加论文。</p><button class="soft-link" data-topic-delete>删除空专题</button>':''}
   ${ids.length>rows.length?'<p>有论文暂未收录，已保留本机记录。</p>':''}
  </details>`;
 }
 function showTopics(){draw(null)}
 function draw(p,state){
  let topics;
  try{topics=readTopics()}catch{
   popup('我的专题','<p role="alert">无法读取本机专题。请检查浏览器存储权限与数据，原有记录已保留。</p>');
   return;
  }
  const rows=[...topics].map(([name,ids],i)=>p?
   `<label class="pin-row"><input type="checkbox" data-topic="${esc(name)}" ${ids.includes(p.id)?'checked':''}>
    <span>${esc(name)}</span><small>${ids.length} 篇</small></label>`:
   collection(name,ids,state?state.open.includes(name):i===0));
  popup(p?'加入专题':'我的专题',`<section class="standards" ${p?'data-topic-editor':'data-topic-list'}>
   ${p?`<b>${esc(p.zh||p.title)}</b><p>可勾选多个专题，修改自动保存在本机。</p>`:'<p>专题仅保存在当前浏览器，与公开书架分开。可在论文详情中加入多个专题。</p>'}
   <form class="actions">
    <input class="spot-input" aria-label="新专题名称" autocomplete="off" maxlength="${limit}" placeholder="新专题，如流体仿真">
    <button class="btn primary" type="submit">${ic('plus',16)}${p?'新建并加入':'新建'}</button>
   </form>
   ${rows.join('')||'<p>还没有专题，输入名称即可新建。</p>'}
   ${p?'<div class="actions"><button class="btn" data-act="close-panel">完成</button></div>':''}
  </section>`);
  const root=panel.querySelector('[data-topic-list],[data-topic-editor]');
  const form=root.querySelector('form'),input=form.querySelector('input');
  if(state)panel.scrollTop=state.top;
  else if(!topics.size)input.focus();
  function change(name,action,id){
   const pos=position();
   try{
    // Re-read on each action so editing a different topic in another tab is safe.
    const current=readTopics(),ids=current.get(name);
    if(action==='create'){
     if(ids){input.focus();return notify('已有同名专题')}
     current.set(name,p?[p.id]:[]);
     pos.open.push(name);
    }else if(!ids||(action==='delete'&&ids.length)){
     draw(p,pos);return notify('专题已在其他页面更改，列表已刷新');
    }else if(action==='delete')current.delete(name);
    else if(action==='add'){if(!ids.includes(id))ids.unshift(id)}
    else current.set(name,ids.filter(item=>item!==id));
    localStorage.setItem(key,JSON.stringify([...current]));
   }catch{return notify('本机专题保存失败，请检查存储权限和剩余空间')}
   badge();
   draw(p,pos);
   const row=[...panel.querySelectorAll('[data-topic]')].find(el=>el.dataset.topic===name);
   const next=row?.querySelector('summary')||row||panel.querySelector('form input');
   next?.focus({preventScroll:action!=='create'});
   notify(({create:p?'已新建并加入专题':'已新建专题',add:'已加入专题',remove:'已从专题移除',delete:'已删除空专题'})[action]);
  }
  form.onsubmit=e=>{
   e.preventDefault();
   const name=input.value.trim();
   if(!name||name.length>limit){input.focus();return notify('请输入 1 至 48 个字的专题名称')}
   change(name,'create');
  };
  root.onchange=e=>{
   const box=e.target;
   if(!box.matches('input[data-topic]'))return;
   change(box.dataset.topic,box.checked?'add':'remove',p.id);
   if(box.isConnected)box.checked=!box.checked;
  };
  root.onclick=e=>{
   const button=e.target.closest('[data-topic-remove],[data-topic-delete]');
   if(button)change(button.closest('details').dataset.topic,button.hasAttribute('data-topic-delete')?'delete':'remove',button.dataset.topicRemove);
  };
 }
 document.addEventListener('click',e=>{
  const b=e.target.closest('[data-topic-paper]');
  if(b&&index.get(b.dataset.topicPaper)?.level)draw(index.get(b.dataset.topicPaper));
 });
 return {topicButton,showTopics,topicReturn};
})();
