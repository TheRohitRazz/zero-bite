import mongoose from 'mongoose';
import {config} from '../config.js';
import {Order} from '../models/Order.js';
import {Product} from '../models/Product.js';
import {getSettings} from '../models/Settings.js';
import {fail} from '../utils/security.js';
import {sendEmail,orderTemplate} from './email.js';

export function assertPaymentConfigured(){
 if(!config.razor.key||!config.razor.secret||!config.razor.webhook)throw fail(503,'Online payment is not configured. Contact ZeroBite.');
}
export async function razor(path,method='GET',body){
 assertPaymentConfigured();
 let response;
 try {response=await fetch('https://api.razorpay.com/v1'+path,{method,headers:{Authorization:'Basic '+Buffer.from(config.razor.key+':'+config.razor.secret).toString('base64'),'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(15000)})} catch {throw fail(502,'Payment provider is temporarily unavailable.');}
 const data=await response.json();
 if(!response.ok){console.error('Razorpay request failed',response.status,data.error?.code);throw fail(502,'Payment provider rejected the request. Check your merchant QR activation and keys.')}
 return data;
}
export async function createQr(order){
 return razor('/payments/qr_codes','POST',{type:'upi_qr',name:'ZeroBite',usage:'single_use',fixed_amount:true,payment_amount:order.totalPaise,description:'ZeroBite order '+order.id,close_by:Math.floor(order.expiresAt.getTime()/1000),notes:{order_id:order.id}});
}
export function paidPayment(payments,order){return payments.find(p=>p.status==='captured'&&p.currency==='INR'&&p.amount===order.totalPaise&&p.id&&(!p.amount_refunded||p.amount_refunded===0))}
async function notifyOrder(order){
 // Atomic claim prevents simultaneous polling/webhook sends. Failed delivery retries on reconciliation.
 const claim=await Order.findOneAndUpdate({_id:order._id,paymentStatus:'Paid',confirmationEmailSentAt:{$exists:false},$or:[{confirmationEmailClaimedAt:{$exists:false}},{confirmationEmailClaimedAt:{$lt:new Date(Date.now()-300000)}}]},{$set:{confirmationEmailClaimedAt:new Date()}},{new:true});
 if(!claim)return;
 try{const settings=await getSettings();await sendEmail({email:claim.customerEmail,subject:'ZeroBite order confirmed — '+claim.id,message:orderTemplate(claim,settings)});
 await Order.updateOne({_id:claim._id},{$set:{confirmationEmailSentAt:new Date()},$unset:{confirmationEmailClaimedAt:1}});
 }catch{console.error('Order confirmation email failed; will retry',claim.id);await Order.updateOne({_id:claim._id},{$unset:{confirmationEmailClaimedAt:1}});}
}
export async function confirmPayment(order,payment){
 const updated=await Order.findOneAndUpdate({_id:order._id,paymentStatus:'Pending',stockReleased:false,qrId:order.qrId},{$set:{paymentStatus:'Paid',status:'Confirmed',paymentId:payment.id,paidAt:new Date()},$push:{history:{status:'Confirmed'}}},{new:true});
 if(updated)await notifyOrder(updated);
 return updated||Order.findById(order._id);
}
async function releaseStock(order){
 const session=await mongoose.startSession();
 try{await session.withTransaction(async()=>{
  const claimed=await Order.findOneAndUpdate({_id:order._id,paymentStatus:'Pending',stockReleased:false},{$set:{paymentStatus:'Expired',status:'Cancelled',stockReleased:true},$push:{history:{status:'Cancelled'}}},{session,new:true});
  if(!claimed)return;
  for(const i of claimed.items)await Product.updateOne({_id:i.productId},{$inc:{stock:i.quantity}},{session});
 });}finally{await session.endSession()}
}
export async function reconcileOrder(order){
 if(order.paymentStatus==='Paid'){if(!order.confirmationEmailSentAt)await notifyOrder(order);return Order.findById(order._id)}
 if(order.paymentStatus!=='Pending')return order;
 if(!order.qrId){
  // Failed/abandoned creation never exposed a QR to the customer. Wait past its expiry.
  if(order.expiresAt.getTime()+120000<Date.now())await releaseStock(order);
  return Order.findById(order._id);
 }
 const path='/payments/qr_codes/'+encodeURIComponent(order.qrId);
 let result=await razor(path+'/payments?count=100');
 let payment=paidPayment(result.items||[],order);
 if(payment)return confirmPayment(order,payment);
 if(order.expiresAt.getTime()+120000<Date.now()){
  // Never release a reservation if gateway reports a potentially unsettled payment.
  let qr=await razor(path);
  if(qr.status==='active')await razor(path+'/close','POST');
  qr=await razor(path);
  result=await razor(path+'/payments?count=100');
  payment=paidPayment(result.items||[],order);
  if(payment)return confirmPayment(order,payment);
  if(qr.status==='closed' && !(result.items||[]).some(p=>!['failed','refunded'].includes(p.status)) && Number(qr.payments_count_received||0)===0)await releaseStock(order);
 }
 return Order.findById(order._id);
}
export async function verifyRefund(order){
 if(order.paymentStatus!=='Paid'||!order.paymentId)throw fail(400,'Order is not paid.');
 const payment=await razor('/payments/'+encodeURIComponent(order.paymentId));
 if(payment.refund_status!=='full'||payment.amount_refunded!==order.totalPaise)throw fail(400,'Full refund not confirmed by Razorpay. Refund in the merchant dashboard first.');
 const updated=await Order.findOneAndUpdate({_id:order._id,paymentStatus:'Paid'},{$set:{paymentStatus:'Refunded',status:'Cancelled'},$push:{history:{status:'Cancelled'}}},{new:true});
 return updated||Order.findById(order._id);
}
let busy=false;
export async function runReconciliation(){
 if(busy)return;busy=true;
 try{
 const orders=await Order.find({$or:[{paymentStatus:'Pending',expiresAt:{$lt:new Date(Date.now()-120000)}},{paymentStatus:'Paid',confirmationEmailSentAt:{$exists:false}}]}).sort({updatedAt:1}).limit(30);
 for(const order of orders){try{await reconcileOrder(order)}catch(e){console.error('Reconciliation pending:',order.id,e.message)}}
 }catch(e){console.error('Reconciliation error:',e.message)}finally{busy=false}
}
