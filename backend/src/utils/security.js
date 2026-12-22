import crypto from 'node:crypto';
export const sha256 = value => crypto.createHash('sha256').update(value).digest('hex');
export const hmac = (key, value) => crypto.createHmac('sha256', key).update(value).digest('hex');
export const newOtp = () => String(crypto.randomInt(10000, 100000));
export const safeEqual = (a,b) => typeof a === 'string' && typeof b === 'string' && Buffer.byteLength(a) === Buffer.byteLength(b) && crypto.timingSafeEqual(Buffer.from(a),Buffer.from(b));
export const randomToken = () => crypto.randomBytes(32).toString('hex');
export const fail = (status,message) => Object.assign(new Error(message),{status});
export const publicUser = u => ({id:u._id,name:u.name,email:u.email,role:u.role,accountVerified:u.accountVerified,createdAt:u.createdAt,blocked:u.blocked});
export const escapeHtml = input => String(input).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
