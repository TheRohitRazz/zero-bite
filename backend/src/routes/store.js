import {Router} from 'express';
import {z} from 'zod';
import {Product} from '../models/Product.js';
import {getSettings} from '../models/Settings.js';
import {serviceable,validPoint} from '../utils/geo.js';
import {fail} from '../utils/security.js';
export const storeRoutes=Router();
storeRoutes.get('/products',async(req,res)=>res.json(await Product.find({active:true}).sort({createdAt:-1})));
storeRoutes.get('/products/:id',async(req,res)=>{const p=await Product.findOne({_id:req.params.id,active:true});if(!p)throw fail(404,'Product not found.');res.json(p)});
storeRoutes.get('/settings',async(req,res)=>res.json(await getSettings()));
storeRoutes.post('/delivery/check',async(req,res)=>{
 const {coordinates}=z.object({coordinates:z.array(z.number()).length(2).refine(validPoint)}).parse(req.body);
 res.json({available:serviceable(await getSettings(),coordinates)});
});
