import mongoose from 'mongoose';
import {config,checkConfig} from './config.js';
import {Product} from './models/Product.js';
import {getSettings} from './models/Settings.js';
checkConfig();await mongoose.connect(config.mongo);
console.log("MONGODB connected");

try{
 await getSettings();
 for(const p of [

 {name:'Classic Banana Chips',description:'Crisp, golden banana chips with a light salted finish.',category:'Banana Chips',weight:'100 g',pricePaise:4900,stock:30},
 {name:'Masala Banana Chips',description:'Crunchy banana chips with a savoury masala kick.',category:'Banana Chips',weight:'100 g',pricePaise:5900,stock:30},
 {name:'Salted Crunch Sticks',description:'Light and crunchy savoury snack sticks.',category:'Crunchy Snacks',weight:'50 g',pricePaise:2000,stock:30},
 {name:'Spicy Crunch Mix',description:'A bold, spicy snack mix for your tea-time cravings.',category:'Crunchy Snacks',weight:'100 g',pricePaise:7900,stock:30}
 ])await Product.updateOne({name:p.name},{$setOnInsert:p},{upsert:true});
 console.log('Example products added. Edit names, prices, stock, descriptions and images in admin.');
}finally{await mongoose.disconnect()}



//  {name:'Classic Banana Chips',description:'Crisp, golden banana chips with a light salted finish.',category:'Banana Chips',weight:'100 g',pricePaise:4900,stock:30},
//  {name:'Masala Banana Chips',description:'Crunchy banana chips with a savoury masala kick.',category:'Banana Chips',weight:'100 g',pricePaise:5900,stock:30},
//  {name:'Salted Crunch Sticks',description:'Light and crunchy savoury snack sticks.',category:'Crunchy Snacks',weight:'50 g',pricePaise:2000,stock:30},
//  {name:'Spicy Crunch Mix',description:'A bold, spicy snack mix for your tea-time cravings.',category:'Crunchy Snacks',weight:'100 g',pricePaise:7900,stock:30}