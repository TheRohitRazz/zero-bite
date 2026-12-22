import mongoose from 'mongoose';
export const Product=mongoose.model('Product',new mongoose.Schema({
 name:{type:String,required:true,trim:true,maxlength:100},description:{type:String,required:true,maxlength:1500},category:{type:String,required:true,maxlength:50},weight:{type:String,required:true,maxlength:30},pricePaise:{type:Number,required:true,min:100},stock:{type:Number,required:true,min:0},image:{type:String,default:''},active:{type:Boolean,default:true}
},{timestamps:true}));
