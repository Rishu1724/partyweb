import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowRight, CheckCircle2, Clock3, MessageCircle } from "lucide-react";
import { getBooking, getPublicSettings } from "../services/api.js";

const stages = [
  "Booking Submitted",
  "Payment Pending",
  "Payment Verified",
  "Booking Confirmed",
  "Preparing Order",
  "Out for Delivery",
  "Delivered",
  "Rental Active",
  "Return Scheduled",
  "Returned",
  "Inspection Completed",
  "Deposit Refunded",
  "Completed",
];

function formatBookingDate(value) {
  return value
    ? new Date(value).toLocaleDateString("en-IN", {
        dateStyle: "long",
      })
    : "Not set";
}

export default function BookingPage() {
  const { id } = useParams();
  const [booking, setBooking] = useState(null);
  const [settings, setSettings] = useState({});
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    getPublicSettings()
      .then(setSettings)
      .catch(() => {});
    getBooking(id)
      .then(setBooking)
      .catch((requestError) => {
        setError(requestError.response?.data?.message || "This booking could not be loaded.");
      })
      .finally(() => setLoading(false));
  }, [id]);

  const currentStage = booking ? stages.indexOf(booking.status) : -1;
  return (
    <main className="booking-page">
      <div className="eyebrow">YOUR PARTY, IN PROGRESS</div>
      <h1>
        Booking <em>tracker.</em>
      </h1>
      <p>View the latest status and payment details for this booking.</p>
      {loading && <div className="loading-state">Loading your booking…</div>}
      {error && <div className="error-banner">{error}</div>}
      {booking && (
        <div className="booking-card">
          <div className="booking-success">
            <CheckCircle2 size={25} />
            <div>
              <strong>{booking.status}</strong>
              <span>Booking {booking.bookingNumber}</span>
            </div>
          </div>
          <h2>{booking.theme?.name || "Your party rental"}</h2>
          <p>
            {formatBookingDate(booking.rental?.startDate)} –{" "}
            {formatBookingDate(booking.rental?.endDate)} · {booking.rental?.days || 1} rental day(s)
          </p>
          <p className="booking-schedule">
            Delivery: {formatBookingDate(booking.rental?.deliveryDate)} ·{" "}
            {booking.rental?.deliveryTime || "Time to be confirmed"} ·{" "}
            {booking.rental?.service === "setup" ? "Delivery + setup" : "Delivery"}
            {booking.rental?.guests ? ` · ${booking.rental.guests} guests` : ""}
          </p>
          <div className="progress-list">
            {stages
              .filter((stage) => stage !== "Payment Pending")
              .map((stage) => {
                const index = stages.indexOf(stage);
                const done = index <= currentStage && booking.status !== "Cancelled";
                return (
                  <div key={stage} className={done ? "progress-item done" : "progress-item"}>
                    <span>{done ? <CheckCircle2 size={17} /> : <Clock3 size={17} />}</span>
                    <div>
                      <strong>{stage}</strong>
                      {stage === booking.status && <small>Current status</small>}
                    </div>
                  </div>
                );
              })}
          </div>
          <p className="payment-status">
            Payment status: <strong>{booking.paymentStatus}</strong>
          </p>
          {booking.status === "Payment Pending" &&
            ["Not Submitted", "Rejected"].includes(booking.paymentStatus) && (
              <Link
                className="button button-dark button-wide"
                to={`/checkout?booking=${encodeURIComponent(booking._id)}`}
              >
                Continue to payment <ArrowRight size={17} />
              </Link>
            )}
          <p className="tracking-note">We'll contact you on WhatsApp as your booking progresses.</p>
          {settings.businessPhone && (
            <a
              className="button button-outline"
              href={`https://wa.me/${settings.businessPhone.replace(/\D/g, "")}?text=${encodeURIComponent(`Hi, I'm ${booking.customer?.name || "a customer"}. Booking ${booking.bookingNumber} for ${booking.theme?.name || "my party rental"} on ${new Date(booking.rental?.startDate).toLocaleDateString("en-IN")}. Current status: ${booking.status}.`)}`}
              target="_blank"
              rel="noreferrer"
            >
              <MessageCircle size={16} /> Contact us on WhatsApp
            </a>
          )}
        </div>
      )}
      <Link className="back-link" to="/themes">
        ← Browse more themes
      </Link>
    </main>
  );
}
