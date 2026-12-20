import test from 'node:test';
import assert from 'node:assert/strict';
import {chooseCover} from '../src/menu-cover.js';
test('rare cover threshold, repeat prevention and all four portraits',()=>{
 let last;
 const storage=()=>({getItem:()=>last,setItem:(_,v)=>last=v});
 assert.equal(chooseCover(()=>.00999,storage),'peshik');
 assert.equal(chooseCover(()=>0,storage),'boris');
 assert.equal(chooseCover(()=>.01,storage),'lady');
 const seen=new Set();
 for(const n of [.1,.3,.6,.9])seen.add(chooseCover(()=>n,()=>{throw Error()}));
 assert.equal(seen.size,4);
});
