// Copyright 2026 Gian Paolo Franceschini. All rights reserved.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createTour} from '../src/cinematic.mjs';
function setup(faults={}){
 let seq=0,next=0,arrival;const timers=new Map(),visits=[],reached=[];
 const tour=createTour({choose:()=>++next,visit:x=>visits.push(x),arrive:x=>{reached.push(x);faults.arrive?.();},fly:(_,a)=>arrival=a,speak:()=>true,cancel:()=>faults.cancel?.(),stopSpeech:()=>faults.stopSpeech?.(),delay:()=>faults.delay?faults.delay():10,speechLimit:20,schedule:(cb,ms)=>{timers.set(++seq,{cb,ms});return seq;},unschedule:id=>timers.delete(id)});
 return {tour,timers,visits,reached,arrive:()=>arrival(),tick(){const [id,{cb}]=timers.entries().next().value;timers.delete(id);cb();}};
}
test('asynchronous arrival failure pauses and permits resume without duplicate visit',()=>{
 let fail=true;const h=setup({arrive:()=>{if(fail)throw Error('arrival');}});
 h.tour.start();assert.doesNotThrow(h.arrive);assert.equal(h.tour.state,'paused');assert.equal(h.timers.size,0);
 fail=false;h.tour.resume();h.arrive();assert.equal(h.tour.state,'dwelling');assert.deepEqual(h.visits,[1]);assert.deepEqual(h.reached,[1]);h.tour.stop();
});
test('invalid dwell duration pauses rather than scheduling rapid advancement',()=>{
 for(const value of [NaN,-1,Infinity,2147483648]){const h=setup({delay:()=>value});h.tour.start();h.arrive();assert.equal(h.tour.state,'paused');assert.equal(h.timers.size,0);}
});
test('failed cancellation does not prevent stop or leave stale callbacks active',()=>{
 const h=setup({cancel:()=>{throw Error('camera');}});h.tour.start();assert.doesNotThrow(()=>h.tour.stop());h.arrive();assert.equal(h.tour.state,'idle');assert.equal(h.timers.size,0);assert.deepEqual(h.reached,[]);
});
test('speech timeout pauses if cancelling the speech engine fails',()=>{
 const h=setup({stopSpeech:()=>{throw Error('speech');}});h.tour.start();h.arrive();h.tick();assert.doesNotThrow(()=>h.tick());assert.deepEqual(h.visits,[1]);assert.equal(h.tour.state,'paused');assert.equal(h.timers.size,0);h.tour.stop();
});
