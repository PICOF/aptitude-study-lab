import test from 'node:test';
import assert from 'node:assert/strict';
import {loadExams,renderExams} from '../scripts/exams.mjs';
import {compatibleExamVersions} from '../scripts/exam-compatibility.mjs';
import {selectQuestions,makePaper,makeCoveragePaper,gradePaper,sanitizeState} from '../public/exam-core.js';
const banks=loadExams();

test('中智文化与时政独立组卷，逐知识点与整卷批改可用',()=>{
 const files=new Map();const rendered=renderExams({page:(t,b)=>b,write:(p,c)=>files.set(p,c),render:String,esc:String});
 const data=JSON.parse(files.get('assets/exam-data.json')),bank=banks.find(b=>b.id==='ciic');
 const qs=selectQuestions(data.questions,{scope:'ciic'});assert.equal(qs.length,30);
 assert.equal(bank.lessons.length,5);
 for(const lesson of bank.lessons)assert.equal(selectQuestions(data.questions,{scope:'ciic',lesson:lesson.id}).length,6);
 const paper=makePaper(qs,{shuffle:true});
 assert.equal(gradePaper(paper,data.questions,Object.fromEntries(qs.map(q=>[q.id,q.answer]))).score,100);
 assert.equal(gradePaper(paper,data.questions,{}).score,0);
 assert.equal(selectQuestions(data.questions,{scope:'zjci',lesson:'ciic-01'}).length,0);
 assert(files.get('culture.html').includes('culture-ciic.html'));
 assert(files.get('culture-ciic.html').includes('preset=ciic-current'));
 assert(rendered.routes.includes('culture-ciic.html'));
 assert(rendered.searchEntries.some(e=>e.url==='culture-ciic.html#ciic-03'));
 const current=banks.find(b=>b.id==='current'),preset=current.practiceSets.find(s=>s.id==='ciic-current');
 const currentPaper=makeCoveragePaper(current.questions,preset.lessonIds,{perLesson:preset.perLesson});
 assert.equal(currentPaper.questionIds.length,12);
 assert(currentPaper.questionIds.every(id=>/^(cu-31|cu-35|cu-36)-/.test(id)));
});

test('浙江版本全部旧题保持兼容，草稿不会因新增中智而清空',()=>{
 const versions=compatibleExamVersions(banks);assert(versions.includes('c155855df936'));
 const q=banks.find(b=>b.id==='zjci').questions[0];
 const draft={...makePaper([q]),id:'zhejiang-draft',scope:'zjci',answers:{[q.id]:q.answer},startedAt:1};
 const state=sanitizeState({version:'c155855df936',attempts:{zjci:draft}},'new',versions);
 assert.equal(state.attempts.zjci.id,draft.id);assert.deepEqual(state.attempts.zjci.answers,draft.answers);
 const changed=structuredClone(banks);changed.find(b=>b.id==='zjci').questions[0].answer=['d'];
 assert(!compatibleExamVersions(changed).includes('c155855df936'));
});
