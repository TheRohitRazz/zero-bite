import {Router} from 'express';
import {z} from 'zod';
import {auth,admin} from '../middleware/auth.js';
import {Product} from '../models/Product.js';
import {Order} from '../models/Order.js';
import {User} from '../models/User.js';
import {getSettings} from '../models/Settings.js';
import {makeRing,validPoint} from '../utils/geo.js';
import {fail,publicUser} from '../utils/security.js';
import {reconcileOrder,verifyRefund} from '../services/payment.js';
export const adminRoutes=Router();
adminRoutes.use(auth,admin);
const productSchema=z.object({name:z.string().trim().min(2).max(100),description:z.string().trim().min(1).max(1500),category:z.string().trim().min(1).max(50),weight:z.string().trim().min(1).max(30),pricePaise:z.number().int().min(100).max(1000000),stock:z.number().int().min(0).max(100000),image:z.string().max(2000).refine(v=>!v||/^https:\/\//i.test(v),'Use an HTTPS image URL.'),active:z.boolean()});
adminRoutes.get('/dashboard',async(req,res)=>{
 const [users,products,orders,pending,sales,recent]=await Promise.all([User.countDocuments({role:'User',accountVerified:true}),Product.countDocuments({active:true}),Order.countDocuments(),Order.countDocuments({paymentStatus:'Paid',status:{$nin:['Delivered','Cancelled']}}),Order.aggregate([{$match:{paymentStatus:'Paid'}},{$group:{_id:null,total:{$sum:'$totalPaise'}}}]),Order.find().sort({createdAt:-1}).limit(8)]);
 res.json({users,products,orders,pending,salesPaise:sales[0]?.total||0,recent});
});
adminRoutes.get('/users',async(req,res)=>{
 const q=String(req.query.q||'').slice(0,100).replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
 const filter={role:'User',...(q?{$or:[{name:{$regex:q,$options:'i'}},{email:{$regex:q,$options:'i'}}]}:{})};
 const page=Math.max(1,Number(req.query.page)||1);
 const [users,total]=await Promise.all([User.find(filter).sort({createdAt:-1}).skip((page-1)*50).limit(50).select('name email role accountVerified blocked createdAt'),User.countDocuments(filter)]);
 const counts=await Order.aggregate([{$match:{user:{$in:users.map(u=>u._id)}}},{$group:{_id:'$user',count:{$sum:1}}}]);
 res.json({items:users.map(u=>({...publicUser(u),orders:counts.find(c=>String(c._id)===u.id)?.count||0})),total,page});
});
adminRoutes.patch('/users/:id',async(req,res)=>{
 const {blocked}=z.object({blocked:z.boolean()}).parse(req.body);
 const user=await User.findOneAndUpdate({_id:req.params.id,role:'User'},{$set:{blocked},$inc:{sessionVersion:1}},{new:true});
 if(!user)throw fail(404,'Customer not found.');res.json(publicUser(user));
});
adminRoutes.get('/products',async(req,res)=>res.json(await Product.find().sort({createdAt:-1})));
adminRoutes.post('/products',async(req,res)=>res.status(201).json(await Product.create(productSchema.parse(req.body))));
adminRoutes.put('/products/:id',async(req,res)=>{
 const data=productSchema.omit({stock:true}).parse(req.body);
 const p=await Product.findByIdAndUpdate(req.params.id,data,{new:true,runValidators:true});if(!p)throw fail(404,'Product not found.');res.json(p);
});
adminRoutes.patch('/products/:id/stock',async(req,res)=>{
 const {change}=z.object({change:z.number().int().min(-100000).max(100000)}).parse(req.body);
 const p=await Product.findOneAndUpdate({_id:req.params.id,stock:{$gte:Math.max(0,-change)}},{$inc:{stock:change}},{new:true});if(!p)throw fail(400,'Invalid stock change.');res.json(p);
});
adminRoutes.delete('/products/:id',async(req,res)=>{const p=await Product.findByIdAndUpdate(req.params.id,{active:false},{new:true});if(!p)throw fail(404,'Product not found.');res.json(p)});
adminRoutes.get('/orders',async(req,res)=>{
 const filter={};
 if(req.query.user)filter.user=z.string().regex(/^[a-f\d]{24}$/i).parse(req.query.user);
 if(req.query.payment)filter.paymentStatus=z.enum(['Pending','Paid','Expired','Refunded']).parse(req.query.payment);
 const page=Math.max(1,Number(req.query.page)||1);
 const [items,total]=await Promise.all([Order.find(filter).sort({createdAt:-1}).skip((page-1)*50).limit(50),Order.countDocuments(filter)]);
 res.json({items,total,page});
});
adminRoutes.get('/orders/:id',async(req,res)=>{const o=await Order.findById(req.params.id);if(!o)throw fail(404,'Order not found.');res.json(o)});
adminRoutes.patch('/orders/:id/status',async(req,res)=>{
 const {status}=z.object({status:z.enum(['Preparing','Out for Delivery','Delivered'])}).parse(req.body);
 const previous={Preparing:'Confirmed','Out for Delivery':'Preparing',Delivered:'Out for Delivery'}[status];
 const o=await Order.findOneAndUpdate({_id:req.params.id,paymentStatus:'Paid',status:previous},{$set:{status},$push:{history:{status}}},{new:true});
 if(!o)throw fail(409,'Invalid status transition or payment not verified.');res.json(o);
});
adminRoutes.post('/orders/:id/reconcile',async(req,res)=>{const o=await Order.findById(req.params.id);if(!o)throw fail(404,'Order not found.');res.json(await reconcileOrder(o))});
adminRoutes.post('/orders/:id/refund-check',async(req,res)=>{const o=await Order.findById(req.params.id);if(!o)throw fail(404,'Order not found.');res.json(await verifyRefund(o))});
adminRoutes.get('/settings',async(req,res)=>res.json(await getSettings()));
adminRoutes.put('/settings',async(req,res)=>{
 const data=z.object({shopName:z.string().trim().min(2).max(60),supportPhone:z.string().trim().regex(/^(?:\+91)?[6-9]\d{9}$/),supportEmail:z.union([z.string().email().max(254),z.literal('')]),shopAddress:z.string().trim().min(3).max(300),shopLocation:z.array(z.number()).length(2).refine(validPoint),boundary:z.array(z.array(z.number()).length(2)),deliveryEnabled:z.boolean(),deliveryFeePaise:z.number().int().min(0).max(100000),minimumOrderPaise:z.number().int().min(0).max(100000)}).parse(req.body);
 let ring;try{ring=makeRing(data.boundary,data.shopLocation);}catch(e){throw fail(400,e.message)}
 const settings=await getSettings();Object.assign(settings,{shopName:data.shopName,supportPhone:data.supportPhone,supportEmail:data.supportEmail,shopAddress:data.shopAddress,shopLocation:{type:'Point',coordinates:data.shopLocation},deliveryBoundary:{type:'Polygon',coordinates:[ring]},deliveryEnabled:data.deliveryEnabled,deliveryFeePaise:data.deliveryFeePaise,minimumOrderPaise:data.minimumOrderPaise});await settings.save();res.json(settings);
});
