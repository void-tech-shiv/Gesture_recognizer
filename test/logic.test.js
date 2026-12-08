import test from 'node:test';import assert from 'node:assert/strict';import {handBox,gestureLabel,mean} from '../src/logic.js';
test('normalized points convert to bounded pixels',()=>{assert.deepEqual(handBox([{x:-.2,y:.1},{x:1.2,y:.8}],100,100),{x:0,y:10,width:100,height:70});assert.equal(handBox([],100,100),null);});
test('low confidence and None are unknown',()=>{assert.equal(gestureLabel([{categoryName:'Victory',score:.4}],.5),'Unknown');assert.equal(gestureLabel([{categoryName:'None',score:.99}],.5),'Unknown');assert.equal(gestureLabel([{categoryName:'Victory',score:.9}],.5),'Victory');});
test('mean',()=>{assert.equal(mean([2,4]),3);assert.equal(mean([]),0);});
