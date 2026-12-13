import { Link, useLocation } from "react-router-dom";

const policyDrafts = {
  terms: {
    title: "Terms and Conditions",
    summary: "Review draft based on the current Party Pop website. Not a final contract.",
    sections: [
      [
        "Using the rental service",
        "Party Pop offers celebration themes and related items for rental. The themes, packages, rental dates, prices, delivery or setup options, and any security deposit shown at checkout apply to the request you submit. You must provide accurate account, contact, rental, and delivery information.",
      ],
      [
        "Booking and payment",
        "A submitted request is subject to theme and date availability, service-area checks, and payment confirmation. A booking is confirmed only after the website reports that payment has been captured and the booking status is updated. Payments are processed through the payment provider shown at checkout. Keep your booking confirmation and payment receipt.",
      ],
      [
        "Delivery, rental period, and returns",
        "Delivery is available only in the service areas and postal codes shown by the website. The selected package and booking confirmation state the rental dates and available service option. You must provide a deliverable address and coordinate access and return with Party Pop. The owner must confirm delivery, handover, and return time procedures before accepting live bookings.",
      ],
      [
        "Deposits, condition, and returns",
        "Any security deposit is shown before payment. The website currently describes the deposit as refundable after returned items are inspected, with normal wear and tear not charged and any deduction explained with evidence and actual costs. Inspection timing, deduction limits, and deposit-refund timing still require business confirmation before this draft can become final.",
      ],
      [
        "Cancellations, rescheduling, and late returns",
        "Cancellation deadlines, rescheduling eligibility, cancellation charges, refunds, late-return charges, and the process for reporting a problem have not yet been set in the published policy. These rules must be supplied by the business and reviewed before registration and live bookings are enabled.",
      ],
      [
        "Business contact and disputes",
        "The business's legal name, customer-support contact, complaint process, and applicable dispute-resolution details must be added and reviewed before this policy is finalized.",
      ],
    ],
  },
  privacy: {
    title: "Privacy Policy",
    summary: "Review draft describing current website data use. Not a final privacy notice.",
    sections: [
      [
        "Information this website uses",
        "Depending on how you use the service, Party Pop processes your name, email address, mobile and optional WhatsApp numbers, account and profile details, saved delivery addresses and map coordinates, booking and rental details, payment references, and customer-support messages. The website also uses account-session cookies to keep you signed in.",
      ],
      [
        "How information is used",
        "Information is used to create and secure accounts, verify contact details, show availability, take and manage rental requests, coordinate delivery and returns, process payments, respond to support requests, prevent misuse, and meet applicable legal obligations. Browser location is optional; you can enter an address and select a map location manually.",
      ],
      [
        "Service providers",
        "Information may be processed by providers that host the website and API, store account or booking data, deliver email or mobile verification messages, host theme images, or process payments. WhatsApp notifications are sent only when you opt in. The business must confirm the provider list, provider locations, and any required transfer disclosures before this notice is finalized.",
      ],
      [
        "Security and retention",
        "The service uses account verification and session controls to protect access. No complete data-retention schedule or account-deletion process is currently published. The business must set retention periods, explain how deletion or access requests are handled, and add an appropriate privacy contact before launch.",
      ],
      [
        "Your choices and privacy contact",
        "You can choose whether to share browser location and whether to opt in to WhatsApp notifications. The business must provide a contact for privacy questions and requests, explain how to withdraw notification consent, and confirm any other rights and response procedures that apply before this notice is finalized.",
      ],
    ],
  },
};

export default function PolicyPage() {
  const { pathname } = useLocation();
  const policy = pathname === "/privacy" ? policyDrafts.privacy : policyDrafts.terms;
  return (
    <main className="policy-page">
      <p className="auth-eyebrow">PARTY POP · REVIEW DRAFT</p>
      <h1>{policy.title}</h1>
      <div className="policy-draft-notice" role="note">
        {policy.summary} Registration remains disabled until both policies and the missing business
        details are reviewed and approved. The owner must then set{" "}
        <code>POLICIES_FINALIZED=true</code>.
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
