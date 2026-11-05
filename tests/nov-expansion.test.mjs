import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {loadExams,renderExams} from '../scripts/exams.mjs';
import {compatibleExamVersions} from '../scripts/exam-compatibility.mjs';
import {makePaper,selectQuestions,gradePaper,sanitizeState} from '../public/exam-core.js';
import {chapterRoute,scopeSection} from '../public/exam-routes.js';
import {makeCoveragePaper} from '../public/exam-core.js';
import {countWords,newDraft,submitDraft,scoreResult,validateState,emptyState} from '../public/shenlun-core.js';
const banks=loadExams(),writing=JSON.parse(fs.readFileSync('content/shenlun-practice.json','utf8'));
test('企业相关时政专项按指定主题覆盖组卷',()=>{
 const b=banks.find(b=>b.id==='current');
 for(const preset of b.practiceSets){
  const paper=makeCoveragePaper(b.questions,preset.lessonIds,{perLesson:preset.perLesson});
  assert.equal(paper.questionIds.length,preset.lessonIds.length*preset.perLesson);
  for(const id of paper.questionIds)assert(b.questions.find(q=>q.id===id).lessonIds.every(l=>preset.lessonIds.includes(l)));
 }
});
test('新增企业和申论各自组卷、批改与回链，申论不混入企业栏目',()=>{
 const all=banks.flatMap(b=>b.questions.map(q=>({...q,scope:b.id})));
 for(const scope of ['cnooc','rongtong','shenlun']){
  const qs=selectQuestions(all,{scope});assert(qs.length>=15);assert(qs.every(q=>q.origin==='original'));
  const paper=makePaper(qs,{shuffle:true});assert.equal(gradePaper(paper,all,Object.fromEntries(qs.map(q=>[q.id,q.answer]))).score,100);
  assert.equal(selectQuestions(all,{scope,lesson:'tai-01'}).length,0);
 }
 assert.equal(chapterRoute('shenlun'),'shenlun.html');assert.equal(scopeSection('shenlun'),'shenlun');
 const files=new Map();const result=renderExams({page:(t,b)=>b,write:(n,s)=>files.set(n,s),render:s=>s,esc:String});
 assert(!files.get('culture.html').includes('catalog-shenlun'));assert(files.get('culture.html').includes('culture-cnooc.html'));assert(files.get('culture.html').includes('culture-rongtong.html'));
 assert(result.routes.includes('shenlun-practice.html'));assert(result.searchEntries.some(x=>x.url==='shenlun-practice.html?set=energy'));
});
test('本次扩充保留上一版及更早记录，任何历史题目改动都会撤销对应兼容',()=>{
 const versions=compatibleExamVersions(banks);for(const v of ['0103cc407369','5e49a154752e','908424273982'])assert(versions.includes(v));
 const oldQuestion=banks.find(b=>b.id==='tower-ai').questions[0];const paper={...makePaper([oldQuestion]),id:'kept',scope:'tower-ai',answers:{},startedAt:1};
 assert.equal(sanitizeState({version:'0103cc407369',attempts:{'tower-ai':paper}},'new',versions).attempts['tower-ai'].id,'kept');
 const changed=structuredClone(banks);changed[0].questions[0].explanation+='changed';assert(!compatibleExamVersions(changed).includes('0103cc407369'));
});
test('两套原创写作均覆盖五类题型，量表总分与参考答案字数一致',()=>{
 assert.equal(writing.sets.length,2);
 for(const s of writing.sets){assert.equal(s.tasks.length,5);assert.equal(new Set(s.tasks.map(t=>t.kind)).size,5);assert.equal(s.tasks.reduce((n,t)=>n+t.points,0),100);assert(s.materials.length>=6);
  for(const t of s.tasks){assert.equal(t.rubric.reduce((n,r)=>n+r.max,0),t.points);assert(countWords(t.answer)<=t.maxWords,t.id);assert(countWords(t.answer)>=t.minWords,t.id);assert(t.analysis.length>30);}
 }
});
test('字数按非空白Unicode字符计数，草稿提交保存独立快照，不自动生成作文分数',()=>{
 assert.equal(countWords('中 文\nAI，😀'),6);
 const s=writing.sets[0],draft=newDraft(s);assert.throws(()=>submitDraft(draft,s));draft.answers.a1='一条答案';
 const done=submitDraft(draft,s);draft.answers.a1='更改';assert.equal(done.answers.a1,'一条答案');assert.equal(scoreResult(done,s).complete,false);assert.equal(scoreResult(done,s).total,0);
 for(const t of s.tasks){done.scores[t.id]=Object.fromEntries(t.rubric.map((r,i)=>[i,r.max]));}
 assert.deepEqual(scoreResult(done,s),{total:100,complete:true,max:100});
});
test('写作记录可以恢复，超范围评分及损坏导入被拒绝',()=>{
 const s=writing.sets[0],d=newDraft(s);d.answers.a1='<img src=x onerror=alert(1)>';
 const state=emptyState();state.drafts[s.id]=d;state.history=[submitDraft(d,s)];
 const clean=validateState(JSON.parse(JSON.stringify(state)),writing.sets);assert.equal(clean.drafts.service.answers.a1,d.answers.a1);assert.equal(clean.history[0].answers.a1,d.answers.a1);
 const bad=structuredClone(state);bad.history[0].scores.a1={0:999};assert.throws(()=>validateState(bad,writing.sets));
 assert.throws(()=>validateState({version:2},writing.sets));assert.throws(()=>validateState({...state,history:[state.history[0],state.history[0]]},writing.sets));
});
