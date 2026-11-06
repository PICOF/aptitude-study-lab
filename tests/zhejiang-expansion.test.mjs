import test from 'node:test';
import assert from 'node:assert/strict';
import {loadExams,renderExams} from '../scripts/exams.mjs';
import {compatibleExamVersions} from '../scripts/exam-compatibility.mjs';
import {selectQuestions,makePaper,gradePaper,sanitizeState} from '../public/exam-core.js';
const banks=loadExams();
test('浙江交通集团学习、知识点检测及相关时政各自定位，不混入其他公司',()=>{
 const files=new Map(),result=renderExams({page:(t,b)=>b,write:(p,c)=>files.set(p,c),render:String,esc:String});
 const data=JSON.parse(files.get('assets/exam-data.json'));
 const qs=selectQuestions(data.questions,{scope:'zjci'});assert.equal(qs.length,25);
 const paper=makePaper(qs,{shuffle:true});assert.equal(gradePaper(paper,data.questions,Object.fromEntries(qs.map(q=>[q.id,q.answer]))).score,100);
 assert.equal(selectQuestions(data.questions,{scope:'cnooc',lesson:'zj-01'}).length,0);
 assert(files.get('culture-zjci.html').includes('preset=zjci-current'));
 assert(result.searchEntries.some(e=>e.url==='culture-zjci.html#zj-03'));
 assert(result.routes.includes('culture-zjci.html'));
});
test('海油融通申论版本完整兼容，新增内容不会清空其草稿',()=>{
 const compatible=compatibleExamVersions(banks);assert(compatible.includes('44d3c5f1e0af'));
 const q=banks.find(b=>b.id==='shenlun').questions[0];
 const draft={...makePaper([q]),id:'existing',scope:'shenlun',answers:{[q.id]:q.answer},startedAt:1};
 const state=sanitizeState({version:'44d3c5f1e0af',attempts:{shenlun:draft}},'next',compatible);
 assert.equal(state.attempts.shenlun.id,'existing');assert.deepEqual(state.attempts.shenlun.answers,draft.answers);
});
