'use strict';
// The owner explicitly enables writes. Credentials live in memory for this page only.
const shelfSync=(()=>{
 const owner='Joker-Luo-Aires',account=233383916;
 const repo=owner+'/agent-atlas';
 const branch='bookshelf';
 const api='https://api.github.com';
 const file='/repos/'+repo+'/contents/shelf.json';
 const publicLink='https://github.com/'+repo+'/blob/'+branch+'/shelf.json';
 const createLink='https://github.com/settings/personal-access-tokens/new?name=Agent%20Atlas&target_name='+owner+'&contents=write';
 const storageKey='shelf-changes-v1';
 let credential='',busy=false,dirty=false,generation=0,last='',error='',timer;
 const raw='https://raw.githubusercontent.com/'+repo+'/'+branch+'/shelf.json';
 const remoteKey='shelf-public-v1';
 let remote={},lastPull=0,loaded=false,source='',checking=false,writingUntil=0;
 const epoch='1970-01-01T00:00:00.000Z';
 let local={};
 const valid=(id,v)=>/^[a-z0-9-]+$/.test(id)&&v&&(v.state===null||states.includes(v.state))&&typeof v.updated==='string'&&Number.isFinite(Date.parse(v.updated));
 function readChanges(){
  try{
   const entries=Object.entries(JSON.parse(read(storageKey,'{}')));
   return Object.fromEntries(entries.filter(([id,v])=>valid(id,v)&&index.get(id)?.level))
  }catch{return {}}
 }
 function storeLocal(){
  save(storageKey,JSON.stringify(local));
  save('shelf',JSON.stringify([...shelf]));
 }
 function update(id){
  const stamp=Math.max(Date.now(),(Date.parse(local[id]?.updated)||0)+1);
  local[id]={state:shelf.get(id)||null,updated:new Date(stamp).toISOString()};
  const stored=save(storageKey,JSON.stringify(local));
  if(stored)save('shelf',JSON.stringify([...shelf]));
  if(!credential&&!busy)return stored;
  dirty=true;
  if(!credential)return stored;
  showState();
  clearTimeout(timer);
  timer=setTimeout(()=>run(),850);
  return stored;
 }
 function feedback(id){
  const text=shelf.get(id)||'已移除';
  return credential?text+' · 正在同步':text+' · 已存本机，可在书架发布';
 }
 function changes(){
  const {books}=merge(remote);
  return Object.entries(books).filter(([id,v])=>index.get(id)?.level&&v.state!==(remote[id]?.state??null))
 }
 function banner(){
  const n=changes().length;
  const state=error||(busy?'正在同步…':credential?(dirty?'正在保存…':'已开启自动同步'):n?'本机有 '+n+' 项未发布':source==='unavailable'?'暂时无法读取公开书架，可稍后刷新':source==='cache'?'已显示上次保存的书架':source==='site'?'已载入站点书架':loaded?'公开书架':'正在读取公开书架…');
  return `<div class="shelf-strip"><span role="status">${ic(credential?'refresh-cw':'globe',18)}${esc(state)}
   ${!n&&last?`<small>${esc(last)}</small>`:''}</span><div>
   ${credential?`<button class="btn" data-act="sync-stop">断开</button><button class="btn primary" data-act="sync-now" ${busy?'disabled':''}>立即同步</button>`:
   `${n?'<button class="btn primary" data-act="sync-publish">发布到公开书架</button>':''}
   ${iconBtn('sync-pull','refresh-cw','刷新书架',17,checking?'disabled':'')}
   ${iconBtn('sync-manage','ellipsis','书架选项',17)}`}</div></div>`
 }
 function showState(){
  const el=$('.shelf-strip');
  if(el)el.outerHTML=banner()
 }
 function manage(){
  popup('书架选项',`<div class="standards">
  <h3>跨设备查看</h3><p>已发布的收藏与进度在任意浏览器都能查看。书签更改先存本机，只有站主可以发布。笔记始终留在当前浏览器。</p>
  <div class="actions">${ext(publicLink,'公开记录','btn')}<button class="btn" data-act="share-shelf">复制本机书架链接</button></div>
  <h3>站主管理</h3><p>发布时可在 GitHub 确认一批更改。频繁整理时也可以选择仅本页有效的自动写入。</p>
  <button data-act="sync-connect" class="btn">设置自动写入</button></div>`)
 }
 function publish(){
  const all=changes();
  if(!all.length)return toast('没有待发布的改动');
  const batch=all.slice(0,30);
  const body='Agent Atlas v1\n'+batch.map(([id,v])=>[id,v.state||'移除',Date.parse(v.updated)].join(' ')).join('\n');
  const query=new URLSearchParams({title:'[Agent Atlas] 更新公开书架',body});
popup('发布到公开书架',`<p>将公开以下 ${batch.length} 项改动。${all.length>batch.length?'其余改动可在本批生效后继续发布。':''}笔记不会上传。</p>
   <ul class="publish-list">${batch.map(([id,v])=>`<li>${esc(index.get(id).zh)}<b>${v.state||'移除'}</b></li>`).join('')}</ul>
   <p>请用站主账号 ${owner} 在 GitHub 点「Create」提交预填的公开 Issue。系统会自动更新书架并关闭该记录。其他浏览器通常在几分钟内可见。</p>
   <div class="actions">${ext('https://github.com/'+repo+'/issues/new?'+query,'去 GitHub 确认','btn primary')}<button class="btn" data-act="close-panel">返回</button></div>`)
  writingUntil=Date.now()+300000;
 }
 function connect(){
  if(!(location.hostname==='joker-luo-aires.github.io'&&location.protocol==='https:'&&location.pathname.startsWith('/agent-atlas/'))&&!['127.0.0.1','localhost'].includes(location.hostname)){
   return popup('连接 GitHub','<p>为保护令牌，请在 Agent Atlas 的正式站点连接。</p>'+ext('https://joker-luo-aires.github.io/agent-atlas/#shelf','前往书架','btn'))
  }
  popup('连接 GitHub · 自动同步',`<div class="standards sync-form">
  <p>仅限 ${owner}。将合并本机和云端书架，之后自动同步收藏、阅读状态和移除操作。同一篇论文按最近修改时间合并。</p>
  <p class="notice"><b>书架完全公开。</b>论文编号、进度和更新时间会写入本仓库的 ${branch} 分支，移除后仍会保留 Git 历史。</p>
  <ol><li>${ext(createLink,'在 GitHub 创建细粒度令牌')}，选择短有效期。</li>
  <li>在 <b>Only select repositories</b> 只选 <b>agent-atlas</b>。将 <b>Contents</b> 设为 <b>Read and write</b>，保留默认的 Metadata，无需其他权限。</li>
  <li>点击 Generate token，将令牌粘贴到下方。令牌有仓库内容写权限，请妥善保管。</li></ol>
  <label>GitHub 细粒度令牌<input id="sync-key" type="password" spellcheck="false" autocomplete="off" autocapitalize="none" placeholder="github_pat_…"></label>
  <p>令牌只在当前页面内存中使用，仅发往 GitHub API。刷新、关页或断开后需重新输入。切勿发到聊天或提交到仓库。</p>
  <button class="btn primary" data-act="sync-start">连接并同步公开书架</button>
  <div role="status" class="paper-status"></div></div>`)
 }
 async function request(path,token,payload){
  const headers={Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'};
  if(token)headers.Authorization='Bearer '+token;
  const opts={cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',headers,signal:AbortSignal.timeout(18000)};
  if(payload){
   headers['Content-Type']='application/json';
   opts.method='PUT';opts.body=JSON.stringify(payload)
  }
  const res=await fetch(api+path,opts);
  if(!res.ok)throw Object.assign(new Error('GitHub API'),{status:res.status});
  return res.json();
 }
 const decode=body=>JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(body),c=>c.charCodeAt(0))));
 const encode=body=>{
  const bytes=new TextEncoder().encode(JSON.stringify(body,null,2)+'\n');
  return btoa(Array.from(bytes,b=>String.fromCharCode(b)).join(''))
 };
 function checked(data){
  if(data?.version!==1||!data.books||Array.isArray(data.books)||typeof data.books!=='object')throw {status:'format'};
  for(const [id,entry] of Object.entries(data.books))if(!valid(id,entry))throw {status:'format'};
  return data.books
 }
 function parse(fileData){
  try{
   if(!fileData.sha)throw Error();
   return checked(decode(fileData.content))
  }catch{throw {status:'format'}}
 }
 // Never let an older Pages build or CDN edge undo a newer published update.
 function receive(books,where){
  for(const [id,v] of Object.entries(books)){
   if(!remote[id]||Date.parse(remote[id].updated)<=Date.parse(v.updated))remote[id]={state:v.state,updated:v.updated}
  }
  source=where;
  loaded=true;
  if(where!=='cache'){
   try{localStorage.setItem('atlas-'+remoteKey,JSON.stringify({version:1,books:remote}))}catch{}
  }
  apply(merge(remote).books);
  showState()
 }
 async function pull(manual=false){
  if(checking||busy||credential)return;
  checking=true;showState();
  let latest=false;
  const get=async(url,where)=>{
   try{
    const res=await fetch(url,{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout?.(8000)});
    if(!res.ok)return;
    const books=checked(await res.json());
    if(busy||credential)return;
    if(where==='raw')latest=true;
    receive(books,latest?'raw':where)
   }catch{/* Keep the last valid snapshot and any local edits. */}
  };
  await Promise.all([get('data/shelf.json','site'),get(raw+'?v='+Math.floor(Date.now()/60000),'raw')]);
  if(!loaded)source='unavailable';
  if(latest&&!changes().length)writingUntil=0;
  lastPull=Date.now();checking=false;showState();
  if(manual)toast(latest?'书架已刷新':loaded?'正在显示可用的书架记录':'暂时无法刷新，请稍后再试')
 }
 function merge(remote){
  const books={...remote};
  let changed=false;
  for(const [id,entry] of Object.entries(local)){
   const existing=remote[id];
   if(!existing&&entry.state===null)continue;
   // Legacy bookmarks have no reliable timestamp. Keep the more advanced state,
   // but never revive an explicit removal from another computer.
   const legacy=entry.updated===epoch;
   if(existing&&(legacy?(!existing.state||states.indexOf(existing.state)>=states.indexOf(entry.state)):Date.parse(existing.updated)>=Date.parse(entry.updated)))continue;
   books[id]=legacy?{state:entry.state,updated:new Date().toISOString()}:entry;
   changed=true;
  }
  return {books,changed}
 }
 function apply(books){
  const prev=JSON.stringify([...shelf]);
  const current=shelf.get(s.id);
  for(const [id,v] of Object.entries(books)){
   if(!index.get(id)?.level)continue;
   if(local[id]&&Date.parse(v.updated)<Date.parse(local[id].updated))continue;
   local[id]={state:v.state,updated:v.updated};
   if(v.state)shelf.set(id,v.state);else shelf.delete(id)
  }
  if(JSON.stringify(local)!==read(storageKey,'{}'))storeLocal();
  if(prev===JSON.stringify([...shelf]))return;
  renderContent();
  if(paper.open&&index.get(s.id)?.level&&current!==shelf.get(s.id)){
   const scroll=paper.scrollTop;
   detail(index.get(s.id));paper.scrollTop=scroll
  }
 }
 const messages={
  401:'令牌无效或已过期，请重新连接',
  403:'自动写入未获授权，改动已留在本机',
  404:'无法读取书架，请核对仓库权限和分支',
  409:'其他设备也在更新，请稍后重试',
  422:'写入冲突或权限不足，请核对后重试',
  429:'GitHub 请求过多，请稍后重试',
  owner:'请使用仓库所有者的细粒度令牌',
  format:'云端文件格式异常，已停止写入'
 };
 async function run(candidate='',silent=false){
  if(busy)return;
  const token=candidate||credential;
  if(!token)return pull(true);
  const session=generation;
  const cancelled=()=>generation!==session;
  busy=true;error='';showState();
  try{
   if(candidate){
    const user=await request('/user',candidate);
    if(user.id!==account)throw {status:'owner'};
    if(cancelled())return
   }
   for(let attempt=0;attempt<3;attempt++){
    const snapshot=await request(file+'?ref='+branch,token);
    if(cancelled())return;
    const server=parse(snapshot);
    const {books,changed}=merge(server);
    if(token)dirty=false;
    if(token&&changed){
     try{
      await request(file,token,{branch,message:'Sync reading shelf',sha:snapshot.sha,content:encode({version:1,books})});
     }catch(err){
      if([409,422].includes(err.status)&&attempt<2&&!cancelled())continue;
      throw err
     }
    }
    if(cancelled())return;
    if(candidate)credential=candidate;
    receive(books,'raw');
    last='同步于 '+new Date().toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'});
    lastPull=Date.now();
    if(!silent&&candidate)toast('已开启本页自动同步');
    break
   }
  }catch(err){
   if(cancelled())return;
   if([401,403].includes(err.status))credential='';
   last='';
   error=messages[err.status]||'同步失败，已保留本机记录，请检查网络后重试';
   if(!silent||isShelf())toast(error);
  }finally{
   busy=false;showState();
   if(credential&&dirty&&!error&&!cancelled())setTimeout(()=>{if(credential&&!cancelled()&&dirty)run()},500)
  }
 }
 function act(action){
  if(action==='sync-manage')return manage();
  if(action==='sync-publish')return publish();
  if(action==='sync-connect')return connect();
  if(action==='sync-start'){
   if(busy)return notify('正在读取书架，请稍后再连接');
   const input=$('#sync-key'),token=input.value.trim();
   if(!/^github_pat_[\w]+$/.test(token))return notify('请输入有效的 GitHub 细粒度令牌');
   input.value='';closePanel();return run(token)
  }
  if(action==='sync-stop'){
   generation++;credential='';clearTimeout(timer);last='';error='';dirty=false;
   showState();toast('已断开连接，本机书架已保留');return
  }
  if(action==='sync-pull'){error='';return pull(true)}
  if(action==='sync-now')return run();
 }
 function start(){
  local=readChanges();
  // The timestamped changes are authoritative even when the secondary cache failed.
  for(const [id,entry] of Object.entries(local)){
   if(entry.state)shelf.set(id,entry.state);else shelf.delete(id);
  }
  for(const [id,state] of shelf)if(!local[id])local[id]={state,updated:epoch};
  try{
   const cache=checked(JSON.parse(read(remoteKey,'null')));
   remote=cache;source='cache';loaded=true;
   for(const [id,v] of Object.entries(merge(cache).books)){
    if(index.get(id)?.level){
     local[id]=v;
     if(v.state)shelf.set(id,v.state);else shelf.delete(id)
    }
   }
  }catch{}
  panel.addEventListener('close',()=>{if($('#sync-key'))$('#sync-key').value=''});
  const refresh=(force=false)=>{
   if(document.hidden||busy)return;
   if(credential){if((force||Date.now()-lastPull>=120000)&&(!dirty||error))run()}
   else if(force||Date.now()-lastPull>=(writingUntil>Date.now()?15000:110000))pull()
  };
  refresh(true);
  window.addEventListener('focus',()=>refresh(writingUntil>Date.now()||Date.now()-lastPull>=15000));
  window.addEventListener('online',()=>refresh(true));
  window.addEventListener('storage',event=>{
   if(event.key==='atlas-'+storageKey)apply(readChanges())
  });
  setInterval(()=>refresh(),15000)
 }
 return {start,act,update,banner,feedback}
})();
const {start:startSync,act:syncAction,update:queueShelf,banner:shelfBanner}=shelfSync;
