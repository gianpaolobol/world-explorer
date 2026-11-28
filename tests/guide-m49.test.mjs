// Copyright 2026 Gian Paolo Franceschini. All rights reserved.
import test from 'node:test';
import assert from 'node:assert/strict';
import {countries,languages} from '../src/countries.mjs';
import {answerGuide,evidenceFor} from '../src/guide.mjs';
import {M49_SOURCE} from '../src/regions.mjs';
const questions={
 it:['regione statistica','classificazione m49'],en:['statistical region','m49 classification'],
 fr:['région statistique','classification m49'],de:['statistische Region','M49-Klassifikation'],
 es:['¿Región estadística?','clasificación M49'],pt:['região estatística','classificação M49'],
 ar:['المنطقة الإحصائية؟','تصنيف M49'],zh:['统计区域？','M49分类'],ja:['統計地域？','M49分類'],
 ru:['статистический регион','классификация M49'],hi:['सांख्यिकीय क्षेत्र','M49 वर्गीकरण'],
 ko:['통계 지역','M49 분류'],nl:['statistische regio','M49-classificatie'],
 pl:['region statystyczny','klasyfikacja M49'],tr:['istatistiksel bölge','M49 sınıflandırması'],
 uk:['статистичний регіон','класифікація M49'],sv:['statistisk region','M49-klassificering'],
 el:['στατιστική περιοχή','ταξινόμηση M49'],id:['wilayah statistik','klasifikasi M49'],
 he:['אזור סטטיסטי','סיווג M49']
};
test('M49 guide answers geographic and methodological questions in all registry languages',async()=>{
 assert.deepEqual(Object.keys(questions),languages);
 for(const {code} of countries)for(const [language,pair] of Object.entries(questions)){
  for(const [i,id] of ['region','method'].entries()){
   const input={code,language,question:'  '+pair[i].normalize('NFD')+'  '};
   const a=await answerGuide(input);
   assert.equal(a.status,'evidence');assert.equal(a.mode,'atlas');
   assert.deepEqual(a.evidence.map(x=>x.id),[id]);assert.equal(a.evidence[0].language,language);
   assert.equal(a.evidence[0].source,M49_SOURCE);
   assert.deepEqual(a.evidence,[evidenceFor(input).find(x=>x.id===id)]);
  }
 }
});
test('M49 exact matches survive unrelated model output; unsupported bare dated queries abstain',async()=>{
 let calls=0;const select=async()=>{calls++;return '{"ids":["region"]}';};
 for(const [language,pair] of Object.entries(questions)){
  const method=await answerGuide({code:'IT',language,question:pair[1]},select);
  assert.equal(method.mode,'fallback');assert.deepEqual(method.evidence.map(x=>x.id),['method']);
  for(const question of [pair[0].replace(/[?？！؟]+$/u,'')+' 2050',pair[1]+' 2050']){
   assert.deepEqual(await answerGuide({code:'IT',language,question},select),{mode:'fallback',status:'insufficient',evidence:[]});
  }
 }
 assert.equal(calls,languages.length);
});

test('M49 queries retain ASCII period punctuation and normalize composed or decomposed input',async()=>{
 for(const [language,pair] of Object.entries(questions)){
  for(const [i,id] of ['region','method'].entries()){
   const q=pair[i].replace(/[?？！؟]+$/u,'');
   const result=await answerGuide({code:'IT',language,question:q.normalize('NFD')+'.'});
   assert.deepEqual(result.evidence.map(x=>x.id),[id]);
  }
 }
});
