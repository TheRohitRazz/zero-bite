import 'dotenv/config';
export const config = {
  port: Number(process.env.PORT || 5000),
  production: process.env.NODE_ENV === 'production',
  appUrl: (process.env.APP_URL || 'http://localhost:5173').replace(/\/$/, ''),
  mongo: process.env.MONGODB_URI,
  jwt: process.env.JWT_SECRET,
  otp: process.env.OTP_SECRET,
  smtp: { service: process.env.SMTP_SERVICE || 'gmail', user: process.env.SMTP_MAIL, pass: process.env.SMTP_PASSWORD },
  razor: { key: process.env.RAZORPAY_KEY_ID, secret: process.env.RAZORPAY_KEY_SECRET, webhook: process.env.RAZORPAY_WEBHOOK_SECRET }
};
export function checkConfig() {
  if (!config.mongo || !config.jwt || !config.otp || config.jwt.length < 32 || config.otp.length < 32 || config.jwt === config.otp || config.jwt.startsWith('replace-') || config.otp.startsWith('replace-')) throw new Error('Set MONGODB_URI and two different random secrets (32+ characters) in backend/.env.');
  if (config.production && !config.appUrl.startsWith('https://')) throw new Error('Production APP_URL must use HTTPS.');
}
