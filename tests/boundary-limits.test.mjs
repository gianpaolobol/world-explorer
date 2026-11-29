// Copyright 2026 Gian Paolo Franceschini. All rights reserved.
import test from 'node:test';
import assert from 'node:assert/strict';
import {lineCollection,fetchBoundaries} from '../src/boundaries.mjs';
const collection=(coordinates,type='LineString')=>({type:'FeatureCollection',features:[{type:'Feature',properties:{},geometry:{type,coordinates}}]});
const valid=collection([[0,1],[2,3]]);
const maxBytes=16*1024*1024;
test('boundary responses reject oversized declared and streamed payloads',async()=>{
 await assert.rejects(fetchBoundaries(async()=>new Response(JSON.stringify(valid),{headers:{'content-length':String(maxBytes+1)}})),/too large/);
 let cancelled=0;
 await assert.rejects(fetchBoundaries(async()=>new Response(new ReadableStream({pull(c){c.enqueue(new Uint8Array(maxBytes+1));},cancel(){cancelled++;}}))),/too large/);
 assert.equal(cancelled,2);
});
test('boundary coordinates are strictly validated, normalized and detached',()=>{
 const input=collection([[0,1,20],[2,3,10]]);
 const out=lineCollection(input);
 assert.deepEqual(out.features[0].geometry.coordinates,[[0,1],[2,3]]);
 input.features[0].geometry.coordinates[0][0]=99;
 assert.equal(out.features[0].geometry.coordinates[0][0],0);
 for(const p of [[0,1,null],[0,1,Infinity],[0,1,2,3],[0,91]])assert.throws(()=>lineCollection(collection([p,[2,3]])),/Invalid boundary geometry/);
});
test('boundary vertex budget applies across features and multipart lines',()=>{
 const a=Array.from({length:250001},()=>[0,0]);
 assert.throws(()=>lineCollection(collection([a,a],'MultiLineString')),/too many vertices/);
 const input={type:'FeatureCollection',features:[...collection(a).features,...collection(a).features]};
 assert.throws(()=>lineCollection(input),/too many vertices/);
});
test('boundary fetch decodes valid UTF-8 and rejects invalid byte sequences',async()=>{
 const requests=[];
 const signal=new AbortController().signal;
 const result=await fetchBoundaries(async(url,opts)=>{requests.push(url);assert.equal(opts.credentials,'omit');assert.equal(opts.redirect,'error');assert.equal(opts.referrerPolicy,'no-referrer');assert.equal(opts.signal,signal);return new Response(JSON.stringify(valid));},signal);
 assert.equal(requests.length,2);assert.deepEqual(result,[valid,valid]);
 await assert.rejects(fetchBoundaries(async()=>new Response(new Uint8Array([255,255]))));
});
