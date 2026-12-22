import nodemailer from 'nodemailer';
import {config} from '../config.js';
import {escapeHtml,fail} from '../utils/security.js';
const transporter=nodemailer.createTransport({service:config.smtp.service,auth:{user:config.smtp.user,pass:config.smtp.pass}});
const wrap=(title,body)=>`<div style="font:16px Arial;background:#fff8e8;color:#252316;max-width:560px;margin:auto;padding:28px;border-radius:16px"><h2 style="color:#295631">ZeroBite</h2><h1 style="font-size:24px">${title}</h1>${body}<hr style="border:0;border-top:1px solid #ded7c7"><small>ZeroBite Team · This email is automated.</small></div>`;
export const generateVerificationOtpEmailTemplate=otp=>wrap('Verify your email',`<p>Enter this code to complete your registration:</p><p style="font-size:32px;letter-spacing:8px;font-weight:bold">${escapeHtml(otp)}</p><p>Valid for 15 minutes. Do not share this code. If you did not request it, ignore this email.</p>`);
export const generateForgotPasswordEmailTemplate=(url,name)=>wrap('Reset your password',`<p>Hi ${escapeHtml(name)}, use the following link to reset your password. It expires in 15 minutes.</p><p><a href="${escapeHtml(url)}">Reset password</a></p><p>If you did not request this, ignore this email.</p>`);
export const orderTemplate=(order,settings)=>wrap('Order confirmed',`<p>Hi ${escapeHtml(order.address.name)}, we received your payment.</p><p><b>Order:</b> ${order._id}<br><b>Paid:</b> ₹${(order.totalPaise/100).toFixed(2)}</p><ul>${order.items.map(i=>`<li>${escapeHtml(i.name)} × ${i.quantity}</li>`).join('')}</ul><p>Delivery: ${escapeHtml(order.address.street)}, ${escapeHtml(order.address.pincode)}</p><p>Questions? ${escapeHtml(settings.supportPhone||settings.supportEmail||'Visit our website')}</p><a href="${escapeHtml(config.appUrl)}/orders/${order._id}">View order</a>`);
export async function sendEmail({email,subject,message}){
 if(!config.smtp.user||!config.smtp.pass)throw fail(503,'Email service is not configured.');
 await transporter.sendMail({from:`ZeroBite <${config.smtp.user}>`,to:email,subject,html:message});
}
