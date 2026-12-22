import mongoose from 'mongoose';
import {config,checkConfig} from './config.js';
import {User} from './models/User.js';
checkConfig();
const email=process.env.ADMIN_EMAIL?.trim().toLowerCase(),password=process.env.ADMIN_PASSWORD,name=process.env.ADMIN_NAME||'ZeroBite Admin';
if(!email||!/^\S+@\S+\.\S+$/.test(email)||!password||password.length<12||Buffer.byteLength(password)>72)throw Error('Set ADMIN_EMAIL and a strong 12–72 byte ADMIN_PASSWORD.');
await mongoose.connect(config.mongo);
try{
 await User.init();
 const existing=await User.findOne({email});
 if(existing)throw Error('Email already exists. Use a new dedicated admin email; no automatic role promotion.');
 await User.create({name,email,password,role:'Admin',accountVerified:true});console.log('Admin account created:',email);
}finally{await mongoose.disconnect()}
