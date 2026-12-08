import { Link, useLocation } from "react-router-dom";

const policyDrafts = {
  terms: {
    title: "Terms and Conditions",
    summary: "Draft for owner and legal review. Not a final contract.",
    sections: [
      [
        "Bookings",
        "A booking request is subject to theme availability, delivery-area validation, and successful payment confirmation. A booking is not confirmed until the website confirms payment.",
      ],
      [
        "Rental and delivery",
        "Customers are responsible for providing accurate delivery details, ensuring access to the delivery location, and returning rented items as agreed. Delivery is currently limited to the PIN codes shown during checkout.",
      ],
      [
        "Security deposit",
        "Any security deposit, inspection process, deductions, and refund timing must be confirmed in the final policy before launch. The website will show the applicable amount before payment.",
      ],
      [
        "Cancellation and changes",
        "The owner must publish clear cancellation, rescheduling, late-return, damage, and refund rules before accepting live bookings.",
      ],
      [
        "Contact",
        "Add the registered business name, customer-support contact details, and dispute-resolution process before publishing this policy.",
      ],
    ],
  },
  privacy: {
    title: "Privacy Policy",
    summary: "Draft for owner and legal review. Not a final privacy notice.",
    sections: [
      [
        "Information collected",
        "The service may process your name, verified mobile number, email address, profile details, delivery addresses and coordinates, rental details, payment references, and support messages.",
      ],
      [
        "How information is used",
        "Information is used to create and secure your account, verify contact details, manage bookings and delivery, process payments, provide customer support, and meet applicable legal obligations.",
      ],
      [
        "Service providers",
        "The service uses hosting, database, payment, email, SMS, and messaging providers to operate the website. Final provider names, locations, retention terms, and transfer safeguards must be reviewed before launch.",
      ],
      [
        "Location and notifications",
        "Browser location is optional. You can manually select a map pin. WhatsApp messages are sent only after you explicitly opt in, and consent can be withdrawn from your account.",
      ],
      [
        "Retention and your choices",
        "The owner must define retention periods, account-deletion handling, grievance contact information, and applicable data-subject request procedures before publishing this policy.",
      ],
    ],
  },
};

export default function PolicyPage() {
  const { pathname } = useLocation();
  const policy = pathname === "/privacy" ? policyDrafts.privacy : policyDrafts.terms;
  return (
    <main className="policy-page">
      <p className="auth-eyebrow">PARTY POP · DRAFT POLICY</p>
      <h1>{policy.title}</h1>
      <div className="policy-draft-notice" role="note">
        {policy.summary} Account registration stays disabled until the owner sets{" "}
        <code>POLICIES_FINALIZED=true</code> after review.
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
