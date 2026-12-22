import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newOtp,safeEqual,hmac,publicUser,escapeHtml} from '../src/utils/security.js';
test('OTP and signatures',()=>{assert.match(newOtp(),/^\d{5}$/);assert.equal(safeEqual(hmac('secret','a'),hmac('secret','a')),true);assert.equal(safeEqual('a','bb'),false)});
test('admin-visible DTO excludes secrets',()=>{const u=publicUser({_id:'a',name:'X',email:'x@y.com',password:'secret',verificationCode:'12345',resetPasswordToken:'secret',sessionVersion:1});assert.equal('password' in u,false);assert.equal('verificationCode' in u,false);assert.equal('resetPasswordToken' in u,false)});
test('escape template content',()=>assert.equal(escapeHtml('<script>'),'&lt;script&gt;'));
