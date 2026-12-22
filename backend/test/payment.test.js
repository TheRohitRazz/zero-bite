import {test} from 'node:test';
import assert from 'node:assert/strict';
import {paidPayment} from '../src/services/payment.js';
import {User} from '../src/models/User.js';
test('only exact captured INR payment with no refund confirms order',()=>{
 const order={totalPaise:4900};
 const correct={id:'pay_test',amount:4900,currency:'INR',status:'captured',amount_refunded:0};
 assert.equal(paidPayment([{...correct,amount:4800},{...correct,status:'authorized'},{...correct,currency:'USD'},{...correct,amount_refunded:100}],order),undefined);
 assert.equal(paidPayment([correct],order),correct);
});
test('serialized user model hides password OTP and reset token',()=>{
 const u=new User({name:'Customer',email:'test@example.com',password:'hidden',verificationCode:'hidden',resetPasswordToken:'hidden',sessionVersion:0});
 const json=u.toJSON();for(const field of ['password','verificationCode','resetPasswordToken','sessionVersion'])assert.ok(!(field in json));
});
