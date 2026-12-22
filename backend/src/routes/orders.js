import {Router} from 'express';
import mongoose from 'mongoose';
import {z} from 'zod';
import rateLimit from 'express-rate-limit';
import {auth} from '../middleware/auth.js';
import {Product} from '../models/Product.js';
import {Order} from '../models/Order.js';
import {getSettings} from '../models/Settings.js';
import {validPoint,serviceable} from '../utils/geo.js';
import {fail} from '../utils/security.js';
import {assertPaymentConfigured,createQr,reconcileOrder} from '../services/payment.js';
export const orderRoutes=Router();
orderRoutes.use(auth);
const id=z.string().regex(/^[a-f\d]{24}$/i);
const checkoutSchema=z.object({
 requestId:z.string().uuid(),
 items:z.array(z.object({productId:id,quantity:z.number().int().min(1).max(50)})).min(1).max(30),
 address:z.object({name:z.string().trim().min(2).max(80),phone:z.string().regex(/^[6-9]\d{9}$/),street:z.string().trim().min(5).max(300),landmark:z.string().trim().max(100).default(''),pincode:z.string().regex(/^\d{6}$/),coordinates:z.array(z.number()).length(2).refine(validPoint)})
});
orderRoutes.post('/',rateLimit({windowMs:60000,limit:10,keyGenerator:req=>String(req.user._id),message:{message:'Too many checkout attempts.'}}),async(req,res)=>{
 const data=checkoutSchema.parse(req.body);
 const existing=await Order.findOne({user:req.user._id,requestId:data.requestId});if(existing)return res.json(existing);
 assertPaymentConfigured();
 const settings=await getSettings();
 if(!settings.supportPhone)throw fail(503,'Store contact number is not configured.');
 if(!serviceable(settings,data.address.coordinates))throw fail(400,'Sorry! Delivery is not available at this location.');
 const quantities=new Map();for(const i of data.items)quantities.set(i.productId,(quantities.get(i.productId)||0)+i.quantity);
 if([...quantities.values()].some(q=>q>50))throw fail(400,'Maximum 50 packs per product.');
 const session=await mongoose.startSession();let order;
 try{await session.withTransaction(async()=>{
  const prior=await Order.findOne({user:req.user._id,requestId:data.requestId}).session(session);if(prior){order=prior;return;}
  const pending=await Order.countDocuments({user:req.user._id,paymentStatus:'Pending'}).session(session);
  if(pending>=3)throw fail(409,'Finish or wait for existing payment requests to expire.');
  const items=[];
  for(const [productId,quantity] of quantities){
   const p=await Product.findOneAndUpdate({_id:productId,active:true,stock:{$gte:quantity}},{$inc:{stock:-quantity}},{session});
   if(!p)throw fail(409,'A product is unavailable or has insufficient stock.');
   items.push({productId,name:p.name,weight:p.weight,pricePaise:p.pricePaise,quantity});
  }
  const subtotalPaise=items.reduce((sum,i)=>sum+i.pricePaise*i.quantity,0);
  if(subtotalPaise<settings.minimumOrderPaise)throw fail(400,'Minimum order is ₹'+settings.minimumOrderPaise/100);
  [order]=await Order.create([{user:req.user._id,customerEmail:req.user.email,requestId:data.requestId,items,address:data.address,subtotalPaise,deliveryFeePaise:settings.deliveryFeePaise,totalPaise:subtotalPaise+settings.deliveryFeePaise,expiresAt:new Date(Date.now()+20*60*1000),history:[{status:'Pending Payment'}]}],{session});
 });}catch(e){if(e.code===11000){const old=await Order.findOne({user:req.user._id,requestId:data.requestId});if(old)return res.json(old)}throw e;}finally{await session.endSession()}
 // Claim QR creation with a conditional write; never create two QR codes for the same order.
 const claimed=await Order.findOneAndUpdate({_id:order._id,qrState:'Creating',qrId:{$exists:false},paymentStatus:'Pending'},{$set:{qrState:'Error'}},{new:true});
 if(!claimed)return res.json(await Order.findById(order._id));
 try{
 const qr=await createQr(claimed);
 if(!qr.id||!qr.image_url||qr.fixed_amount!==true||qr.usage!=='single_use'||qr.payment_amount!==claimed.totalPaise)throw Error('Invalid fixed-amount QR response');
 order=await Order.findOneAndUpdate({_id:order._id,paymentStatus:'Pending'},{$set:{qrId:qr.id,qrImageUrl:qr.image_url,qrState:'Ready',...(Number.isFinite(qr.close_by)?{expiresAt:new Date(qr.close_by*1000)}:{})}},{new:true});
 }catch(e){console.error('QR unavailable:',claimed.id,e.message);order=await Order.findById(claimed._id);}
 res.status(201).json(order);
});
orderRoutes.get('/',async(req,res)=>res.json(await Order.find({user:req.user._id}).sort({createdAt:-1}).limit(100)));
orderRoutes.get('/:id',async(req,res)=>{const order=await Order.findOne({_id:req.params.id,user:req.user._id});if(!order)throw fail(404,'Order not found.');res.json(order)});
orderRoutes.post('/:id/reconcile',rateLimit({windowMs:60000,limit:15,keyGenerator:req=>String(req.user._id),message:{message:'Please wait before checking again.'}}),async(req,res)=>{
 const order=await Order.findOne({_id:req.params.id,user:req.user._id});
 if(!order)throw fail(404,'Order not found.');res.json(await reconcileOrder(order));
});
