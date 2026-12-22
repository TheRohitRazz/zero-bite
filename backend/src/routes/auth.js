import {Router} from 'express';
import {z} from 'zod';
import rateLimit from 'express-rate-limit';
import {User} from '../models/User.js';
import {auth,setSession,clearSession} from '../middleware/auth.js';
import {config} from '../config.js';
import {fail,hmac,newOtp,sha256,randomToken,publicUser,safeEqual} from '../utils/security.js';
import {sendEmail,generateVerificationOtpEmailTemplate,generateForgotPasswordEmailTemplate} from '../services/email.js';
export const authRoutes=Router();
const email=z.string().trim().email().max(254).transform(v=>v.toLowerCase());
const password=z.string().min(8).max(72).refine(v=>Buffer.byteLength(v)<=72,'Password must be at most 72 bytes.');
const throttle=rateLimit({windowMs:15*60*1000,limit:30,standardHeaders:'draft-7',legacyHeaders:false,message:{message:'Too many requests. Please try again later.'}});
authRoutes.use(throttle);
const otpHash=(id,code)=>hmac(config.otp,`${id}:${code}`);
async function issueOtp(user){
 const code=newOtp();
 user.verificationCode=otpHash(user.id,code);user.verificationCodeExpire=new Date(Date.now()+900000);user.verificationAttempts=0;user.verificationSentAt=new Date();
 await user.save();
 await sendEmail({email:user.email,subject:'ZeroBite email verification',message:generateVerificationOtpEmailTemplate(code)});
}
authRoutes.post('/register',async(req,res)=>{
 const data=z.object({name:z.string().trim().min(2).max(80),email,password}).parse(req.body);
 let user=await User.findOne({email:data.email}).select('+verificationSentAt');
 if(user)throw fail(409,user.accountVerified?'This email is already registered. Sign in.':'Registration pending. Verify your email or resend OTP. If you did not create this registration, use the restart option.');
 user=new User(data);await issueOtp(user);
 res.status(201).json({message:'Verification code sent.',email:user.email});
});
authRoutes.post('/resend-otp',async(req,res)=>{
 const data=z.object({email,password:password.optional(),name:z.string().trim().min(2).max(80).optional()}).parse(req.body);
 const user=await User.findOne({email:data.email,accountVerified:false,blocked:false}).select('+verificationSentAt +verificationCode +verificationAttempts +verificationCodeExpire +password');
 if(!user)throw fail(400,'No pending registration found.');
 if(user.verificationSentAt&&Date.now()-user.verificationSentAt.getTime()<60000)throw fail(429,'Please wait 60 seconds before requesting a new code.');
 // Restart changes the pending registration only. Old OTP becomes invalid.
 if(!data.password||!data.name)throw fail(400,'Return to signup to request a new code using your name and password.');
 const {default:bcrypt}=await import('bcryptjs');const passwordHash=await bcrypt.hash(data.password,12);const code=newOtp();
 const updated=await User.findOneAndUpdate({_id:user._id,accountVerified:false,blocked:false,$or:[{verificationSentAt:{$lte:new Date(Date.now()-60000)}},{verificationSentAt:{$exists:false}}]},{$set:{name:data.name,password:passwordHash,verificationCode:otpHash(user.id,code),verificationCodeExpire:new Date(Date.now()+900000),verificationAttempts:0,verificationSentAt:new Date()}},{new:true});
 if(!updated)throw fail(409,'Registration changed. Please wait or sign in.');
 await sendEmail({email:updated.email,subject:'ZeroBite email verification',message:generateVerificationOtpEmailTemplate(code)});
 res.json({message:'New code sent.'});
});
authRoutes.post('/verify-otp',async(req,res)=>{
 const data=z.object({email,otp:z.string().regex(/^\d{5}$/),password}).parse(req.body);
 const user=await User.findOne({email:data.email,accountVerified:false,blocked:false}).select('+password +verificationCode +verificationCodeExpire +verificationAttempts +sessionVersion');
 if(!user||!user.verificationCode||user.verificationCodeExpire<Date.now())throw fail(400,'Code expired or invalid. Request another code.');
 if(user.verificationAttempts>=5)throw fail(429,'Too many incorrect attempts. Request another code.');
 // Require the original registration password as well as the email OTP.
 const claimed=await User.findOneAndUpdate({_id:user._id,accountVerified:false,verificationCode:user.verificationCode,verificationAttempts:{$lt:5},verificationCodeExpire:{$gt:new Date()}},{$inc:{verificationAttempts:1}},{new:true});
 if(!claimed||!safeEqual(user.verificationCode,otpHash(user.id,data.otp))||!await user.comparePassword(data.password))throw fail(400,'Invalid verification code or signup credentials.');
 const verified=await User.findOneAndUpdate({_id:user._id,accountVerified:false,verificationCode:user.verificationCode,verificationCodeExpire:{$gt:new Date()}},{$set:{accountVerified:true},$unset:{verificationCode:1,verificationCodeExpire:1,verificationAttempts:1,verificationSentAt:1}},{new:true}).select('+sessionVersion');
 if(!verified)throw fail(400,'Registration changed. Request a new code.');
 setSession(res,verified);res.json({user:publicUser(verified)});
});
authRoutes.post('/login',async(req,res)=>{
 const data=z.object({email,password}).parse(req.body);
 const user=await User.findOne({email:data.email}).select('+password +sessionVersion');
 if(!user||!await user.comparePassword(data.password))throw fail(401,'Incorrect email or password.');
 if(!user.accountVerified)throw fail(403,'Verify your email before signing in. Return to signup to resend your code.');
 if(user.blocked)throw fail(403,'Account blocked. Contact ZeroBite.');
 setSession(res,user);res.json({user:publicUser(user)});
});
authRoutes.post('/logout',(_req,res)=>{clearSession(res);res.json({message:'Signed out.'})});
authRoutes.get('/me',auth,(req,res)=>res.json({user:publicUser(req.user)}));
authRoutes.post('/forgot-password',async(req,res)=>{
 const data=z.object({email}).parse(req.body);
 const user=await User.findOne({email:data.email,accountVerified:true,blocked:false});
 if(user){
  const token=randomToken();user.resetPasswordToken=sha256(token);user.resetPasswordExpire=new Date(Date.now()+900000);await user.save();
  try{await sendEmail({email:user.email,subject:'Reset your ZeroBite password',message:generateForgotPasswordEmailTemplate(`${config.appUrl}/reset-password/${token}`,user.name)})}catch{console.error('Password reset email could not be sent.')}
 }
 res.json({message:'If the account exists, a reset email will be sent.'});
});
authRoutes.post('/reset-password/:token',async(req,res)=>{
 const data=z.object({password}).parse(req.body);const token=z.string().regex(/^[a-f0-9]{64}$/).parse(req.params.token);
 const user=await User.findOne({resetPasswordToken:sha256(token),resetPasswordExpire:{$gt:new Date()},accountVerified:true,blocked:false}).select('+password +sessionVersion');
 if(!user)throw fail(400,'Reset link is invalid or expired.');
 // Atomic one-time reset, hash before direct update (pre-save does not run for updates).
 const {default:bcrypt}=await import('bcryptjs');const hash=await bcrypt.hash(data.password,12);
 const updated=await User.findOneAndUpdate({_id:user._id,resetPasswordToken:sha256(token),resetPasswordExpire:{$gt:new Date()}},{$set:{password:hash},$inc:{sessionVersion:1},$unset:{resetPasswordToken:1,resetPasswordExpire:1}});
 if(!updated)throw fail(400,'Reset link already used.');clearSession(res);res.json({message:'Password reset. Sign in again.'});
});
