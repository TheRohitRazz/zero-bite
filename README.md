# ZeroBite — local snack store

A fresh MERN full-stack project for selling banana chips and crunchy snacks locally. React + Vite, Express, MongoDB, Nodemailer, Leaflet/OpenStreetMap, and Razorpay's fixed-amount single-use UPI QR API.

## 1. What is implemented?

### Customer
- Home, dynamic product catalog, categories/search/sort, product page and cart.
- Registration with **Name, Email, Password only**. No phone and no confirm-password field.
- Signup creates an unverified account, hashes the password with bcrypt, emails a five-digit OTP, redirects to /otp-verification. OTP verification signs the user in and redirects to /.
- Login, logout, forgot password and one-time reset link.
- Checkout collects recipient name, mobile number, street/address, landmark, PIN code and exact map pin.
- API checks local delivery polygon before payment, calculates authoritative price and delivery fee, and reserves stock.
- A unique Razorpay QR collects a fixed total. After verified captured payment, customer sees confirmed status on the website and receives an email.
- Order history, manual status updates, store support phone/email.

### Admin
- Dedicated admin login; dashboard with sales, total orders, customers and pending deliveries.
- Add/edit/archive products, set category, price, pack weight, description and photo via HTTPS URL; adjust stock.
- Customer table (including email-verification state), search, block/unblock, customer order history.
- Password, password hash, OTP, OTP hash and reset token are never returned to admin UI/API.
- Order management, recipient phone/address/pin, secure payment check, payment ID and delivery status transitions.
- Map-based delivery zone: set shop pin (click map or current GPS), draw polygon with boundary points, drag/edit points, undo/clear, save, enable/disable.
- Dynamic delivery charge, minimum order and support contact settings.

No delivery-person account, live tracking, postal delivery, SMS, or separate rider app. Admin assigns deliveries informally and customer can call the store. Registration does not request a contact number; checkout does.

## 2. Installation (Windows / VS Code)

Prerequisites:
- Node.js 20.19+ or newer LTS; npm.
- MongoDB Atlas or a MongoDB replica set. **Checkout uses MongoDB transactions for safe stock reservation, so a standalone MongoDB server is not sufficient.**
- Gmail account with SMTP app password (or supported Nodemailer service).
- Razorpay merchant account with UPI QR API enabled.

Extract the ZIP. Open the ZeroBite folder in VS Code, open terminal:

```powershell
npm ci
Copy-Item backend/.env.example backend/.env
```

Linux/macOS: use `cp backend/.env.example backend/.env`.

Edit `backend/.env`. Do not copy secrets into frontend or commit the .env file.

| Variable | What you enter |
| --- | --- |
| PORT | 5000 (default) |
| NODE_ENV | development for local |
| APP_URL | http://localhost:5173 (must match browser origin exactly) |
| MONGODB_URI | Atlas connection string, including database name zerobite and real credentials |
| JWT_SECRET | Random unique secret, 32+ characters |
| OTP_SECRET | A **different** random unique secret, 32+ characters |
| SMTP_SERVICE | gmail |
| SMTP_MAIL | Your Gmail address |
| SMTP_PASSWORD | Google app password, not your normal Gmail password |
| RAZORPAY_KEY_ID | Razorpay key ID |
| RAZORPAY_KEY_SECRET | Razorpay API key secret |
| RAZORPAY_WEBHOOK_SECRET | Separate webhook signing secret configured in Razorpay |
| ADMIN_NAME | Your admin name |
| ADMIN_EMAIL | Your dedicated admin email |
| ADMIN_PASSWORD | Strong unique admin password (minimum 12 characters, max 72 bytes) |

Generate each secret independently using:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Run it twice and use distinct values.

### MongoDB Atlas
1. Create Atlas cluster and database user with access to your database.
2. Set Network Access for your machine/host using a restricted IP.
3. Copy the driver connection string into MONGODB_URI. URL-encode special characters in the database password.
4. Do not use a database administrator credential for unrelated systems.

### Email
1. On the Gmail account, enable 2-Step Verification and create an app password, if available for your account.
2. Enter SMTP_MAIL and SMTP_PASSWORD. If your account does not support app passwords, configure an approved SMTP provider instead.
3. OTP expiry: 15 minutes; reset link expiry: 15 minutes; resend wait: 60 seconds; incorrect OTP limit: 5.
4. TLS certificate verification is not disabled.

### Create admin and optional example products
Run after saving .env:

```powershell
npm run admin
npm run seed
npm run dev
```

Admin creation is explicit (it does not promote an existing customer). Run once. Remove ADMIN_PASSWORD from .env after creation; it is not needed to run the server.

Seed is optional: creates four illustrative snack products, without overwriting matching names. Their prices, weights, descriptions, images and stock are examples — update them to your actual products. There are no real product photos included; the storefront uses original stylized package placeholders until you add photo URLs. Admin can hide the examples.

Open **http://localhost:5173** in browser. API runs on http://localhost:5000/api. Admin page: http://localhost:5173/admin (sign in using admin account).

## 3. Payment setup

Razorpay merchant onboarding, identity/business verification, QR feature activation and linked bank settlement must be completed on your own Razorpay account. Payments do not settle into a bank account just by entering a UPI ID. Settlement timing, fees and taxes depend on your provider/account.

- Enable UPI QR creation/API in your Razorpay dashboard.
- Configure API keys (test where supported, then live after validation).
- Register webhook URL `https://YOUR-SITE/api/payments/webhook`, subscribe to `qr_code.credited` and `qr_code.closed`. Use your own webhook secret in .env. Razorpay cannot reach localhost: use a secure HTTPS staging deployment or approved tunnel for testing, and set APP_URL to the actual customer origin for that deployment.
- Use test mode if Razorpay supports your QR flow. Some QR codes created in test mode cannot actually be scanned. Follow Razorpay's supported test workflow; test a small live payment only after activation and staging validation.
- Fixed QR: if a ₹49 product has quantity 1, no delivery fee, and the price is ₹49, the backend sends 4900 paise, fixed_amount=true, usage=single_use.
- The current implementation is QR-only. For a customer on the same phone, a second screen or a UPI app able to scan a saved QR image may be needed. Native mobile UPI intent/standard checkout is not included.
- Payment confirmation is never accepted from user input or a screenshot. Backend checks the QR's actual captured INR payments, exact amount, and payment ID, validates raw webhook HMAC, and only changes a pending order to paid once.
- QR validity defaults to 20 minutes; the returned Razorpay close_by is stored when provided. Background reconciliation checks expired orders; inventory is released only when the QR is closed and payment checks are clear (or no QR was ever displayed). If a gateway response is uncertain, order stays pending for review.
- Admin can verify a complete refund already made in the Razorpay dashboard; initiating refund directly from website is intentionally not implemented. Admin restocks eligible returned items manually.
- Checkout reserves stock immediately. Admin stock count is currently available stock, excluding reservations. Avoid modifying inventory to ignore an outstanding reservation.

Docs:
- https://razorpay.com/docs/payments/qr-codes/
- https://razorpay.com/docs/api/qr-codes/
- https://razorpay.com/docs/webhooks/
- https://razorpay.com/docs/payments/payment-gateway/

## 4. Set actual local delivery area

Log in as admin → Delivery & contact.
1. Fill support mobile number, shop address and optional support email.
2. Zoom the map to the local shop. Select Set shop pin and tap the location or use current GPS (allow browser location access).
3. Select Draw boundary and click at least three points in sequence around the area you can deliver to. Drag markers to adjust.
4. Set fee and minimum order (0 is allowed).
5. Tick Accept local delivery orders and Save delivery area.

The shop must lie within the polygon. Self-intersecting polygons and malformed coordinates are rejected. Map polygons use [longitude, latitude] in MongoDB/GeoJSON; a point exactly on the boundary is considered serviceable. The point-in-polygon calculation is designed for small local delivery areas, not continental boundaries. The map starts at a generic India view until configured, not your actual shop.

Customer selects a map pin before checkout. The backend rechecks it before creating the order. A pin is user-provided, not proof of a person's real-time location. For correct last-mile delivery, verify house/street, landmark and phone. The admin can open the saved pin in Google Maps, but no live tracking is implemented.

Leaflet displays OpenStreetMap community map tiles with attribution. Respect its tile usage policy; for public production traffic choose a suitable tile provider or host your own rather than relying on an unrestricted free service. GPS requires secure HTTPS in production (localhost is allowed during development).
- https://operations.osmfoundation.org/policies/tiles/

## 5. Frontend pages and APIs

| Frontend route | Backend endpoint(s) |
| --- | --- |
| / | GET /api/products, GET /api/settings |
| /shop | GET /api/products |
| /products/:id | GET /api/products (store cache), GET /api/products/:id available |
| /register | POST /api/auth/register |
| /otp-verification | POST /api/auth/verify-otp, POST /api/auth/resend-otp |
| /login | POST /api/auth/login |
| /forgot-password | POST /api/auth/forgot-password |
| /reset-password/:token | POST /api/auth/reset-password/:token |
| /account | GET /api/auth/me; POST /api/auth/logout |
| /cart | Local browser cart, dynamic catalog data |
| /checkout | POST /api/delivery/check, POST /api/orders |
| /orders | GET /api/orders |
| /orders/:id | GET /api/orders/:id, POST /api/orders/:id/reconcile |
| /admin | GET /api/admin/dashboard |
| /admin/products | GET /api/admin/products; DELETE /api/admin/products/:id (archive); PATCH /api/admin/products/:id/stock |
| /admin/products/new | POST /api/admin/products |
| /admin/products/:id/edit | PUT /api/admin/products/:id |
| /admin/users | GET /api/admin/users; PATCH /api/admin/users/:id |
| /admin/orders | GET /api/admin/orders |
| /admin/orders/:id | GET /api/admin/orders/:id; PATCH /api/admin/orders/:id/status; POST /api/admin/orders/:id/reconcile; POST /api/admin/orders/:id/refund-check |
| /admin/payments | GET /api/admin/orders?payment=... |
| /admin/delivery | GET, PUT /api/admin/settings |
| Razorpay (server callback) | POST /api/payments/webhook |
| Health | GET /api/health |

Admin routes are protected by server middleware. Customer order IDs are checked against the signed-in customer's own ID. Users cannot set their own role. OTP signup is held in memory on frontend; if the verification page is refreshed, return to signup to restart/resend (after the cooldown). Password is not saved in the browser's localStorage; only anonymous cart IDs/quantities are.

## 6. File structure

```
ZeroBite/
├── package.json              npm workspaces/dev/build scripts
├── package-lock.json         reproducible dependency lock
├── backend/
│   ├── .env.example
│   ├── package.json
│   ├── src/
│   │   ├── config.js
│   │   ├── server.js
│   │   ├── createAdmin.js
│   │   ├── seed.js
│   │   ├── models/           User, Product, Settings, Order
│   │   ├── middleware/auth.js
│   │   ├── routes/           auth, store, orders, admin
│   │   ├── services/         email and payment
│   │   └── utils/            security and geofencing
│   └── test/                 unit tests
└── frontend/
    ├── package.json
    ├── vite.config.js
    ├── index.html
    └── src/
        ├── main.jsx          React Router
        ├── api.js            API helper
        ├── state.jsx         auth, catalog, settings, cart
        ├── components/       shared UI, Leaflet map picker
        ├── pages/            storefront, authentication, ordering
        ├── admin/Admin.jsx   admin screens
        └── styles.css
```

## 7. Validate before launch

```powershell
npm test
npm run build
```

Included tests cover geofence inside/outside, concave polygon, invalid/crossing boundary, OTP format, safe signature comparison, email escaping, password/token field exclusion, and exact captured INR payment matching. The project was dependency-installed, backend modules syntax/import checked, frontend production-built, and all 9 unit tests passed. No real database, Gmail, or Razorpay credentials were available during development. Browser end-to-end smoke could not run because this environment lacked a usable local Chromium binary. The following are essential manual staging tests:

1. Sign up, receive OTP, wrong OTP, correct OTP, resend, login and forgot password; inspect database password hash (not original password).
2. Sign in as customer, open admin URL and verify forbidden access; check an order belonging to a different customer is inaccessible.
3. Admin sets shop boundary, fee, phone and products. Test exact inside, outside and boundary pins.
4. Place order with 1 ₹49 product and zero fee. Confirm QR says ₹49, payment is fixed.
5. Test success, wrong/failed/abandoned payments, expiry, duplicate webhook, confirmed webhook signature, payment reconciliation, confirmation email failure/retry.
6. Verify stock reservations and expiry release, admin status changes, full refund verification.
7. Test checkout and map on Android/iOS and desktop; check support contact number and responsive UI.

Production setup:
```powershell
npm ci
npm run build
# set NODE_ENV=production and APP_URL=https://your-domain
npm start
```

Serve frontend/backend from the same HTTPS origin. Production is configured for exactly one trusted reverse proxy; adapt trust proxy for your hosting topology before launch. Use persistent MongoDB, backups, server logs, monitoring, verified webhook delivery, provider reconciliation, separate staging credentials, and a shared/distributed rate limiter if scaling beyond a single server. The built-in rate limiter is per process. SMTP claims are retried after failure; SMTP itself cannot provide guaranteed exactly-once mail delivery. Add an appropriate production privacy policy, terms, return/refund policy and product/food labeling compliance before selling. This is a complete starter source project, not an audited or deployed production payment service.
