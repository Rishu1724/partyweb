# Party Pop — rental booking platform

Party Pop is a Vite/React customer site and owner dashboard backed by an Express API and MongoDB. The initial release focuses on the core rental workflow: theme discovery, date-based inventory reservations, customer delivery details and consented map pins, UPI payment submissions, owner verification, delivery status updates, and deposit-refund records.

## Requirements

- Node.js 20 or newer
- npm 10 or newer
- MongoDB (local or managed)
- Firebase Storage bucket for theme images, the UPI QR code, and payment screenshots

## Local setup

1. Copy `.env.example` to `.env` in this repository root.
2. Set `MONGODB_URI`, a random `JWT_SECRET` of at least 32 characters, `ADMIN_EMAIL`, and an `ADMIN_PASSWORD` of at least 12 characters.
3. Create a Firebase project and enable its default Cloud Storage bucket. Create a service account with Storage Object Admin access to that bucket, download its JSON key outside this repository, and set `FIREBASE_STORAGE_BUCKET` and `GOOGLE_APPLICATION_CREDENTIALS` in `.env`. Use an absolute path for the service-account key.
4. Install and start the three workspaces:

   ```sh
   npm install
   npm run dev
   ```

5. Open the customer site at `http://localhost:5173` and the owner dashboard at `http://localhost:5174`.
6. The API listens on `http://localhost:4000`. The first startup creates the owner account and default business settings. Changing `ADMIN_PASSWORD` after the owner has been created does not reset that account's password.
7. Sign in to the dashboard, set the business phone and UPI ID, upload the business QR, and review package pricing, deposits, and per-date inventory before accepting real bookings.

Run `npm run seed --workspace backend` to upsert the ten demo themes. Re-running it updates only those known demo themes and their initial prop inventory; custom themes, bookings, and existing inventory counts are not deleted. The seed contains sample prices. Replace the illustrative catalogue photography with images you own or have permission to use before launch.

## Configuration

| Variable                                            | Purpose                                                                                            |
| --------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `MONGODB_URI`                                       | MongoDB connection string                                                                          |
| `JWT_SECRET`                                        | Owner session signing secret; use a unique secret of 32+ characters                                |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`                     | Initial owner credentials                                                                          |
| `CLIENT_ORIGINS`                                    | Comma-separated exact browser origins allowed by CORS and the origin check                         |
| `BUSINESS_NAME`, `BUSINESS_PHONE`, `UPI_ID`         | Initial public business settings; owner settings take precedence                                   |
| `FIREBASE_STORAGE_BUCKET`                           | Firebase/Google Cloud Storage bucket name, such as `your-project.firebasestorage.app`              |
| `GOOGLE_APPLICATION_CREDENTIALS`                    | Path to a service-account JSON key stored outside the repository; omit when using Google ADC       |
| `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID` | Optional WhatsApp Business Cloud API credentials; never expose these in Vite variables             |
| `WHATSAPP_TEMPLATE_*`                               | Approved English template names matching the parameter order in `backend/src/services/whatsapp.js` |
| `WHATSAPP_API_VERSION`                              | Graph API version, default `v21.0`                                                                 |

WhatsApp Cloud API messages are sent only when the customer explicitly opts in and both the credentials and corresponding approved template are configured. The site has a `wa.me` click-to-chat fallback. The customer location pin is a static delivery location, not live tracking.

Theme photos and the UPI QR code are stored in Firebase Storage with download-token URLs so the customer site can display them. Payment screenshots are uploaded without public download tokens; the owner-only payment-proof endpoint returns a signed URL that expires after five minutes. Keep the service-account key outside the repository, restrict its bucket access, and use Google Application Default Credentials in production where available. To sign private proof URLs with a hosted service account, grant that identity permission to sign blobs (for example, Service Account Token Creator on itself).

Older payment proofs created before Firebase was enabled still use their original Cloudinary identifiers. Keep the old Cloudinary credentials available only if you need to open those historical proofs; all new uploads use Firebase.

## Build and run

```sh
npm run build
npm start
```

`npm start` starts the API. Serve each Vite build from a static host and configure `/api` to reach the API, or deploy behind a same-site reverse proxy. The owner session cookie uses `SameSite=Strict`; production deployments should keep the customer site, dashboard and API on the same site, enable HTTPS, and set `CLIENT_ORIGINS` to the exact trusted origins.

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
