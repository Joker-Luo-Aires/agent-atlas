'use strict';
// Reading prompts are editorial exercises. Keep reported measurements in the cited paper records.
const guides={
 general:{
  lead:'模型怎样根据外界反馈改变行动？',
  method:'画一条任务轨迹，标出目标、可见状态、动作、返回值和停止条件。先看单步，再看失败经验如何跨任务复用。',
  test:'给每种方法相同的工具、模型、调用次数和时间。记录成功率之外，也记录每次成功消耗的资源。',
  pitfall:'角色数量不能解释收益。把多角色换成等预算的单角色重试，检查差距还剩多少。',
  pair:['react','selfrefine','reflexion'],prompt:'修改下一步、修改当前答案、修改下一次尝试，有什么区别？',
  takeaway:'ReAct 读取环境观察后选择动作，Self-Refine 根据反馈修改同一份输出，Reflexion 则把经验留给后续试验。设计工程循环时，先决定反馈来自哪里，再决定它应当保留多久。',
  quiz:[
   ['agent95','智能体边界','把对话模型接上工具后，还要看哪些行为？','看它能否感知环境变化、主动推进目标、与其他参与者交互，并在授权范围内决定下一步。列出一个由它自主选择动作的例子。'],
   ['react','环境反馈','为什么完整的推理文字仍不足以核验一次检索？','文字只能记录模型的判断。还应保存实际工具请求、返回内容和后续动作，检查结论是否利用了真实返回。'],
   ['rag','检索增强','检索到了正确的标准条文，答案就有依据了吗？','还要核对条文版本和适用工况，逐句检查答案有没有被引用段落支持，尤其是单位、容差和例外条件。'],
   ['matter','公平基线','多智能体比单智能体多做了五次尝试，如何比较？','固定总调用或成本预算，允许单智能体在同样的额度内重试。分别报告任务成功率、总成本和失败分布。']
  ]
 },
 design:{
  lead:'怎样证明是智能体做出了更好的设计决策？',
  method:'画出设计变量、硬约束和目标函数。为每一步注明提出候选的人或模型、筛选规则，以及最终验收者。',
  test:'固定生成器、初始样本和高保真预算。每次仿真后记录最佳可行设计，同时报告几何失败和约束超限。',
  pitfall:'预测准确、命中给定目标、优化后真实提升是三个不同问题。每一个都需要自己的对照与误差定义。',
  pair:['airfoil','caragents','turboagent'],prompt:'翼型、车身和压气机的性能证据各来自哪里？',
  takeaway:'翼型案例里人会确认方案和目标，车身案例需要区分形状检索、快速预测与气动求解，压气机案例还要分辨目标命中与代理误差。建议分别记录决策权、验证工具和仿真次数。',
  quiz:[
   ['turboagent','代理误差','预测效率和 CFD 的误差很小，为什么仍可能没有命中设计目标？','预测对照的是候选的实际表现，目标命中对照的是需求。两者可分别算预测值减 CFD 值、CFD 值减目标值。'],
   ['airfoil','目标漂移','优化过程中改变了目标，原来的最优值还能直接作比较吗？','需要把初始方案和最终方案放回同一目标、同一约束、同一工况重算。记录人工改动的时点和动机。'],
   ['caragents','几何与气动','两份车身网格都通过质量检查，可以断定哪辆车阻力更小吗？','网格检查只说明离散质量符合相应阈值。还要在一致的来流、湍流模型和收敛标准下比较阻力系数。'],
   ['physdesign','仿真预算','一套系统更早交付了结果，怎样确认它也节约计算？','同时记录墙钟时间、并行资源、失败求解和总仿真次数。比较同等预算下已独立验证的最佳可行性能。']
  ]
 },
 sim:{
  lead:'从可执行的 CAD 或仿真文件，到可信的物理结果，还差哪些检查？',
  method:'沿需求、几何、网格、材料与边界条件、求解、后处理逐层追踪。保留每轮输入文件、日志和修复前后的差异。',
  test:'明确什么算通过。分别检查程序能否运行、求解是否收敛、守恒误差和关键物理量是否满足独立参考。',
  pitfall:'某些流程一次调用只能完成网格步骤。若不给足最少工具次数，失败可能由接口设计造成。',
  pair:['foam2','harness','opengpt'],prompt:'多智能体、可执行工具和教程检索，谁带来了收益？',
  takeaway:'先核对基准和通过定义。Foam-Agent 2.0 把流程封装为工具，单智能体基线揭示调用上限的影响，检索辅助研究则提供配置样例。三篇结果的条件不同，适合比较实验设计，不能按通过率直接排序。',
  quiz:[
   ['spada','可执行约束','装配代码通过了自己生成的全部测试，还缺什么？','再用独立于生成器的验收测试检查尺寸、同心、接触和间隙。避免代码与自编测试共享同一个理解错误。'],
   ['cadfea','整体验收','十项约束通过了九项，整个装配体就通过了吗？','若要求全部硬约束满足，整体验收仍失败。分别记录单项通过比例与所有硬约束同时满足的样本比例。'],
   ['harness','工具预算','调用上限从一次增至两次，通过率骤升，先检查什么？','先检查完成任务所需的最短工具链。若网格与求解必须分两次执行，一次额度本身就限制了可达结果。'],
   ['foam2','物理验证','求解器正常退出，如何进一步判断结果可信？','核对边界条件与单位、残差和守恒误差、网格独立性，以及基准解或实验值。按物理任务设定可接受偏差。']
  ]
 },
 industry:{
  lead:'有了专用模型，智能体在哪一步还能提高诊断质量？',
  method:'从原始时序到数据切分、预处理、模型选择、解释和决策逐项记录。特别标出系统在预测时实际能看见的数据。',
  test:'保留独立专家、独立语言模型和组合系统，在相同样本上统计正确建议的采纳率、错误建议的拒绝率和最终误差。',
  pitfall:'工具运行成功与预测值足够准确各有一套指标。相关变量也可能只是故障的下游症状。',
  pair:['phm','specialist'],prompt:'工具调用成功后，为什么最终判断仍会变差？',
  takeaway:'PHMForge 追踪工具选择与整项任务完成情况，另一项研究检查组合判断是否超过独立诊断器。读前者时拆分调用和估计精度，读后者时回到同一批样本，统计哪些正确建议被放弃。',
  quiz:[
   ['tss','时间泄漏','随机切分后预测很好，为什么上线效果可能更差？','相邻时间窗口可能重叠，归一化也可能使用未来统计量。按时间切分，只用训练段拟合预处理，必要时隔离相邻窗口。'],
   ['phm','首次通过率','首次完成全部步骤能说明剩余寿命误差够小吗？','先查评分是否包含精度阈值。把流程通过率和剩余寿命的绝对误差分开看，并明确样本和工况。'],
   ['specialist','专家仲裁','明确仲裁比独立专家准确率低，应追查哪两类错误？','一类是放弃正确建议，另一类是接受错误建议。保留智能体初判、专家建议与最终答案，按同一样本做配对分析。'],
   ['tracebench','根因分析','最早出现波动的传感器一定对应故障源吗？','采样延迟和系统耦合都会改变观察顺序。可结合已知因果结构、受控干预和反事实试验检查归因。']
  ]
 },
 science:{
  lead:'自动科研流程怎样交付可复核的新发现？',
  method:'从研究问题倒推文献证据，再从每张结果图追溯到实验脚本、参数、随机种子和原始日志。',
  test:'核对所有分支和失败记录。用独立评审、未见实验或反事实任务，检查结果是否真的来自实验反馈。',
  pitfall:'论文写作流畅、程序能运行、投稿获评和结论成立分属不同环节，不能互相替代。',
  pair:['scientist','scientist2','ai-nature'],prompt:'三个版本如何改变实验和评审流程？',
  takeaway:'第一版沿着代码模板做实验，第二版增加实验树和图像反馈。Nature 论文综合讨论这两种设置，也交代了投稿前的人为筛选。第二版与期刊论文中的同一次研讨会评审，只能算一组证据。',
  quiz:[
   ['paperqa','证据追踪','综述里一条性能结论最少要追溯到哪里？','回到对应论文的具体版本、表格或段落，记录任务、数据切分、指标、对照和数值。只留论文题名会丢失条件。'],
   ['scientist','实验审计','如何从一张自动生成的图检查它是否对应实验？','从图表脚本查读取的文件和字段，追踪到命令、参数及日志，再抽一个点复算，检查标签、单位与聚合。'],
   ['scientist2','搜索偏差','实验树只公布最好分支会遗漏什么？','需要知道探索过多少分支、如何选出最佳以及失败成本。用未参与选择的数据重新评估，避免选择偏差。'],
   ['newton','反事实任务','在一个改写过物理规律的环境中测试有什么价值？','常识答案不再必然正确。检查系统有没有主动实验、根据观测更新假设，并对新条件做出正确预测。']
  ]
 },
 other:{
  lead:'从模拟车间走到真实产线，哪些决定需要独立把关？',
  method:'把自然语言任务映射到设备、资源占用、动作前提和故障恢复。沿着每一次状态变化追踪指令和回执。',
  test:'在仿真、硬件在环和现场分阶段验证。检查资源冲突、超时、拒绝执行、联锁触发与人工接管。',
  pitfall:'模拟环境中的任务成功率只说明该环境下的表现。执行权限、异常恢复和现场安全仍需要独立验收。',
  pair:['auto-manuf','plc','faultcontrol'],prompt:'任务分配、程序正确性和动作安全各凭什么验收？',
  takeaway:'制造资源协作研究观察流程完成，PLC 研究把要求写成可验证的规格，控制研究把动作交给独立校验器。迁移到产线时，逐层写明输入状态、拒绝条件和接管者。',
  quiz:[
   ['auto-manuf','工序长度','两道工序全成功，能推断更多工序表现一样好吗？','工序增加会引入累积误差与资源冲突。按工序长度分层，追踪失败首次出现的位置和可恢复性。'],
   ['twin','数字孪生','设备被占用但孪生状态仍空闲，调度前要检查什么？','核对状态来源、时间戳和确认回执。对未知或过期状态暂停派工，等资源重新确认。'],
   ['plc','形式化验证','程序通过形式化规格检验，是否就覆盖了所有异常？','验证只覆盖已表达的规格和假设。需审查遗漏的异常输入、执行时序与设备故障，并安排独立场景测试。'],
   ['faultcontrol','安全联锁','智能体提出超出允许范围的控制动作，谁来处理？','由独立的约束检查与联锁机制在执行前拦截，保留拒绝记录，并切换到已验证的安全策略或人工接管。']
  ]
 }
};
function renderPaths(){
 const [area,title,desc,steps]=routes.find(r=>r[0]===s.route)||routes[0];
 const g=guides[area];
 const done=id=>states.indexOf(shelf.get(id))>=2;
 const count=steps.filter(([id])=>done(id)).length;
 const next=steps.find(([id])=>!done(id));
 const visited=localArray('mastered');
 $('#content').innerHTML=`<section class="learning" style="--tone:${areaTone[area]}">
 <div class="tracks">${routes.map(([id])=>filterBtn('route',id,ic(areas[id][1],17)+areas[id][0],area===id)).join('')}</div>
 <div class="lesson"><h2>${g.lead}</h2><p>${desc}</p>
 <div class="lesson-points">${[["route","阅读思路",g.method],["microscope","如何验证",g.test],["lightbulb","常见误区",g.pitfall]].map(([icon,label,copy])=>`<div><h3>${ic(icon,18)}${label}</h3><p>${copy}</p></div>`).join('')}</div>
 <div class="actions"><button class="btn primary" data-open ${withId(next?.[0]||steps[0][0])}>${ic('book-open',16)}${count===0?'开始阅读':next?'继续阅读':'重新阅读'}</button>
 <button class="btn" data-act="pair" data-area="${area}">${ic('scale',16)}专题对读</button>
 <button class="btn" data-act="quiz" data-area="${area}">${ic('graduation-cap',16)}概念自测 · ${g.quiz.filter(([id])=>visited.includes(id)).length}/4</button>
 <a class="soft-link" href="#map?node=${area}">方向图谱 ${ic('arrow-right',15)}</a></div></div>
 <div class="lesson-title"><h2>${title}</h2><div>已读 ${count} / ${steps.length} <progress value="${count}" max="${steps.length}"></progress></div></div>
 ${steps.map(([id,name,q],i)=>`<div class="step"><div class="step-title"><strong class="${done(id)?'done':''}">${done(id)?ic('check',17):String(i+1).padStart(2,'0')}</strong><h3>${name}</h3></div><p>${q}</p>${card(index.get(id))}</div>`).join('')}</section>`;
}
function quiz(area,num=0){
 const g=guides[area], [id,topic,question,answer]=g.quiz[num],p=index.get(id);
 const mastered=localArray('mastered');
 popup('概念自测 · '+areas[area][0],`<div class="quiz" data-area="${area}" data-num="${num}">
 <div class="quiz-dots">${g.quiz.map(([k],i)=>`<button class="${i===num?'chosen':''}" data-act="quiz-goto" data-num="${i}" aria-label="第 ${i+1} 题">${mastered.includes(k)?ic('check',15):i+1}</button>`).join('')}</div>
 <small>第 ${num+1} / 4 题 · ${topic}</small><h2>${question}</h2>
 <button class="btn primary" data-act="reveal">查看参考答案</button>
 <div class="answer" hidden><p>${answer}</p>${quickRow(p)}
 <div class="actions"><button class="btn" data-act="again">需要复习</button><button class="btn primary" data-act="master">已掌握 ${ic('check',16)}</button></div></div>
 <small>自评记录仅保存在此浏览器。</small></div>`);
}
function nextQuestion(num,area,passed){
 const g=guides[area];
 const id=g.quiz[num][0],reviewed=localArray('mastered').filter(x=>x!==id);
 if(passed)reviewed.push(id);
 save('mastered',JSON.stringify(reviewed));
 if(s.view==='paths')renderPaths();
 if(num<3)return quiz(area,num+1);
 const missing=g.quiz.findIndex(([k])=>!reviewed.includes(k));
 popup('本组自测',`<div class="quiz"><h2>已掌握 ${g.quiz.filter(([k])=>reviewed.includes(k)).length} / 4 个概念</h2>
 ${g.quiz.map(([key,label])=>`<p>${reviewed.includes(key)?'✓ 已掌握':'○ 再复习'} · ${label}</p>`).join('')}
 <div class="actions"><button class="btn" data-act="quiz" data-area="${area}" data-num="${Math.max(missing,0)}">${missing<0?'再练一次':'回到待复习题'}</button>
 <button class="btn primary" data-act="close-panel">完成</button></div></div>`);
}
function evidenceUrl(p){
 const d=p.detail;
 if(d.anchor)return (d.url||'https://arxiv.org/html/'+p.arxiv)+'#'+d.anchor;
 return p.arxiv?'https://arxiv.org/pdf/'+p.arxiv+(d.page?'#page='+d.page:''):src(p);
}
function studyData(p){
 const {anchor,source,chart}=p.detail;
 const figure=chart?`<figure class="study"><figcaption>${esc(chart.title)}</figcaption>
 ${chart.rows.map(([label,n])=>`<div class="measure"><span>${esc(label)}</span><div><i style="width:${n}%"></i></div><b>${n}%</b></div>`).join('')}
 <small>${esc(chart.caption)} 数值由论文作者报告，横轴为 0–100%。</small></figure>`:'';
 const sourceLink=evidenceUrl(p);
 return figure+`<div class="refs evidence">${ic('book-open',15)}${esc(source)} ${pdfEvidence(p,sourceLink,anchor||p.detail.page?'定位原文':'打开公开稿')}</div>`;
}
function sizeReader(){
 const scale=Number(read('size','16'));
 paper.style.setProperty('--reading-size',Math.min(21,Math.max(14,scale))+'px');
}
function readerTools(p){
 return `${iconBtn('smaller','minus','减小字号',16)}<span>Aa</span>${iconBtn('larger','plus','增大字号',16)}
 ${iconBtn('write','notebook-text','跳到本机笔记',18)}${compareButton(p)}`;
}
function notesBox(){
 return `<div class="notes"><label for="my-note"><b>${ic('notebook-text',17)}阅读笔记</b><small>仅存此浏览器</small></label>
 <textarea id="my-note" rows="4" maxlength="16000" placeholder="研究问题、关键证据、值得尝试的实验…" spellcheck="false"></textarea>
 ${noteTools('note-status')}</div>`;
}
function noteTools(status){
 return `<div class="note-links" hidden></div><div class="note-tools"><small role="status" id="${status}"></small><button data-act="note-export" class="soft-link">${ic('download',14)}导出 Markdown</button></div>
 <div class="note-recovery" hidden>
 <small></small><textarea readonly rows="3" aria-label="本机已保存版本" placeholder="本机版本为空"></textarea>
 <div class="actions"><button class="soft-link" data-note="merge">合并保存</button><button class="soft-link" data-note="retry">重试保存</button><button class="soft-link" data-note="discard">放弃草稿</button></div></div>`;
}
// Keep unresolved drafts per tab, independent of both dialogs and the shared saved copy.
const noteDrafts=new Map(),draftKey='atlas-note-drafts-v1';
try{
 for(const [id,d] of JSON.parse(sessionStorage.getItem(draftKey)||'[]')){
  if(typeof d?.text==='string'&&typeof d.base==='string')noteDrafts.set(id,d);
 }
}catch{/* Browser storage can be unavailable. In-memory drafts still survive navigation. */}
function warnDrafts(e){
 if(noteDrafts.size){e.preventDefault();e.returnValue=true}
}
if(noteDrafts.size)window.addEventListener('beforeunload',warnDrafts);
function keepDraft(id,draft){
 if(draft)noteDrafts.set(id,draft);else noteDrafts.delete(id);
 if(noteDrafts.size)window.addEventListener('beforeunload',warnDrafts);
 else window.removeEventListener('beforeunload',warnDrafts);
 try{
  if(noteDrafts.size)sessionStorage.setItem(draftKey,JSON.stringify([...noteDrafts]));
  else sessionStorage.removeItem(draftKey);
 }catch{/* The open tab still has the draft and can export it. */}
}
function storedNote(id){
 try{return localStorage.getItem('atlas-note-'+id)??''}
 catch{return null}
}
const savedNote=id=>storedNote(id)??noteDrafts.get(id)?.base??'';
const noteEditors=id=>[...document.querySelectorAll('[data-note-id]')].filter(el=>el.dataset.noteId===id);
function paintNote(id,message,remote=false){
 const stored=storedNote(id),saved=stored??noteDrafts.get(id)?.base??'';
 if(noteDrafts.get(id)?.text===stored)keepDraft(id,null);
 const draft=noteDrafts.get(id),conflict=draft&&draft.base!==saved;
 const text=draft?.text??saved;
 for(const editor of noteEditors(id)){
  const box=editor.parentElement,recovery=box.querySelector('.note-recovery');
  const status=box.querySelector('[role=status]');
  // Never replace a live selection, cursor or input-method composition.
  if(editor.composing||remote&&!draft&&document.activeElement===editor&&document.hasFocus()&&editor.value!==text){
   editor.deferred=true;
   status.textContent='其他标签页有更新，继续输入将保留两版';
   continue;
  }
  editor.deferred=false;
  if(editor.value!==text)editor.value=text;
  pdfReader.noteLinks(editor);
  editor.noteBase=draft?.base??saved;
  status.textContent=draft?(conflict?'有两个版本，尚未合并':'未保存，请重试或导出'):message||(editor.id==='my-note'?'输入时自动保存':'仅存此浏览器');
  recovery.hidden=!draft;
  if(!draft)continue;
  const other=recovery.querySelector('textarea'),merge=recovery.querySelector('[data-note=merge]');
  other.hidden=!conflict;
  other.value=saved;
  merge.hidden=!conflict||!saved||!text;
  merge.disabled=(saved+'\n\n'+text).length>editor.maxLength;
  recovery.querySelector('[data-note=retry]').textContent=conflict?'只保存草稿版':'重试保存';
  recovery.querySelector('small').textContent=conflict?
   '上方是本页草稿，下方是本机版本。'+(merge.disabled?'合并超过字数限制，请先导出。':'导出将保留两版。'):
   '草稿暂留此页，关闭标签页前请导出。';
 }
 refreshNotebook(id);
}
function saveNote(id,text,base){
 const draft={text,base};
 keepDraft(id,draft);
 // Serialize the read/check/write across tabs when Web Locks are available.
 // Skip superseded keystrokes, but never silently replace a newer saved note.
 function commit(){
  if(noteDrafts.get(id)!==draft)return;
  try{
   const key='atlas-note-'+id,current=localStorage.getItem(key)??'';
   if(current!==text&&current===base)localStorage.setItem(key,text);
  }catch{/* Retain both versions and offer retry/export below. */}
  paintNote(id,'已保存到本机');
 }
 if(navigator.locks)navigator.locks.request('atlas-note-'+id,commit).catch(commit);
 else commit();
}
function bindNote(p,editor=$('#my-note')){
 if(!editor)return;
 const id=p.id,box=editor.parentElement;
 editor.dataset.noteId=id;
 paintNote(id);
 editor.onblur=()=>{
  if(editor.deferred&&!editor.composing&&!noteDrafts.has(id))paintNote(id,'已同步其他标签页的修改');
 };
 editor.addEventListener('compositionstart',()=>{editor.composing=true});
 editor.addEventListener('compositionend',()=>{
  editor.composing=false;
  saveNote(id,editor.value,editor.noteBase);
 });
 editor.oninput=e=>{
  if(e.isComposing||editor.composing){
   keepDraft(id,{text:editor.value,base:editor.noteBase});
   return;
  }
  saveNote(id,editor.value,editor.noteBase);
 };
 // The PDF dialog handles clicks locally, without document-level delegation.
 box.querySelector('[data-act=note-export]').onclick=e=>{
  e.stopPropagation();exportRows([p],'notes');
 };
 box.querySelector('.note-recovery').onclick=e=>{
  const action=e.target.closest('[data-note]')?.dataset.note;
  if(!action)return;
  if(action==='discard'){
   keepDraft(id,null);paintNote(id,'已放弃本页草稿');return;
  }
  const other=box.querySelector('.note-recovery textarea').value;
  saveNote(id,action==='merge'?other+'\n\n'+editor.value:editor.value,other);
 };
}
globalThis.addEventListener?.('storage',e=>{
 if(!index.size)return;
 if(e.key===null||e.key==='atlas-compare')updateComparison();
 if(e.key===null){
  for(const el of document.querySelectorAll('[data-note-id]'))paintNote(el.dataset.noteId,'',true);
  refreshNotebook();
 }else if(e.key.startsWith('atlas-note-'))paintNote(e.key.slice('atlas-note-'.length),'已同步其他标签页的修改',true);
});
function quickRow(p,excerpt=''){
 return `<a class="quick-row" href="${esc(link({id:p.id}))}" data-open ${withId(p.id)}>
 <span><b>${esc(p.zh)}</b><small>${esc(excerpt||p.title)}</small></span>${ranks(p)}</a>`;
}
function readingNav(p){
 const rows=s.view==='paths'?(routes.find(r=>r[0]===s.route)||routes[0])[3].map(([id])=>index.get(id)):libPage()||isShelf()?results():[];
 const i=rows.indexOf(p);
 if(i<0||rows.length<2)return '';
 const neighbor=(x,label)=>rows[x]?`<button class="soft-link" data-open ${withId(rows[x].id)} title="${esc(rows[x].zh)}">${x<i?ic('chevron-left',16):''}${label}${x>i?ic('chevron-right',16):''}</button>`:'<span></span>';
 return `<div class="reading-nav">${neighbor(i-1,'上一篇')}<small>${s.view==='paths'?'阅读路线':'当前结果'} · ${i+1} / ${rows.length}</small>${neighbor(i+1,'下一篇')}</div>`;
}
function rememberPaper(p){
 const ids=localArray('recent').filter(id=>id!==p.id);
 save('recent',JSON.stringify([p.id,...ids.slice(0,39)]));
}
const recent=()=>localArray('recent').map(id=>index.get(id)).filter(p=>p?.level);
const annotated=()=>lib.filter(p=>noteDrafts.has(p.id)||savedNote(p.id).trim());
function refreshNotebook(id){
 const count=$('#note-count');
 if(count){
  if(!count.ids||!id)count.ids=new Set(annotated().map(p=>p.id));
  else if(index.get(id)?.level&&(noteDrafts.has(id)||savedNote(id).trim()))count.ids.add(id);
  else count.ids.delete(id);
  count.textContent=count.ids.size;
 }
 if(panel.open&&panel.querySelector('.notebook'))notePanel();
}
function notebookLink(){
 return `<div class="shelf-extra"><button class="soft-link" data-act="history">${ic('history',16)}最近阅读</button>
 <button class="soft-link" data-act="topics">${ic('folder-open',16)}我的专题</button>
 <button class="soft-link" data-act="notes">${ic('notebook-text',16)}我的笔记 · <span id="note-count">${annotated().length}</span></button></div>`;
}
function historyPanel(){
 const rows=recent();
 popup('最近阅读',`<p>仅记录本机最近打开的 40 篇正式论文。打开论文不会自动变更阅读进度。</p>
 ${rows.map(p=>quickRow(p)).join('')||'<p>还没有阅读记录。</p>'}
 ${rows.length?'<button class="btn" data-act="clear-recent">清空浏览记录</button>':''}`);
}
function notePanel(){
 const rows=annotated();
 const label=`${ic('download',15)}导出 Markdown · ${rows.length} 篇`;
 const open=panel.open&&panel.querySelector('.notebook');
 const button=open&&panel.querySelector('[data-act=all-notes]');
 if(button&&rows.length)button.innerHTML=label;
 else popup('我的笔记',`<p class="notebook">仅保存在此浏览器。导出的 Markdown 含论文信息、链接与笔记。</p>
 ${typeof notebookActions==='function'?notebookActions():''}
 ${rows.length?`<button class="btn primary" data-act="all-notes">${label}</button>
 <input type="search" class="spot-input" placeholder="搜索笔记或论文题名" aria-label="搜索笔记"><div class="note-list"></div>`:'<p>在论文详情中点笔记图标即可开始记录，无需先收藏。</p>'}`);
 if(!rows.length)return;
 const input=panel.querySelector('.spot-input');
 input.oninput=()=>{
  const q=normalize(input.value);
  $('.note-list').innerHTML=rows.filter(p=>normalize([noteDrafts.get(p.id)?.text,savedNote(p.id),p.title,p.zh].join(' ')).includes(q))
   .map(p=>quickRow(p,noteDrafts.has(p.id)?'本页草稿 · '+noteDrafts.get(p.id).text:savedNote(p.id))).join('')||'<p>没有匹配的笔记。</p>';
 };
 input.oninput();
}
function saveFile(name,body,mime='text/plain'){
 const url=URL.createObjectURL(new Blob([body],{type:mime+';charset=utf-8'}));
 const a=document.createElement('a');a.download=name;a.href=url;a.click();
 setTimeout(()=>URL.revokeObjectURL(url),15000);
}
function ris(p){
 // RIS uses CPAPER for an individual conference paper and CONF for the proceedings.
 const type={preprint:'UNPB',journal:'JOUR',conference:'CPAPER',track:'CPAPER'}[kind(p)]||'GEN';
 const [first,last]=p.pages?.split(/\s*[-–—]+\s*/)||[];
 const aid=arxivId(p);
 const rows=[['TY',type],['TI',p.title],...p.authors.map(a=>['AU',groupAuthor(a)?a+',':a]),['PY',p.date.slice(0,4)],
  ['DA',p.date.length>4&&p.date.replaceAll('-','/')],[type==='JOUR'?'JO':type==='UNPB'?'DB':'T2',p.venue],
  ['VL',p.volume],['IS',p.issue],['SP',first],['EP',last],['C7',p.articleNumber],['DO',p.doi],['UR',src(p)],
  ...(p.tags||[]).map(tag=>['KW',tag])];
 if(aid)rows.push(type==='UNPB'?['AN','arXiv:'+aid]:['L3','https://arxiv.org/abs/'+aid]);
 return rows.filter(([,v])=>v).map(([key,v])=>key+'  - '+String(v).replace(/[\r\n]+/g,' ')).join('\r\n')+'\r\nER  - \r\n';
}
function markdownTable(header,rows){
 const line=values=>'| '+values.map(v=>String(v).replaceAll('|','\\|').replace(/[\r\n]+/g,' ')).join(' | ')+' |';
 return [header,header.map(()=>'---'),...rows].map(line).join('\n');
}
function sourceLinks(p){
 const aid=arxivId(p),formal=formalUrl(p);
 const doi=p.doi&&'https://doi.org/'+p.doi;
 const links=[];
 if(formal&&formal!==doi)links.push('[出版页](<'+formal+'>)');
 if(doi)links.push('['+(kind(p)==='preprint'?'存档 DOI ':'DOI ')+p.doi+'](<'+doi+'>)');
 if(aid)links.push('[arXiv '+aid+'](https://arxiv.org/abs/'+aid+')');
 return links.join(' · ');
}
function toMarkdown(p,note){
 const d=p.detail,a=p.level&&articles[p.id];
 const lines=['## '+(p.zh||p.title),p.zh?p.title:'',p.authors.join(', ')+' · '+p.venue+' · '+p.date+imprint(p),sourceLinks(p)];
 if(!p.level)lines.push('雷达候选，发表版本与研究内容尚待核实。');
 if(note){
  const draft=noteDrafts.get(p.id),saved=savedNote(p.id);
  lines.push(p.summary,'### 我的笔记',draft?.text??saved);
  if(draft&&draft.text!==saved&&(saved||draft.base!==saved))lines.push('### 本机已保存版本',saved||'（空）');
 }
 else if(a){
  const basis=a.basis==='全文'?'公开全文':a.en?'摘要':'题录';
  const survey=p.type==='综述';
  lines.push('### 中文导读 · 据'+basis+'整理（AI 辅助）',a.problem,
   (survey?'**梳理范围** ':'**研究方法** ')+(a.method||p.summary),
   a.finding&&(survey?'**主要观点** ':'**主要发现** ')+a.finding,
   a.limit?'**结论边界** '+a.limit:a.check&&'**复核要点** '+a.check,
   a.url&&'摘要来源 · ['+a.source+'](<'+a.url+'>)');
  const e=a.evidence;
  if(e)lines.push('### '+e.title+' · 作者报告的数据',e.setup,markdownTable(e.columns,e.rows),e.analysis,e.caution,
   e.links.map(([label,url])=>'['+label+'](<'+url+'>)').join(' · '));
 }else lines.push(p.summary);
 if(!note&&d){
  lines.push(d.question,d.steps.join(' → '),...d.sections.map(([head,body])=>'### '+head+'\n\n'+body));
  if(d.chart)lines.push('### '+d.chart.title+' · 作者报告的数据',...d.chart.rows.map(([key,value])=>key+' · '+value+'%'),d.chart.caption);
  lines.push(d.source,'[定位原文](<'+evidenceUrl(p)+'>)');
 }else if(!note&&p.notes)lines.push('### 重要解读',...p.notes,p.basis);
 return lines.filter(Boolean).join('\n\n');
}
function exportRows(rows,format){
 if(!rows.length)return;
 const out=rows.map(p=>format==='bib'?bib(p):format==='ris'?ris(p):toMarkdown(p,format==='notes'));
 const name=format==='notes'?'Agent-Atlas-notes':rows.length===1&&rows[0].level?'Agent-Atlas-'+rows[0].id:'Agent-Atlas-'+rows.length;
 saveFile(name+'.'+(format==='notes'?'md':format),format==='ris'?out.join('\r\n'):out.join('\n\n')+'\n');
}
function exportPanel(){
 popup('导出检索结果',`<p>共 ${results().length} 篇，包含当前条件下的所有分页。Markdown 含现有中文导读，不含个人笔记。正式引用前请核对作者、卷期和页码。</p>
 <div class="actions">${['BibTeX','RIS','Markdown'].map((name,i)=>`<button class="btn" data-act="download" data-type="${['bib','ris','md'][i]}">${ic('download',16)}${name}</button>`).join('')}</div>`);
}
function chosenPapers(){
 return [...new Set(localArray('compare'))].map(k=>index.get(k)).filter(p=>p?.level).slice(0,3);
}
function compareLabel(active){
 return active?ic('check',16)+'已选':ic('scale',16)+'对读';
}
function compareButton(p,label=false){
 const active=chosenPapers().includes(p);
 const action=active?'从对读移除':'加入论文对读';
 if(label)return `<button class="compare-entry" data-act="compare-toggle" ${withId(p.id)} aria-pressed="${active}" aria-label="${action}" title="${action}">${compareLabel(active)}</button>`;
 return iconBtn('compare-toggle','scale',action,17,`${withId(p.id)} aria-pressed="${active}"`);
}
function updateComparison(){
 const box=$('#compare-bar');
 const rows=chosenPapers();
 box.hidden=!rows.length;
 box.innerHTML=`<button data-act="compare" title="打开论文对读" aria-label="打开论文对读，已选 ${rows.length} 篇">${ic('scale',17)}<span>对读</span> ${rows.length}/3</button>${iconBtn('clear-compare','x','清空对读',15)}`;
 const changed=panel.open&&panel.querySelector('.compare-changed');
 if(changed){
  const picks=[...panel.querySelectorAll('.picked [data-id]')];
  changed.hidden=picks.length===rows.length&&picks.every((el,i)=>el.dataset.id===rows[i].id);
  for(const pick of picks)pick.disabled=!changed.hidden;
 }
 document.querySelectorAll('[data-act="compare-toggle"]').forEach(btn=>{
  if(btn.closest('.picked'))return;
  const active=rows.some(p=>p.id===btn.dataset.id);
  if(btn.classList.contains('compare-entry')&&btn.getAttribute('aria-pressed')!==String(active)){
   btn.innerHTML=compareLabel(active);
  }
  btn.setAttribute('aria-pressed',String(active));
  btn.title=active?'从对读移除':'加入论文对读';
  btn.setAttribute('aria-label',btn.title);
 });
}
function toggleCompare(id){
 let ids=chosenPapers().map(p=>p.id);
 const add=!ids.includes(id);
 if(add&&ids.length>=3){notify('最多同时对读 3 篇，请先移除一篇');return}
 ids=add?[...ids,id]:ids.filter(k=>k!==id);
 if(save('compare',JSON.stringify(ids))===false)return notify('对读选择未更改，请检查本机存储权限或可用空间');
 updateComparison();
 if(panel.open&&panel.classList.contains('compare'))return compare();
 if(paper.open)notify(add?'已加入对读 · '+ids.length+' / 3':'已移出对读');
}
// Only the existing chart schema is in percent. Evidence tables contain
// mixed units, so keep their labels, numeric strings, scope and row order.
function comparisonExperiment(p){
 const chart=p.detail?.chart;
 if(chart)return {
  title:chart.title,setup:chart.caption,rows:chart.rows.map(([label,n])=>[label,n+'%']),
  links:[['定位原文',evidenceUrl(p)]]
 };
 return articles[p.id]?.evidence;
}
function comparisonCell(value,markdown=false){
 if(typeof value==='string')return markdown?value:esc(value);
 const {title,setup,columns,rows,analysis,caution,links}=value;
 const table=columns?[columns,...rows]:rows;
 if(markdown)return [title,setup,...table.map(row=>row.join(' · ')),analysis,caution,
  links.map(([label,url])=>'['+label+'](<'+url+'>)').join(' · ')].filter(Boolean).join('<br>');
 const body=table.map((row,i)=>{
  const header=columns&&i===0;
  return `<div role="row"${header?' class="measure-head"':''}>${row.map((v,j)=>`<span role="${header?'columnheader':j?'cell':'rowheader'}">${esc(v)}</span>`).join(' ')}</div>`;
 }).join('');
 return `<strong>${esc(title)}</strong><div class="refs">${esc(setup)}</div>
 <div class="compare-measures" role="table" aria-label="${esc(title)}" data-cols="${table[0].length}">${body}</div>
 ${analysis||caution?`<details><summary class="soft-link">统计口径与限制 ${ic('chevron-down',14)}</summary><div>${esc(analysis)}</div><div>${esc(caution)}</div></details>`:''}
 <div class="refs">${links.map(([label,url])=>ext(url,esc(label),'soft-link')).join(' · ')}</div>`;
}
function comparisonData(p,withResults){
 const d=p.detail,a=articles[p.id];
 const section={specialist:2,scientist:2,'auto-manuf':2,airfoil:3,tss:2,scientist2:3,harness:2,datainter:2,caragents:2}[p.id]??1;
 return [
  ['研究问题',d?.question||a?.problem||p.zh],
  ['方法与任务',d?p.summary+' '+d.steps.join(' → '):a?.method||p.summary],
  ...(withResults?[['实验数据 · 作者报告',comparisonExperiment(p)||'本站尚未整理这篇论文的实验数值，请核对原文。']]:[]),
  ['证据与解读',d?.sections[section][1]||p.notes?.[0]||a?.finding||'仅核对题录，实验设置与结论请查原文。'],
  ['复核要点',d?.sections.at(-1)[1]||p.notes?.[1]||a?.limit||a?.check||'检查样本来源、预算、基线和失败案例。'],
  ['查阅范围',d?.source||p.basis||(a?.basis?'据'+a.basis+'整理 · '+a.source:'仅核对题录')]
 ];
}
function comparisonMatrix(rows){
 const withResults=rows.some(p=>p.detail?.chart||articles[p.id]?.evidence);
 return rows.map(p=>comparisonData(p,withResults));
}
function compare(area=''){
 const g=guides[area];
 const rows=g?g.pair.map(k=>index.get(k)):chosenPapers();
 const data=comparisonMatrix(rows);
 const intro=g?`<div class="comparison-intro"><b>${g.prompt}</b><p>${g.takeaway}</p></div>`:'';
 const table=rows.length<2?'':`<div class="table-wrap" tabindex="0"><table class="comparison" aria-label="论文对读">
 <thead><tr>${rows.map(p=>`<th scope="col"><a data-open ${withId(p.id)} href="${esc(link({id:p.id}))}">${esc(p.zh)} ${ic('arrow-up-right',14)}</a><small>${esc(p.venue)} · ${p.date.slice(0,4)}</small>${ranks(p)}</th>`).join('')}</tr></thead>
 <tbody>${data[0].map(([key],i)=>`<tr>${data.map((row,j)=>`<td><b>${key}</b><span class="compare-label">${esc(rows[j].zh)}</span>${comparisonCell(row[i][1])}</td>`).join('')}</tr>`).join('')}
 <tr>${rows.map(p=>`<td><span class="compare-label">${esc(p.zh)}</span>${ext(src(p),'核对原文','soft-link')}</td>`).join('')}</tr></tbody></table></div>`;
 const picks=g?'':`<div class="compare-changed" role="status" hidden>其他标签页已更改选择。${rows.length>=2?'导出仍按当前表格。':''}<button class="soft-link" data-act="compare">查看最新选择</button></div>
 <div class="picked">${rows.map(p=>`<button data-act="compare-toggle" ${withId(p.id)} aria-label="移出对读 ${esc(p.zh)}">${esc(p.zh)} ${ic('x',14)}</button>`).join('')}</div>`;
 const topics=`<h3>专题对读</h3><div class="pair-grid">${Object.entries(guides).map(([area,g])=>`<button data-act="pair" data-area="${area}"><small>${areas[area][0]}</small>${g.prompt}</button>`).join('')}</div>`;
 popup('论文对读'+(g?' · '+areas[area][0]:''),`${intro}${picks}${table}
 ${rows.length<2?'<p>点论文卡片上的天平图标，挑选 2–3 篇论文。也可以从下方的专题开始。</p>'+topics:`<div class="actions"><button class="btn" data-act="compare-export" data-area="${area}">${ic('download',15)}导出对读 Markdown</button>
 ${g?'<button class="btn" data-act="compare">我的对读</button>':''}<span class="refs">实验条件不同，请勿直接按数值排名。</span></div>`}`);
 panel.classList.add('compare');
}
// Restore the subject or personal comparison after checking a source paper.
function comparisonReturn(){
 if(!panel.open||!panel.classList.contains('compare'))return;
 const area=panel.querySelector('[data-act=compare-export]')?.dataset.area;
 const top=panel.scrollTop,left=panel.querySelector('.table-wrap')?.scrollLeft;
 return ()=>{
  compare(area);
  panel.scrollTop=top;
  if(left&&panel.querySelector('.table-wrap'))panel.querySelector('.table-wrap').scrollLeft=left;
 };
}
function exportComparison(area){
 // Export exactly the papers shown, even if another tab changed the shared selection.
 const g=guides[area],ids=g?g.pair:[...panel.querySelectorAll('.comparison th [data-open]')].map(a=>a.dataset.id);
 const rows=ids.map(k=>index.get(k));
 if(rows.length<2||rows.some(p=>!p))return notify('请先选择至少两篇论文');
 const data=comparisonMatrix(rows);
 const dimensions=data[0].map(([key],i)=>[key,...data.map(row=>comparisonCell(row[i][1],true))]);
 const out=['# '+(g?g.prompt:'论文对读'),g?.takeaway||'','',markdownTable(['维度',...rows.map(p=>p.zh)],
  [...dimensions,['原文',...rows.map(p=>'<'+src(p)+'>')]]),'','实验条件不同，请勿直接按数值排名。','',
  ...rows.map(p=>'- '+p.title+' · '+p.venue+' · '+p.date+imprint(p)+' · '+sourceLinks(p)+(p.detail?' · [定位原文](<'+evidenceUrl(p)+'>)':''))];
 saveFile('Agent-Atlas-compare.md',out.join('\n'));
}
function handleLearning(action,el,id){
 const {area,num}=el.dataset;
 switch(action){
  case 'smaller':case 'larger':{
   const size=Number(read('size','16'))+(action==='larger'?1:-1);
   save('size',String(Math.min(21,Math.max(14,size))));sizeReader();break;
  }
  case 'write':$('#my-note').focus();$('#my-note').scrollIntoView({block:'center'});break;
  case 'notes':notePanel();break;
  case 'history':historyPanel();break;
  case 'clear-recent':save('recent','[]');historyPanel();break;
  case 'all-notes':exportRows(annotated(),'notes');break;
  case 'export':exportPanel();break;
  case 'download':exportRows(results(),el.dataset.type);break;
  case 'compare-toggle':toggleCompare(id);break;
  case 'clear-compare':
   save('compare','[]');updateComparison();
   $('#tools [data-act=compare]')?.focus({preventScroll:true});break;
  case 'compare-export':exportComparison(area);break;
  case 'pair':compare(area);break;
  case 'compare':compare();break;
  case 'quiz':quiz(area,Number(num)||0);break;
  case 'quiz-goto':quiz($('.quiz').dataset.area,Number(num));break;
  case 'reveal':$('.answer').hidden=false;el.hidden=true;break;
  case 'master':case 'again':{
   const info=$('.quiz').dataset;
   nextQuestion(Number(info.num),info.area,action==='master');break;
  }
  default:return false;
 }
 return true;
}
