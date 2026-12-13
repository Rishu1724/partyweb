import { Link, useLocation } from "react-router-dom";

const policyDrafts = {
  terms: {
    title: "Terms and Conditions",
    summary:
      "The owner has approved the rental cancellation, rescheduling, deposit, and late-return rules below as business policy. Legal and business identity details still require review.",
    sections: [
      [
        "Who provides the service",
        "Party Pop is the name used for this celebration-rental service. Before publication, the owner must confirm the legal name and address of the business that operates Party Pop. These terms apply when you browse the catalogue, create an account, or request a rental.",
      ],
      [
        "Booking and payment",
        "A booking request depends on theme and date availability, delivery-area checks, and successful payment. The package, rental dates, service option, price, delivery or setup charge, and security deposit shown at checkout form the proposed order. A booking is confirmed only when the website shows payment as captured and the booking status as confirmed. Payments are handled by the provider shown at checkout; keep your confirmation and receipt.",
      ],
      [
        "Delivery, rental period, and returns",
        "Delivery is limited to the service areas and postal codes shown on the website. Your booking confirmation states the rental dates and selected delivery or delivery-with-setup option. You are responsible for providing an accurate address and arranging access. Return the rented items by the agreed return time with the included components. Contact Party Pop promptly if delivery, access, or return arrangements need to change.",
      ],
      [
        "Cancellation and rescheduling",
        "Cancel at least 7 days before delivery for a full refund of the rental charge. Cancel at least 72 hours but less than 7 days before delivery for a 50% refund of the rental charge. Cancellations less than 72 hours before delivery are not refundable for the rental charge. You may request one date change at least 72 hours before delivery, subject to availability; otherwise the cancellation rule applies. The security deposit remains refundable after return and inspection, subject to the damage rules below. Treatment of delivery, setup, and payment-provider fees, and cancellations initiated by Party Pop, must be confirmed before final publication.",
      ],
      [
        "Security deposit, damage, and late returns",
        "The deposit amount is shown before payment. After return, Party Pop inspects the items; normal wear and tear is not charged. Any deduction is limited to documented, reasonable repair or replacement costs and explained to you with supporting details. The deposit refund target is within 7 business days after inspection, subject to payment-provider processing. A late return may incur the applicable package's extra-day rental price for each additional day. Inspection, evidence, and dispute procedures still require review before final publication.",
      ],
      [
        "Customer support and applicable rights",
        "For booking problems or complaints, use the customer-support contact shown on the website or the support/complaint option in your account. Nothing in these proposed terms removes rights that cannot be excluded under applicable law. The business must review the final legal identity, complaint handling, and dispute-resolution wording before publication.",
      ],
    ],
  },
  privacy: {
    title: "Privacy Policy",
    summary:
      "The owner has approved these data-use and retention practices as business policy. Provider locations, the responsible legal entity, and any required legal disclosures still need review.",
    sections: [
      [
        "Information this website uses",
        "Depending on how you use the service, Party Pop may process your name, email address, mobile and optional WhatsApp numbers, profile details, saved delivery addresses and map coordinates, booking and rental details, payment status and transaction references, support messages, and notification choices. For account security, the service also processes session cookies and limited technical information such as IP address and browser or device details.",
      ],
      [
        "How information is used",
        "Information is used to create and secure accounts, verify contact details, show theme availability, manage bookings and payments, arrange delivery and returns, respond to support requests, protect the service, and meet applicable legal obligations. Checkout records one delivery-location snapshot for the order; you can capture it with browser geolocation or manually select a map pin. Your location is not tracked in the background.",
      ],
      [
        "Service providers and payments",
        "Information may be processed by providers that host the website and API, store account or booking data, deliver email or mobile verification messages, host theme images, or process payments. Payment details are handled by the payment provider; Party Pop receives transaction references and status needed to manage your booking. WhatsApp notifications are sent only if you opt in. The owner must verify the provider names, locations, and required disclosures before publication.",
      ],
      [
        "Location and communications",
        "You can choose whether to allow browser location access and whether to opt in to WhatsApp notifications. You can withdraw WhatsApp consent through your account. Map location is used to support delivery; it is not live tracking.",
      ],
      [
        "Retention, requests, and contact",
        "Keep account information while the account is active. Retain booking, payment, security, and complaint records only as long as reasonably needed for service, accounting, dispute handling, and legal obligations; then delete or de-identify them where appropriate. Customers may submit privacy questions or requests through the support contact shown on the website or the account complaint option. Exact retention periods, account-deletion handling, the responsible legal entity, and privacy-request procedures still need review before launch.",
      ],
    ],
  },
};

export default function PolicyPage() {
  const { pathname } = useLocation();
  const isPrivacyPolicy = pathname === "/privacy";
  const policy = isPrivacyPolicy ? policyDrafts.privacy : policyDrafts.terms;
  return (
    <main className="policy-page">
      <p className="auth-eyebrow">PARTY POP · BUSINESS-APPROVED DRAFT</p>
      <h1>{policy.title}</h1>
      <div className="policy-draft-notice" role="note">
        {policy.summary} Business approval does not replace legal review. Registration remains
        disabled until both policies and the business identity are reviewed and approved, then the
        server is configured to enable sign-up with <code>POLICIES_FINALIZED=true</code>.
      </div>
      {policy.sections.map(([title, body]) => (
        <section key={title}>
          <h2>{title}</h2>
          <p>{body}</p>
        </section>
      ))}
      <Link to="/register" className="text-link">
        Back to registration
      </Link>
    </main>
  );
}
