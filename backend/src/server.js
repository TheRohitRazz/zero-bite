import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {ZodError} from 'zod';
import {config,checkConfig} from './config.js';
import {authRoutes} from './routes/auth.js';
import {storeRoutes} from './routes/store.js';
import {adminRoutes} from './routes/admin.js';
import {orderRoutes} from './routes/orders.js';
import {Order} from './models/Order.js';
import {User} from './models/User.js';
import {Product} from './models/Product.js';
import {Settings} from './models/Settings.js';
import {reconcileOrder,runReconciliation} from './services/payment.js';
import {hmac,safeEqual,fail} from './utils/security.js';
checkConfig();
await mongoose.connect(config.mongo);
console.log("MONGODB connected");

app.use(cors({
    origin: process.env.APP_URL,
    credentials: true
}));

await Promise.all([Order.init(),User.init(),Product.init(),Settings.init()]);
const app=express();
app.disable('x-powered-by');
if(config.production)app.set('trust proxy',1);
app.use(helmet({contentSecurityPolicy:{directives:{defaultSrc:["'self'"],imgSrc:["'self'",'data:','https:'],styleSrc:["'self'","'unsafe-inline'"],scriptSrc:["'self'"],connectSrc:["'self'"],fontSrc:["'self'",'data:'],upgradeInsecureRequests:config.production?[]:null}}}));
app.post('/api/payments/webhook',express.raw({type:'application/json',limit:'100kb'}),async(req,res)=>{
 if(!config.razor.webhook||!Buffer.isBuffer(req.body)||!safeEqual(hmac(config.razor.webhook,req.body),req.get('x-razorpay-signature')))throw fail(401,'Invalid webhook signature.');
 let event;try{event=JSON.parse(req.body.toString())}catch{throw fail(400,'Invalid webhook body.')}
 if(event.event==='qr_code.credited'||event.event==='qr_code.closed'){
  const qrId=event.payload?.qr_code?.entity?.id;
  if(qrId){const order=await Order.findOne({qrId});if(order)await reconcileOrder(order);else if(event.event==='qr_code.credited')throw fail(503,'QR not yet recorded. Retry later.')}
 }
 res.json({received:true});
});
app.use(express.json({limit:'100kb'}),cookieParser());
app.use('/api',(req,res,next)=>{
 res.set('Cache-Control','no-store');
 if(!['GET','HEAD','OPTIONS'].includes(req.method)&&req.get('origin')!==config.appUrl)return next(fail(403,'Invalid request origin.'));
 next();
});
app.use('/api',rateLimit({windowMs:60000,limit:180,message:{message:'Too many requests.'}}));
app.get('/api/health',(_req,res)=>res.json({ok:true}));
app.use('/api/auth',authRoutes);
app.use('/api',storeRoutes);
app.use('/api/orders',orderRoutes);
app.use('/api/admin',adminRoutes);
app.use('/api',(_req,res)=>res.status(404).json({message:'API route not found.'}));
const dist=fileURLToPath(new URL('../../frontend/dist/',import.meta.url));
if(config.production){app.use(express.static(dist));app.get(/.*/,(_req,res)=>res.sendFile(path.join(dist,'index.html')));}
app.use((err,req,res,next)=>{
 if(err instanceof ZodError)return res.status(400).json({message:err.issues[0]?.message||'Invalid input.'});
 if(err.name==='CastError')return res.status(400).json({message:'Invalid resource ID.'});
 if(err.code===11000)return res.status(409).json({message:'Record already exists.'});
 const status=err.status||500;if(status>=500)console.error(err.message);
 res.status(status).json({message:err.status?err.message:'Something went wrong. Please try again.'});
});
app.listen(config.port,()=>console.log('ZeroBite API listening on '+config.port));
setInterval(runReconciliation,60000).unref();runReconciliation();
