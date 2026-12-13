# Party Pop — rental booking platform

Party Pop is a Vite/React customer site and owner dashboard backed by an Express API, Firebase Firestore, and MongoDB. Themes and bookings are stored in Firestore; owner/customer accounts, saved addresses, verification records, sessions, business settings, audit logs, and package/prop inventory remain in MongoDB. Customers verify a mobile number and email, complete a profile, save delivery addresses, and sign in before booking or Razorpay checkout.

| Customer website                                        | Owner dashboard                                           | API                                                     |
| ------------------------------------------------------- | --------------------------------------------------------- | ------------------------------------------------------- |
| [partypops.netlify.app](https://partypops.netlify.app/) | [partyowner.netlify.app](https://partyowner.netlify.app/) | [partyweb.onrender.com](https://partyweb.onrender.com/) |

## Requirements

- Node.js 20 or newer
- npm 10 or newer
- MongoDB (local or managed)
- Firebase project with Firestore in Native mode
- Cloudinary account for theme images and private historical payment proofs

## Local setup

1. Copy `.env.example` to `.env` in this repository root.
2. Set `MONGODB_URI`, a random `JWT_SECRET` of at least 32 characters, `ADMIN_EMAIL`, and an `ADMIN_PASSWORD` of at least 12 characters.
3. Set `FIREBASE_PROJECT_ID=partypops-f017d` and enable Firestore in Native mode. Firebase Admin uses server-side Application Default Credentials only; the Firebase web config/API key is not backend authentication. The provided web config does not include service-account credentials, and none are configured locally, so Firestore integration cannot be run here until credentials are provisioned. For local development, authenticate with `gcloud auth application-default login`, or set `GOOGLE_APPLICATION_CREDENTIALS` to a service-account JSON key stored outside this repository. Grant that identity Firestore data access (for example, the Cloud Datastore User role). In production, prefer the hosting platform's workload identity/Application Default Credentials over a downloaded key.
4. Set `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` from your Cloudinary account in `.env`. These server-only credentials are used for theme images and private payment proofs from older bookings; Firebase Storage is not used.
5. Add Razorpay test credentials to `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` in `.env`. Configure a webhook secret in `RAZORPAY_WEBHOOK_SECRET`. Do not put these values in frontend or Netlify environment variables.
6. If upgrading an installation with MongoDB themes/bookings, back up MongoDB and run the one-time ID-preserving copy before serving traffic with this version:

   ```sh
   npm run migrate:firestore --workspace backend
   ```

   The migration copies MongoDB `themes` and `bookings` into Firestore using their existing 24-hex Mongo IDs as document IDs and converts ObjectId references to strings. Theme package/prop IDs are retained, so MongoDB inventory and audit references remain valid. The command overwrites matching Firestore documents; back up both databases before running it. It does not delete the MongoDB source collections.

7. Configure email delivery and account security:

   - Configure SMTP host, port, user, password, and sender address using a provider's free tier if desired.
   - Set `CUSTOMER_APP_URL` to the customer website origin used in email links.
   - MSG91 and `OTP_HASH_SECRET` are only needed if mobile OTP is enabled separately.
   - Keep `POLICIES_FINALIZED=false` until the draft Terms and Privacy pages are reviewed and finalized. Set it to `true` and use approved `TERMS_VERSION` / `PRIVACY_VERSION` values only after review.
   - For optional Google Maps, copy `customer-website/.env.example` to `customer-website/.env.local` and add a browser key restricted by HTTP referrer and enabled APIs. Without it, the address picker uses OpenStreetMap and manual pin selection.

8. Install and start the three workspaces:

   ```sh
   npm install
   npm run dev
   ```

9. Open the customer site at `http://localhost:5173` and the owner dashboard at `http://localhost:5174`.
10. The API listens on `http://localhost:4000`. The first startup creates the owner account and default business settings. Changing `ADMIN_PASSWORD` after the owner has been created does not reset that account's password.
11. Sign in to the dashboard, confirm the delivery area and allowed PIN code (`Kumaraswamy Layout`, `560078` by default), and review package pricing, deposits, and per-date inventory before accepting bookings.

## Publishing real themes

In the owner dashboard, create a theme and save it as a draft. Draft fields are persisted in Firestore and remain hidden from customers. After saving, upload the cover and gallery photos; image bytes go to Cloudinary and the returned image URLs and asset IDs are saved on the Firestore theme document. Enter actual packages, prices, included props, deposits, and stock, then enable **Publish in customer catalogue** and save. Published covers must be Cloudinary URLs. The customer site reads active themes from the API/Firestore on page load.

## Configuration

| Variable                                                                       | Purpose                                                                                                       |
| ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------- |
| `MONGODB_URI`                                                                  | MongoDB connection string (owner users, settings, audit logs, package inventory, and prop inventory)          |
| `FIREBASE_PROJECT_ID`                                                          | Firebase project used by Admin SDK/Firestore; set to `partypops-f017d`                                        |
| `JWT_SECRET`                                                                   | Owner session signing secret; use a unique secret of 32+ characters                                           |
| `OTP_HASH_SECRET`                                                              | Optional server-only HMAC pepper for mobile OTP hashes; use a separate random secret of 32+ characters        |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`                                                | Initial owner credentials                                                                                     |
| `POLICIES_FINALIZED`, `TERMS_VERSION`, `PRIVACY_VERSION`                       | Registration remains disabled until reviewed policies are finalized                                           |
| `CUSTOMER_APP_URL`                                                             | Customer website origin used for verification and password-reset links                                        |
| `MSG91_AUTH_KEY`, `MSG91_TEMPLATE_ID`                                          | Optional server-only MSG91 configuration for mobile verification OTPs                                         |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Server-only SMTP configuration required for email verification and password-reset emails                      |
| `CLIENT_ORIGINS`                                                               | Comma-separated exact browser origins; development additionally allows localhost/loopback origins on any port |
| `BUSINESS_NAME`, `BUSINESS_PHONE`                                              | Initial public business settings; owner settings take precedence                                              |
| `RAZORPAY_KEY_ID`                                                              | Razorpay test/live key ID; returned to the browser only to initialize Checkout                                |
| `RAZORPAY_KEY_SECRET`                                                          | Server-only Razorpay key secret; used to verify checkout signatures and fetch payment state                   |
| `RAZORPAY_WEBHOOK_SECRET`                                                      | Server-only secret used to authenticate Razorpay webhooks                                                     |
| `GOOGLE_APPLICATION_CREDENTIALS`                                               | Optional path to a service-account JSON key stored outside the repository; omit when using ADC                |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`         | Server-only Cloudinary credentials for theme and private historical payment-proof images                      |
| `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`                            | Optional WhatsApp Business Cloud API credentials; never expose these in Vite variables                        |
| `WHATSAPP_TEMPLATE_*`                                                          | Approved English template names matching the parameter order in `backend/src/services/whatsapp.js`            |
| `WHATSAPP_API_VERSION`                                                         | Graph API version, default `v21.0`                                                                            |
| `VITE_GOOGLE_MAPS_API_KEY`                                                     | Optional browser key in `customer-website/.env.local`; restrict by referrer and enabled APIs                  |

WhatsApp Cloud API messages are sent only when the customer explicitly opts in and both the credentials and corresponding approved template are configured. The site has a `wa.me` click-to-chat fallback. At checkout, customers must capture a one-time GPS snapshot or manually confirm a map pin; the owner sees that delivery pin and its source. Location is not tracked in the background.

Firestore Admin credentials are server-side only and come from Application Default Credentials; never place service-account JSON, private keys, or the Firebase web API key in frontend code or this repository. Theme photos are uploaded to Cloudinary and use their secure delivery URLs. Legacy payment screenshots remain private Cloudinary assets; only the owner-only payment-proof endpoint generates a short-lived private download URL. New checkout does not collect screenshots. No Firebase Storage bucket or permissions are required.

## Razorpay setup

Start with Razorpay test-mode keys. Add `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET` to the backend environment only. In the Razorpay Dashboard, create a webhook pointing to `https://partyweb.onrender.com/api/webhooks/razorpay`, subscribe to the `payment.captured` event, and use that webhook's secret as `RAZORPAY_WEBHOOK_SECRET`. Use the matching test or live mode when configuring both keys and the webhook, then redeploy the API. Never share or commit the secret values.

The customer checkout creates each order through the API. The API verifies the Checkout signature and independently fetches the payment from Razorpay before confirming a booking; the signed webhook provides a second confirmation path. If payment is captured after the owner has cancelled a booking, the owner dashboard flags it for a manual refund. Switch to live keys only after completing a test payment and verifying the webhook delivery in Razorpay.

## Customer accounts

Registration requires a valid Indian mobile number, email, password, and consent to the Terms and Privacy Policy. New accounts are activated after the customer verifies their email; SMS OTP is not required. Email action tokens are single-use and stored as hashes. Existing customers with verified mobile numbers remain able to sign in. Refresh tokens are random, hashed in MongoDB, rotated on refresh, and sent in HTTP-only cookies. Set the customer website origin in `CLIENT_ORIGINS`; in production use HTTPS and same-site `/api` proxying where possible. Email links use `CUSTOMER_APP_URL`.

Customers can manage profile details, WhatsApp consent, saved addresses, booking/payment/deposit history, and complaints. Browser geolocation is optional for saved addresses; customers can manually select a map pin. Checkout requires a signed-in customer with verified email, a complete profile, explicit booking confirmation, selected rental dates, a saved serviceable address, and a delivery-location snapshot captured at checkout. The API independently validates the coordinates and stores the snapshot with the booking.

The Terms and Privacy pages are drafts, not legal advice. Registration is intentionally disabled unless `POLICIES_FINALIZED=true`; finalize the policy copy and version values with appropriate legal/business review before enabling customer registration or production payments.

## Build and run

```sh
npm run build
npm start
```

`npm start` starts the API. Serve each Vite build from a static host and configure `/api` to reach the API, or deploy behind a same-site reverse proxy. The owner cookie uses `SameSite=Strict`; customer cookies are HTTP-only and secure in production. Keep HTTPS enabled, proxy `/api` through the customer site origin where possible, and set `CLIENT_ORIGINS` to the exact trusted origins.

## Deploy separate Netlify sites

Deploy the customer website and owner dashboard as two separate Netlify sites connected to this repository. For both sites, keep the repository root as the base directory so npm can install the workspaces and use the root lockfile.

| Netlify site     | Build command                                | Publish directory       |
| ---------------- | -------------------------------------------- | ----------------------- |
| Customer website | `npm run build --workspace customer-website` | `customer-website/dist` |
| Owner dashboard  | `npm run build --workspace owner-dashboard`  | `owner-dashboard/dist`  |

Each frontend includes a `public/_redirects` file. It proxies `/api/*` to the Render API and routes other paths to the SPA entry point. The browser therefore calls its own Netlify origin, which keeps the owner session cookie same-site while the Netlify proxy forwards API requests to Render. Update both redirect files if the Render service URL changes.

In the Render Web Service environment, set `CLIENT_ORIGINS` to the exact HTTPS origins assigned by Netlify for both sites, separated by a comma (for example, `https://customer-name.netlify.app,https://owner-name.netlify.app`). Include custom domains too if you use them. Redeploy the API after changing this setting. Do not put backend secrets in Netlify.

For Firebase Admin on Render, add the service-account JSON as a **Secret File** named `firebase-service-account.json` in the Web Service's Environment settings. Set `GOOGLE_APPLICATION_CREDENTIALS` in its linked Environment Group to `/etc/secrets/firebase-service-account.json`. Do not use a local `/Users/...` path or commit the JSON key. Grant the service account Firestore access and redeploy after changing the secret.

## API overview

All responses are JSON except multipart image submissions.

### Public

| Method | Path                               | Purpose                                                                                      |
| ------ | ---------------------------------- | -------------------------------------------------------------------------------------------- |
| `GET`  | `/api/themes`                      | Active themes; optional `featured=true`, `category`, and `search` query values               |
| `GET`  | `/api/themes/:id`                  | Theme details                                                                                |
| `GET`  | `/api/themes/:id/availability`     | Check package and physical prop availability for rental dates                                |
| `GET`  | `/api/settings/public`             | Public business settings and serviceable PIN codes                                           |
| `POST` | `/api/bookings`                    | Authenticated booking; requires verified customer, complete profile, saved address and dates |
| `POST` | `/api/bookings/:id/payment/order`  | Create/retrieve a Razorpay order for the signed-in booking owner                             |
| `POST` | `/api/bookings/:id/payment/verify` | Verify a Checkout response for the signed-in booking owner                                   |
| `POST` | `/api/webhooks/razorpay`           | Verify signed Razorpay webhook and confirm captured payment                                  |
| `GET`  | `/api/bookings/:id`                | Authenticated booking status for its customer                                                |
| `GET`  | `/api/_health`                     | API and Mongo connection status                                                              |

### Customer

Customer endpoints use a separate HTTP-only session from owner access. Registration and booking are unavailable until policies are finalized.

| Method                         | Path                                                       | Purpose                                                        |
| ------------------------------ | ---------------------------------------------------------- | -------------------------------------------------------------- |
| `POST`                         | `/api/auth/register`                                       | Register and send an email verification link                   |
| `POST`                         | `/api/auth/mobile/verify`, `/api/auth/mobile/resend`       | Verify or resend mobile OTP                                    |
| `POST`                         | `/api/auth/email/verify`, `/api/auth/email/resend`         | Verify or resend email link                                    |
| `POST`                         | `/api/auth/email/resend-registration`                      | Resend signup email using the short-lived registration session |
| `POST`                         | `/api/auth/login`, `/api/auth/refresh`, `/api/auth/logout` | Customer sessions                                              |
| `POST`                         | `/api/auth/forgot-password`, `/api/auth/reset-password`    | Password reset                                                 |
| `GET`, `PUT`                   | `/api/customer/profile`                                    | Read/update profile and WhatsApp consent                       |
| `GET`, `POST`, `PUT`, `DELETE` | `/api/customer/addresses`                                  | Manage saved delivery addresses                                |
| `GET`                          | `/api/customer/bookings`                                   | Authenticated booking, payment, deposit and refund history     |
| `GET`, `POST`                  | `/api/customer/complaints`                                 | View or submit customer support complaints                     |

### Owner

Owner endpoints require the `party_owner` HTTP-only session cookie.

| Method       | Path                                             | Purpose                                                    |
| ------------ | ------------------------------------------------ | ---------------------------------------------------------- |
| `POST`       | `/api/admin/login`                               | Owner sign-in                                              |
| `POST`       | `/api/admin/logout`                              | Clear owner session                                        |
| `GET`        | `/api/admin/bookings`                            | Search and filter bookings                                 |
| `GET`        | `/api/admin/bookings/:id`                        | Booking, delivery address, coordinates and map link        |
| `POST`       | `/api/admin/bookings/:id/verify-payment`         | Approve or reject a submitted payment                      |
| `PATCH`      | `/api/admin/bookings/:id/status`                 | Advance/cancel a booking                                   |
| `PATCH`      | `/api/admin/bookings/:id/refund`                 | Record a manually sent UPI deposit refund                  |
| `GET`, `PUT` | `/api/admin/settings`                            | Read/update business settings                              |
| `GET`        | `/api/admin/themes`                              | List themes and packages                                   |
| `POST`       | `/api/admin/themes`                              | Create a theme with validated packages and props           |
| `PUT`        | `/api/admin/themes/:id`                          | Update theme details and packages                          |
| `DELETE`     | `/api/admin/themes/:id`                          | Archive a theme without deleting history                   |
| `POST`       | `/api/admin/themes/:id/images`                   | Upload a cover or gallery image                            |
| `GET`        | `/api/admin/inventory/props`                     | List physical prop inventory                               |
| `PUT`        | `/api/admin/themes/:id/props/:propKey/inventory` | Update physical prop stock, damage, and missing count      |
| `PATCH`      | `/api/admin/themes/:id/packages/:packageId`      | Update rental price, deposit, and daily inventory          |
| `GET`        | `/api/admin/customers`                           | Search customers, verification status, and booking history |
| `PATCH`      | `/api/admin/customers/:id/status`                | Suspend/reinstate a customer with an audited reason        |
| `GET`        | `/api/admin/complaints`                          | Review customer complaints                                 |
| `PATCH`      | `/api/admin/complaints/:id`                      | Update complaint status and response                       |

## Important launch checks

- Use Razorpay test mode first; verify both Checkout confirmation and webhook delivery before switching to live keys.
- Keep Razorpay key secrets and webhook secrets in the backend environment only; never expose them through Vite/Netlify variables.
- Confirm that only the configured delivery PIN code(s) are accepted by the booking API, not just hidden by the checkout UI.
- Configure and test approved WhatsApp templates and customer opt-in before enabling outbound messages.
- Confirm local rental, cancellation, privacy, deposit-deduction, and refund policies with the business and applicable legal/accounting advisers.
- Complete an end-to-end registration, email verification, login, profile, address, booking, and Razorpay test using privately configured provider test credentials before launch.
- Finalize privacy, rental, cancellation/rescheduling, deposit deduction, refund timing, and customer-support policies before setting `POLICIES_FINALIZED=true`.
- Review retention, account-deletion requests, provider contracts, webhook monitoring, and incident-response procedures before launch.
- The application does not implement a full automated cancellation/refund policy engine, coupon redemption, review publishing, or WhatsApp inbound webhooks.
