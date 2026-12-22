import jwt from 'jsonwebtoken';
import {User} from '../models/User.js';
import {config} from '../config.js';
import {fail} from '../utils/security.js';
const cookieOptions={httpOnly:true,sameSite:'lax',secure:config.production,path:'/'};
export const setSession=(res,user)=>res.cookie('zb_session',user.generateToken(),{...cookieOptions,maxAge:7*24*60*60*1000});
export const clearSession=res=>res.clearCookie('zb_session',cookieOptions);
export async function auth(req,res,next){
 try{
 const payload=jwt.verify(req.cookies.zb_session||'',config.jwt,{algorithms:['HS256']});
 const user=await User.findById(payload.sub).select('+sessionVersion');
 if(!user||user.blocked||!user.accountVerified||user.sessionVersion!==payload.v)throw Error();
 req.user=user;next();
 }catch{next(fail(401,'Please sign in with a verified account.'))}
}
export function admin(req,res,next){if(req.user?.role!=='Admin')return next(fail(403,'Admin access required.'));next()}
