import {test} from 'node:test';
import assert from 'node:assert/strict';
import {insidePolygon,makeRing,serviceable,validPoint} from '../src/utils/geo.js';
const shop=[85,25],pts=[[84.99,24.99],[85.01,24.99],[85.01,25.01],[84.99,25.01]];
test('closes ring, accepts shop and border, rejects outside',()=>{const ring=makeRing(pts,shop);assert.deepEqual(ring[0],ring.at(-1));assert.equal(insidePolygon(shop,ring),true);assert.equal(insidePolygon([85.01,25],ring),true);assert.equal(insidePolygon([85.02,25],ring),false)});
test('disabled delivery blocks inside point',()=>{assert.equal(serviceable({deliveryEnabled:false,deliveryBoundary:{coordinates:[makeRing(pts,shop)]}},shop),false)});
test('reject malformed and crossing boundary',()=>{assert.equal(validPoint([NaN,2]),false);assert.throws(()=>makeRing([pts[0],pts[2],pts[1],pts[3]],shop));assert.throws(()=>makeRing(pts,[85.2,25]))});
test('concave boundary',()=>{const ring=makeRing([[84.99,24.99],[85.02,24.99],[85.02,25],[85,25],[85,25.02],[84.99,25.02]],[84.995,25]);assert.equal(insidePolygon([85.01,25.01],ring),false)});
