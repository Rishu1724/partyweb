# Party Pop — rental booking platform

Party Pop is a Vite/React customer site and owner dashboard backed by an Express API, Firebase Firestore, and MongoDB. Themes and bookings are stored in Firestore; owner accounts, business settings, audit logs, and package/prop inventory remain in MongoDB. The rental workflow includes theme discovery, date-based inventory reservations, customer delivery details and consented map pins, UPI payment submissions, owner verification, delivery status updates, and deposit-refund records.

| Customer website | Owner dashboard | API |
| --- | --- | --- |
| [partypops.netlify.app](https://partypops.netlify.app/) | [partyowner.netlify.app](https://partyowner.netlify.app/) | [partyweb.onrender.com](https://partyweb.onrender.com/) |

![Casino Royale demo theme](customer-website/public/demo-themes/casino-royale.jpg)

*Demo catalogue image. Seeded themes and prices are examples, not real offers.*

## Requirements

- Node.js 20 or newer
- npm 10 or newer
- MongoDB (local or managed)
- Firebase project with Firestore in Native mode
- Cloudinary account for theme images, the UPI QR code, and payment screenshots

## Local setup

1. Copy `.env.example` to `.env` in this repository root.
2. Set `MONGODB_URI`, a random `JWT_SECRET` of at least 32 characters, `ADMIN_EMAIL`, and an `ADMIN_PASSWORD` of at least 12 characters.
3. Set `FIREBASE_PROJECT_ID=partypops-f017d` and enable Firestore in Native mode. Firebase Admin uses server-side Application Default Credentials only; the Firebase web config/API key is not backend authentication. The provided web config does not include service-account credentials, and none are configured locally, so Firestore integration cannot be run here until credentials are provisioned. For local development, authenticate with `gcloud auth application-default login`, or set `GOOGLE_APPLICATION_CREDENTIALS` to a service-account JSON key stored outside this repository. Grant that identity Firestore data access (for example, the Cloud Datastore User role). In production, prefer the hosting platform's workload identity/Application Default Credentials over a downloaded key.
4. Set `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` from your Cloudinary account in `.env`. These server-only credentials are used for theme and QR uploads and authenticated payment proof uploads; Firebase Storage is not used.
5. If upgrading an installation with MongoDB themes/bookings, back up MongoDB and run the one-time ID-preserving copy before serving traffic with this version:

   ```sh
   npm run migrate:firestore --workspace backend
   npm run seed --workspace backend
   ```

   The migration copies MongoDB `themes` and `bookings` into Firestore using their existing 24-hex Mongo IDs as document IDs and converts ObjectId references to strings. Theme package/prop IDs are retained, so MongoDB inventory and audit references remain valid. The command overwrites matching Firestore documents; back up both databases before running it. It does not delete the MongoDB source collections.

6. Install and start the three workspaces:

   ```sh
   npm install
   npm run dev
   ```

7. Open the customer site at `http://localhost:5173` and the owner dashboard at `http://localhost:5174`.
8. The API listens on `http://localhost:4000`. The first startup creates the owner account and default business settings. Changing `ADMIN_PASSWORD` after the owner has been created does not reset that account's password.
9. Sign in to the dashboard, set the business phone and UPI ID, upload the business QR, and review package pricing, deposits, and per-date inventory before accepting real bookings.

Run `npm run seed --workspace backend` after configuring MongoDB, Firestore ADC, and Cloudinary. It uploads the ten checked-in demo photos to Cloudinary and upserts the themes in Firestore. Re-running it overwrites the same named demo assets and updates only those known demo themes and their initial prop inventory; custom themes, bookings, and existing inventory counts are not deleted. The seed contains sample prices. Replace the illustrative catalogue photography and sample prices with content you own or have permission to use before launch.

## Publishing real themes

In the owner dashboard, create a theme and save it as a draft. Draft fields are persisted in Firestore and remain hidden from customers. After saving, upload the cover and gallery photos; image bytes go to Cloudinary and the returned image URLs and asset IDs are saved on the Firestore theme document. Enter the real packages, prices, included props, deposits, and stock, then enable **Publish in customer catalogue** and save. Published covers must be Cloudinary URLs. The customer site reads active themes from the API/Firestore on page load; demo seed themes are labelled as previews and booking is blocked for them. Do not publish sample pricing, availability, or photos as actual offers.

## Configuration

| Variable                                                               | Purpose                                                                                              |
| ---------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `MONGODB_URI`                                                          | MongoDB connection string (owner users, settings, audit logs, package inventory, and prop inventory) |
| `FIREBASE_PROJECT_ID`                                                  | Firebase project used by Admin SDK/Firestore; set to `partypops-f017d`                               |
| `JWT_SECRET`                                                           | Owner session signing secret; use a unique secret of 32+ characters                                  |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`                                        | Initial owner credentials                                                                            |
| `CLIENT_ORIGINS`                                                       | Comma-separated exact browser origins allowed by CORS and the origin check                           |
| `BUSINESS_NAME`, `BUSINESS_PHONE`, `UPI_ID`                            | Initial public business settings; owner settings take precedence                                     |
| `GOOGLE_APPLICATION_CREDENTIALS`                                       | Optional path to a service-account JSON key stored outside the repository; omit when using ADC       |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Server-only Cloudinary credentials for theme, QR, and private payment-proof images                   |
| `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`                    | Optional WhatsApp Business Cloud API credentials; never expose these in Vite variables               |
| `WHATSAPP_TEMPLATE_*`                                                  | Approved English template names matching the parameter order in `backend/src/services/whatsapp.js`   |
| `WHATSAPP_API_VERSION`                                                 | Graph API version, default `v21.0`                                                                   |

WhatsApp Cloud API messages are sent only when the customer explicitly opts in and both the credentials and corresponding approved template are configured. The site has a `wa.me` click-to-chat fallback. The customer location pin is a static delivery location, not live tracking.

Firestore Admin credentials are server-side only and come from Application Default Credentials; never place service-account JSON, private keys, or the Firebase web API key in frontend code or this repository. Theme photos and the UPI QR code are uploaded to Cloudinary and use their secure delivery URLs. Payment screenshots are uploaded as authenticated Cloudinary assets; only the owner-only payment-proof endpoint generates a short-lived private download URL. No Firebase Storage bucket or permissions are required.

## Build and run

```sh
npm run build
npm start
```

`npm start` starts the API. Serve each Vite build from a static host and configure `/api` to reach the API, or deploy behind a same-site reverse proxy. The owner session cookie uses `SameSite=Strict`; production deployments should keep the customer site, dashboard and API on the same site, enable HTTPS, and set `CLIENT_ORIGINS` to the exact trusted origins.

## Deploy separate Netlify sites

Deploy the customer website and owner dashboard as two separate Netlify sites connected to this repository. For both sites, keep the repository root as the base directory so npm can install the workspaces and use the root lockfile.

| Netlify site | Build command | Publish directory |
| --- | --- | --- |
| Customer website | `npm run build --workspace customer-website` | `customer-website/dist` |
| Owner dashboard | `npm run build --workspace owner-dashboard` | `owner-dashboard/dist` |

Each frontend includes a `public/_redirects` file. It proxies `/api/*` to the Render API and routes other paths to the SPA entry point. The browser therefore calls its own Netlify origin, which keeps the owner session cookie same-site while the Netlify proxy forwards API requests to Render. Update both redirect files if the Render service URL changes.

In the Render Web Service environment, set `CLIENT_ORIGINS` to the exact HTTPS origins assigned by Netlify for both sites, separated by a comma (for example, `https://customer-name.netlify.app,https://owner-name.netlify.app`). Include custom domains too if you use them. Redeploy the API after changing this setting. Do not put backend secrets in Netlify.

For Firebase Admin on Render, add the service-account JSON as a **Secret File** named `firebase-service-account.json` in the Web Service's Environment settings. Set `GOOGLE_APPLICATION_CREDENTIALS` in its linked Environment Group to `/etc/secrets/firebase-service-account.json`. Do not use a local `/Users/...` path or commit the JSON key. Grant the service account Firestore access and redeploy after changing the secret.

## API overview

All responses are JSON except multipart image submissions.

### Public

| Method | Path                           | Purpose                                                                                        |
| ------ | ------------------------------ | ---------------------------------------------------------------------------------------------- |
| `GET`  | `/api/themes`                  | Active themes; optional `featured=true`, `category`, and `search` query values                 |
| `GET`  | `/api/themes/:id`              | Theme details                                                                                  |
| `GET`  | `/api/themes/:id/availability` | Check package and physical prop availability for rental dates                                  |
| `GET`  | `/api/settings/public`         | Public business and UPI checkout settings                                                      |
| `POST` | `/api/bookings`                | Create a booking; server loads prices and atomically reserves package inventory by rental date |
| `POST` | `/api/bookings/:id/payment`    | Multipart `reference` and `screenshot` UPI submission                                          |
| `GET`  | `/api/bookings/:id?phone=...`  | Customer booking status lookup using the checkout mobile number                                |
| `GET`  | `/api/_health`                 | API and Mongo connection status                                                                |

### Owner

Owner endpoints require the `party_owner` HTTP-only session cookie.

| Method       | Path                                             | Purpose                                               |
| ------------ | ------------------------------------------------ | ----------------------------------------------------- |
| `POST`       | `/api/admin/login`                               | Owner sign-in                                         |
| `POST`       | `/api/admin/logout`                              | Clear owner session                                   |
| `GET`        | `/api/admin/bookings`                            | Search and filter bookings                            |
| `GET`        | `/api/admin/bookings/:id`                        | Booking, delivery address, coordinates and map link   |
| `POST`       | `/api/admin/bookings/:id/verify-payment`         | Approve or reject a submitted payment                 |
| `PATCH`      | `/api/admin/bookings/:id/status`                 | Advance/cancel a booking                              |
| `PATCH`      | `/api/admin/bookings/:id/refund`                 | Record a manually sent UPI deposit refund             |
| `GET`, `PUT` | `/api/admin/settings`                            | Read/update business settings                         |
| `POST`       | `/api/admin/settings/qr`                         | Upload/replace the business UPI QR                    |
| `GET`        | `/api/admin/themes`                              | List themes and packages                              |
| `POST`       | `/api/admin/themes`                              | Create a theme with validated packages and props      |
| `PUT`        | `/api/admin/themes/:id`                          | Update theme details and packages                     |
| `DELETE`     | `/api/admin/themes/:id`                          | Archive a theme without deleting history              |
| `POST`       | `/api/admin/themes/:id/images`                   | Upload a cover or gallery image                       |
| `GET`        | `/api/admin/inventory/props`                     | List physical prop inventory                          |
| `PUT`        | `/api/admin/themes/:id/props/:propKey/inventory` | Update physical prop stock, damage, and missing count |
| `PATCH`      | `/api/admin/themes/:id/packages/:packageId`      | Update rental price, deposit, and daily inventory     |

## Important launch checks

- Verify each UPI credit in the bank/UPI account; an uploaded screenshot never marks a payment as paid.
- Use Cloudinary or an equivalent private/controlled media service and set access/retention policies appropriate for payment proof.
- Configure and test approved WhatsApp templates and customer opt-in before enabling outbound messages.
- Confirm local rental, cancellation, privacy, deposit-deduction, and refund policies with the business and applicable legal/accounting advisers.
- The customer lookup is a simple booking-ID plus phone-number check, not an account or OTP authentication system. Do not treat it as high-assurance identity verification.
- This first release does not include customer registration/accounts, multi-theme cart checkout, review publishing, coupon redemption, automated WhatsApp inbound webhooks, or a full cancellation/refund policy engine. Those should be added and tested before describing the product as a complete production marketplace.
