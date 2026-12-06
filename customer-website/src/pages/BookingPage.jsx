import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { CheckCircle2, Clock3, MessageCircle } from "lucide-react";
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

export default function BookingPage() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const [phone, setPhone] = useState(params.get("phone") || "");
  const [booking, setBooking] = useState(null);
  const [settings, setSettings] = useState({});
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    getPublicSettings()
      .then(setSettings)
      .catch(() => {});
  }, []);

  async function lookup(event) {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      setBooking(await getBooking(id, phone));
    } catch (requestError) {
      setBooking(null);
      setError(
        requestError.response?.data?.message ||
          "Booking not found. Check the mobile number used at checkout.",
      );
    } finally {
      setLoading(false);
    }
  }

  const currentStage = booking ? stages.indexOf(booking.status) : -1;
  return (
    <main className="booking-page">
      <div className="eyebrow">YOUR PARTY, IN PROGRESS</div>
      <h1>
        Booking <em>tracker.</em>
      </h1>
      <p>Enter the mobile number used at checkout to view your booking updates.</p>
      <form className="lookup-form" onSubmit={lookup}>
        <label>
          Mobile number
          <input
            required
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="10-digit number"
          />
        </label>
        <button className="button button-dark" disabled={loading}>
          {loading ? "Looking up…" : "View booking"}
        </button>
      </form>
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
            {booking.rental?.startDate
              ? new Date(booking.rental.startDate).toLocaleDateString("en-IN", {
                  dateStyle: "long",
                })
              : ""}{" "}
            · {booking.rental?.days || 1} rental day(s)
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
