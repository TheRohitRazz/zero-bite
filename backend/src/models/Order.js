import mongoose from 'mongoose';
const item=new mongoose.Schema({productId:{type:mongoose.Schema.Types.ObjectId,ref:'Product',required:true},name:String,weight:String,pricePaise:Number,quantity:Number},{_id:false});
const address=new mongoose.Schema({name:String,phone:String,street:String,landmark:String,pincode:String,coordinates:[Number]},{_id:false});
const schema=new mongoose.Schema({
 user:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true,index:true},customerEmail:String,requestId:{type:String,required:true},items:[item],address,
 subtotalPaise:Number,deliveryFeePaise:Number,totalPaise:Number,
 paymentStatus:{type:String,enum:['Pending','Paid','Expired','Refunded'],default:'Pending',index:true},
 status:{type:String,enum:['Pending Payment','Confirmed','Preparing','Out for Delivery','Delivered','Cancelled'],default:'Pending Payment'},
 qrId:{type:String,index:{unique:true,sparse:true}},qrImageUrl:String,qrState:{type:String,enum:['Creating','Ready','Error'],default:'Creating'},
 paymentId:{type:String,index:{unique:true,sparse:true}},expiresAt:{type:Date,index:true},paidAt:Date,stockReleased:{type:Boolean,default:false},confirmationEmailSentAt:Date,confirmationEmailClaimedAt:Date,
 history:[{status:String,at:{type:Date,default:Date.now},_id:false}]
},{timestamps:true});
schema.index({user:1,requestId:1},{unique:true});
export const Order=mongoose.model('Order',schema);
