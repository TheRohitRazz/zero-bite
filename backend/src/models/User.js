import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import {config} from '../config.js';
const schema=new mongoose.Schema({
 name:{type:String,required:true,trim:true,maxlength:80},email:{type:String,required:true,lowercase:true,trim:true,unique:true},
 password:{type:String,required:true,select:false},role:{type:String,enum:['Admin','User'],default:'User'},accountVerified:{type:Boolean,default:false},
 blocked:{type:Boolean,default:false},sessionVersion:{type:Number,default:0,select:false},
 verificationCode:{type:String,select:false},verificationCodeExpire:{type:Date,select:false},
 verificationAttempts:{type:Number,default:0,select:false},verificationSentAt:{type:Date,select:false},
 resetPasswordToken:{type:String,select:false},resetPasswordExpire:{type:Date,select:false}
},{timestamps:true});
schema.pre('save',async function(){if(this.isModified('password'))this.password=await bcrypt.hash(this.password,12)});
schema.methods.comparePassword=function(p){return bcrypt.compare(p,this.password)};
schema.methods.generateToken=function(){return jwt.sign({sub:String(this._id),v:this.sessionVersion||0},config.jwt,{expiresIn:'7d',algorithm:'HS256'})};
schema.set('toJSON',{transform:(_doc,out)=>{for(const k of ['password','verificationCode','verificationCodeExpire','verificationAttempts','verificationSentAt','resetPasswordToken','resetPasswordExpire','sessionVersion','__v'])delete out[k];return out}});
export const User=mongoose.model('User',schema);
