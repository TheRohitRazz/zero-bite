import mongoose from 'mongoose';
export const Settings=mongoose.model('Settings',new mongoose.Schema({
 key:{type:String,default:'store',unique:true},shopName:{type:String,default:'ZeroBite'},supportPhone:{type:String,default:''},supportEmail:{type:String,default:''},shopAddress:{type:String,default:''},
 shopLocation:{type:{type:String,enum:['Point']},coordinates:[Number]},deliveryBoundary:{type:{type:String,enum:['Polygon']},coordinates:[[[Number]]]},
 deliveryEnabled:{type:Boolean,default:false},deliveryFeePaise:{type:Number,default:0,min:0},minimumOrderPaise:{type:Number,default:0,min:0}
},{timestamps:true}));
export async function getSettings(){return Settings.findOneAndUpdate({key:'store'},{$setOnInsert:{key:'store'}},{upsert:true,new:true,setDefaultsOnInsert:true})}
