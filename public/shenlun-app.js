import {countWords,emptyState,newDraft,submitDraft,scoreResult,validateState} from './shenlun-core.js';
const key='aptitude-shenlun-v1',root=document.querySelector('#writing-app');
const E=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
let data,state,selected,view=null,baseRevision='',memoryOnly=false,blockedWrite=false;
const status=document.querySelector('#writing-status');
const tell=t=>{status.textContent=t;};
const currentSet=()=>data.sets.find(s=>s.id===selected);
function save(){
 if(blockedWrite){memoryOnly=true;tell('检测到无法读取的旧记录，原数据未覆盖。本页作答暂存内存，请先导出备份。');return;}
 try{
  const remote=JSON.parse(localStorage.getItem(key)||'null');
  if((remote?.revision||'')!==baseRevision){memoryOnly=true;tell('其他页面已修改记录。本页暂存于内存，请先导出本页记录，再刷新并导入合并。');return;}
  state.revision=crypto.randomUUID();localStorage.setItem(key,JSON.stringify(state));baseRevision=state.revision;memoryOnly=false;tell('已保存到当前浏览器；申论记录需单独导出备份。');
 }catch{memoryOnly=true;tell('浏览器存储不可用，本页内容暂存内存。离开前请导出备份。');}
}
function wordInfo(t,text){const n=countWords(text),bad=n>t.maxWords||(t.minWords&&n<t.minWords);return `<span class="${bad?'writing-limit':''}">${n} / ${t.minWords?`${t.minWords}—`:''}${t.maxWords} 字${n>t.maxWords?' · 超出上限':t.minWords&&n<t.minWords?' · 未达建议下限':''}</span>`;}
function render(){
 const s=currentSet(),draft=state.drafts[s.id];
 const attempt=view?state.history.find(a=>a.id===view):null;
 root.innerHTML=`<nav class="exam-tabs" aria-label="材料套卷">${data.sets.map(v=>`<button class="button ${v.id===selected?'primary':'secondary'}" data-set="${v.id}" aria-pressed="${v.id===selected}">${E(v.title)}</button>`).join('')}</nav>
 <section class="chapter-keypoint"><h2>${E(s.title)}</h2><p>${E(s.description)}</p><p>5题 · 100分自评量表 · 建议${s.minutes}分钟（非正式考试时限）</p><p>先读材料，再独立作答。整套提交后展示参考答案。统计每个非空白字符（含标点）为1字，实际考试以答题系统或格子规则为准。</p><a href="#writing-answers">跳到作答区 ↓</a></section>
 <section class="writing-materials" aria-label="给定资料">${s.materials.map(m=>`<article class="chapter-content"><h3>${E(m.id)} · ${E(m.title)}</h3><p>${E(m.text)}</p></article>`).join('')}</section>
 <div id="writing-answers">${attempt?renderResult(attempt,s):draft?renderDraft(draft,s):`<div class="chapter-content"><p>本套暂无草稿。开始后可随时返回继续写，切换套卷互不影响。</p><button class="button primary" id="writing-start">开始本套训练</button></div>`}</div>
 <section class="chapter-content"><h2>本套提交记录</h2><p>最近30次整套提交保留作答快照；评分来自你按量表逐项自评。</p>${state.history.filter(a=>a.setId===s.id).map(a=>{const result=scoreResult(a,s);return `<p><button class="button secondary small" data-history="${E(a.id)}">${new Date(a.submittedAt).toLocaleString('zh-CN')} · ${result.complete?`自评 ${result.total}/${result.max}`:'待完成自评'}</button></p>`;}).join('')||'<p>尚未提交。</p>'}${attempt?'<button class="button secondary" id="writing-back">返回当前草稿／开始重练</button>':''}</section>`;
 root.querySelectorAll('[data-set]').forEach(b=>b.onclick=()=>{selected=b.dataset.set;view=null;history.replaceState(null,'',`?set=${selected}`);render();});
 root.querySelectorAll('[data-history]').forEach(b=>b.onclick=()=>{view=b.dataset.history;render();document.querySelector('#writing-answers').scrollIntoView();});
 root.querySelector('#writing-start')?.addEventListener('click',()=>{state.drafts[s.id]=newDraft(s);save();render();});
 root.querySelector('#writing-back')?.addEventListener('click',()=>{view=null;render();});
 root.querySelectorAll('[data-answer]').forEach(el=>el.addEventListener('input',()=>{draft.answers[el.dataset.answer]=el.value;const t=s.tasks.find(t=>t.id===el.dataset.answer);root.querySelector(`[data-count="${t.id}"]`).innerHTML=wordInfo(t,el.value);save();}));
 root.querySelector('#writing-submit')?.addEventListener('click',()=>{
  const gaps=s.tasks.filter(t=>!draft.answers[t.id].trim()).length;
  const out=s.tasks.filter(t=>countWords(draft.answers[t.id])>t.maxWords||(t.minWords&&countWords(draft.answers[t.id])<t.minWords)).length;
  if(!confirm(`提交整套作答并查看参考答案？${gaps?` 有${gaps}题未答。`:''}${out?` 有${out}题字数不在要求范围。`:''}提交后保留快照，可另开一套重练。`))return;
  try{const a=submitDraft(draft,s);state.history.unshift(a);state.history=state.history.slice(0,30);delete state.drafts[s.id];view=a.id;save();render();document.querySelector('#writing-answers').scrollIntoView();}catch(e){tell(e.message);}
 });
 root.querySelectorAll('[data-score-task]').forEach(el=>el.onchange=()=>{
  attempt.scores[el.dataset.scoreTask]??={};
  if(el.value==='')delete attempt.scores[el.dataset.scoreTask][el.dataset.scoreIndex];else attempt.scores[el.dataset.scoreTask][el.dataset.scoreIndex]=Number(el.value);
  save();updateScore(attempt,s);
 });
 if(attempt)updateScore(attempt,s);
}
function renderDraft(a,s){return `<h2>独立作答</h2><p>开始时间：${new Date(a.startedAt).toLocaleString('zh-CN')}。自动保存不会自动提交。</p>${s.tasks.map(t=>`<section class="chapter-content"><span class="eyebrow">${E(t.kind)} · ${t.points}分</span><h3>${E(t.title)}</h3><p>${E(t.prompt)}</p><label class="sr-only" for="answer-${t.id}">${E(t.title)}作答</label><textarea id="answer-${t.id}" data-answer="${t.id}" rows="${t.minWords?16:8}" maxlength="12000" spellcheck="false">${E(a.answers[t.id])}</textarea><p data-count="${t.id}" aria-live="polite">${wordInfo(t,a.answers[t.id])}</p></section>`).join('')}<button class="button primary" id="writing-submit">提交整套，查看参考与自评</button>`;}
function renderResult(a,s){return `<section class="chapter-keypoint"><h2>提交结果 · 按量表自评</h2><p id="writing-score" role="status"></p><p>原作答已保存为快照。下列参考答案不是唯一正确表达；本页不提供自动作文阅卷，未答题应评0分。</p></section>${s.tasks.map(t=>`<section class="chapter-content"><h3>${E(t.title)} · ${t.points}分</h3><p>${E(t.prompt)}</p><h4>你的作答</h4><div class="writing-text">${E(a.answers[t.id]||'（未作答）')}</div><p>${wordInfo(t,a.answers[t.id])}</p><details class="writing-reference"><summary>展开参考答案与材料定位</summary><h4>本站原创参考答案</h4><div class="writing-text">${E(t.answer)}</div><p><strong>拆解与材料依据：</strong>${E(t.analysis)}</p></details><fieldset><legend>分项自评（未作答请各项选0）</legend>${t.rubric.map((r,i)=>`<label class="writing-rubric"><span><strong>${E(r.label)}</strong><small>${E(r.guide)}</small></span><select aria-label="${E(t.title+'：'+r.label)}" data-score-task="${t.id}" data-score-index="${i}"><option value="">未评</option>${Array.from({length:r.max+1},(_,n)=>`<option value="${n}" ${a.scores?.[t.id]?.[i]===n?'selected':''}>${n} / ${r.max}</option>`).join('')}</select></label>`).join('')}</fieldset></section>`).join('')}`;}
function updateScore(a,s){const r=scoreResult(a,s);document.querySelector('#writing-score').textContent=r.complete?`自评完成：${r.total} / ${r.max} 分。这是学习自评分，不代表考试阅卷成绩。`:`已评项目累计 ${r.total} 分；还有项目未评分，暂不形成总成绩。`;}
function exportState(){const u=URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=u;a.download=`申论记录-${new Date().toISOString().slice(0,10)}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);}
async function init(){
 try{
  const response=await fetch('assets/shenlun-data.json');if(!response.ok)throw Error('资料加载失败，请刷新重试。');data=await response.json();
  try{const raw=localStorage.getItem(key);state=raw?validateState(JSON.parse(raw),data.sets):emptyState();baseRevision=state.revision;}catch{state=emptyState();tell('旧申论记录无法读取；未覆盖原数据。请先检查浏览器存储或备份。');memoryOnly=true;blockedWrite=true;}
  selected=new URLSearchParams(location.search).get('set');if(!data.sets.some(s=>s.id===selected))selected=data.sets[0].id;
  document.querySelector('#writing-export').onclick=exportState;
  document.querySelector('#writing-import').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{
   if(f.size>2000000)throw Error('文件超过2MB限制。');const incoming=validateState(JSON.parse(await f.text()),data.sets);
   const merged=new Map(incoming.history.map(a=>[a.id,a]));for(const a of state.history)merged.set(a.id,a);
   state.history=[...merged.values()].sort((a,b)=>b.submittedAt-a.submittedAt).slice(0,30);
   for(const [id,a] of Object.entries(incoming.drafts))if(!state.drafts[id])state.drafts[id]=a;
   save();view=null;render();if(!memoryOnly)tell('导入完成：合并提交记录；同编号记录与现有草稿优先保留本机版本。');
  }catch(e){tell(`导入失败：${e.message}`);}finally{e.target.value='';}};
  render();
 }catch(e){root.textContent=e.message;}
}
init();
