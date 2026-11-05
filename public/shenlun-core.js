export const countWords=text=>[...String(text||'').replace(/\s/gu,'')].length;
export const emptyState=()=>({version:1,revision:'',drafts:{},history:[]});
export function newDraft(set){return {id:crypto.randomUUID(),setId:set.id,answers:Object.fromEntries(set.tasks.map(t=>[t.id,''])),startedAt:Date.now()};}
export function submitDraft(draft,set){
  if(!set.tasks.some(t=>draft.answers[t.id]?.trim()))throw Error('请至少完成一道题后再提交。');
  return {...structuredClone(draft),submittedAt:Date.now(),scores:{}};
}
export function scoreResult(attempt,set){
  let total=0,complete=true;
  for(const t of set.tasks)for(let i=0;i<t.rubric.length;i++){
    const n=attempt.scores?.[t.id]?.[i];
    if(!Number.isInteger(n)||n<0||n>t.rubric[i].max)complete=false;else total+=n;
  }
  return {total,complete,max:set.tasks.reduce((n,t)=>n+t.points,0)};
}
export function validateState(input,sets){
  if(!input||input.version!==1||!Array.isArray(input.history)||typeof input.drafts!=='object'||!input.drafts)throw Error('不是有效的申论记录文件。');
  if(input.history.length>100||Object.keys(input.drafts).length>sets.length)throw Error('记录数量超出限制。');
  const result=emptyState();result.revision=typeof input.revision==='string'?input.revision:'';
  const clean=(a,submitted)=>{
    const set=sets.find(s=>s.id===a?.setId);
    if(!set||typeof a.id!=='string'||!/^[a-zA-Z0-9-]{1,80}$/.test(a.id)||!Number.isFinite(a.startedAt))throw Error('练习信息无效。');
    const d={id:a.id,setId:set.id,startedAt:a.startedAt,answers:{}};
    for(const t of set.tasks){const text=a.answers?.[t.id]??'';if(typeof text!=='string'||text.length>12000)throw Error('答案格式或长度无效。');d.answers[t.id]=text;}
    if(submitted){
      if(!Number.isFinite(a.submittedAt))throw Error('缺少提交时间。');d.submittedAt=a.submittedAt;d.scores={};
      for(const t of set.tasks){d.scores[t.id]={};for(let i=0;i<t.rubric.length;i++){
        const n=a.scores?.[t.id]?.[i];if(n===undefined||n===null||n==='')continue;
        if(!Number.isInteger(n)||n<0||n>t.rubric[i].max)throw Error('自评分超出量表范围。');d.scores[t.id][i]=n;
      }}
    }return d;
  };
  for(const [id,a] of Object.entries(input.drafts)){const d=clean(a,false);if(id!==d.setId)throw Error('草稿科目不符。');result.drafts[id]=d;}
  result.history=input.history.map(a=>clean(a,true));
  if(new Set(result.history.map(a=>a.id)).size!==result.history.length)throw Error('提交记录重复。');
  return result;
}
