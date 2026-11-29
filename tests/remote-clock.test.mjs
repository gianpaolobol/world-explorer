// Copyright 2026 Gian Paolo Franceschini. All rights reserved.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {createRemoteState,remoteHandler} from '../src/remote.mjs';
const token='a'.repeat(48),auth='Bearer '+token;
function fixture(){let wall=1700000000000,mono=0;const state=createRemoteState({now:()=>wall,elapsed:()=>mono,random:()=>token});return {state,advance:(w,m)=>{wall+=w;mono+=m;}};}
test('wall-clock rollback does not prolong pairing or bypass command throttle',()=>{
 const {state,advance}=fixture();const pair=state.pair();assert.equal(pair.expires,1700000900000);
 assert.equal(state.accept(auth,'next'),202);
 advance(-3600000,249);assert.equal(state.accept(auth,'prev'),429);
 advance(0,1);assert.equal(state.accept(auth,'prev'),202);
 assert.deepEqual(state.drain().commands,['next','prev']);
 advance(0,899749);assert.equal(state.active(),true);
 advance(0,1);assert.equal(state.active(),false);assert.equal(state.accept(auth,'next'),401);
});
test('queued commands expire after five elapsed seconds despite wall-clock rollback',()=>{
 const {state,advance}=fixture();state.pair();assert.equal(state.accept(auth,'next'),202);
 advance(-100000,4999);assert.deepEqual(state.drain().commands,['next']);
 assert.equal(state.accept(auth,'prev'),202);advance(0,5000);assert.deepEqual(state.drain(),{active:true,commands:[]});
});
test('forward wall-clock jump discards stale commands and expires pairing even if elapsed time stopped',()=>{
 const {state,advance}=fixture();state.pair();assert.equal(state.accept(auth,'next'),202);
 advance(5000,0);assert.deepEqual(state.drain(),{active:true,commands:[]});
 advance(895000,0);assert.deepEqual(state.drain(),{active:false,commands:[]});assert.equal(state.accept(auth,'next'),401);
});
test('HTTP command handler rejects expired credentials after wall rollback',async t=>{
 const {state,advance}=fixture();state.pair();let handler;
 const server=createServer((req,res)=>handler(req,res));await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 t.after(()=>new Promise(resolve=>{server.closeAllConnections();server.close(resolve);}));
 const host='127.0.0.1:'+server.address().port;handler=remoteHandler(state,host,{allowPeer:()=>true});
 const post=()=>fetch('http://'+host+'/command',{method:'POST',headers:{Origin:'https://'+host,Authorization:auth,'Content-Type':'application/json'},body:JSON.stringify({command:'next'})});
 assert.equal((await post()).status,202);advance(-3600000,900000);
 assert.equal((await post()).status,401);assert.deepEqual(state.drain(),{active:false,commands:[]});
});
test('existing injectable clock and default real clock remain compatible',()=>{
 let now=0;const state=createRemoteState({now:()=>now,random:()=>token});state.pair();assert.equal(state.accept(auth,'next'),202);now=250;assert.equal(state.accept(auth,'prev'),202);now=900000;assert.equal(state.active(),false);
 const real=createRemoteState();const p=real.pair();assert.equal(real.accept('Bearer '+p.token,'next'),202);assert.equal(real.accept('Bearer '+p.token,'next'),429);assert.deepEqual(real.drain().commands,['next']);real.revoke();assert.equal(real.active(),false);
});
