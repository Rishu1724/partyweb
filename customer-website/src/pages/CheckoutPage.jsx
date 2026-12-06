import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, CheckCircle2, Copy, ShieldCheck, Upload } from "lucide-react";
import { getPublicSettings, getTheme, submitBooking, submitPayment } from "../services/api.js";
import LocationPicker from "../components/LocationPicker.jsx";

const initialAddress = {
  line1: "",
  building: "",
  street: "",
  area: "",
  city: "Bengaluru",
  postalCode: "",
  landmark: "",
  instructions: "",
};
const localDate = () => {
  const now = new Date();
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-");
};

export default function CheckoutPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [theme, setTheme] = useState(null);
  const [settings, setSettings] = useState({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [step, setStep] = useState(1);
  const [booking, setBooking] = useState(null);
  const [paymentFile, setPaymentFile] = useState(null);
  const [paymentReference, setPaymentReference] = useState("");
  const [location, setLocation] = useState(null);
  const [address, setAddress] = useState(initialAddress);
  const [customer, setCustomer] = useState({ name: "", phone: "", email: "" });
  const [whatsappOptIn, setWhatsappOptIn] = useState(false);
  const [rental, setRental] = useState({
    startDate: "",
    endDate: "",
    deliveryDate: "",
    deliveryTime: "",
    guests: 2,
    service: "delivery",
  });

  useEffect(() => {
    getPublicSettings()
      .then(setSettings)
      .catch(() => setError("Payment and business details could not be loaded."));
    const themeId = params.get("theme");
    if (themeId)
      getTheme(themeId)
        .then(setTheme)
        .catch(() => setError("The selected theme could not be loaded."));
  }, [params]);

  const selectedPackage = useMemo(
    () =>
      theme?.packages?.find((item) => item._id === params.get("package")) || theme?.packages?.[0],
    [theme, params],
  );
  const days =
    rental.startDate && rental.endDate
      ? Math.max(
          1,
          Math.ceil(
            (new Date(`${rental.endDate}T00:00:00`) - new Date(`${rental.startDate}T00:00:00`)) /
              86400000,
          ),
        )
      : 1;
  const rentalTotal = (selectedPackage?.rentalPrice || 0) * days;
  const deliveryFee = rental.service === "pickup" ? 0 : settings.deliveryCharge || 0;
  const setupFee = rental.service === "setup" ? settings.setupCharge || 0 : 0;
  const estimatedAmount =
    rentalTotal + deliveryFee + setupFee + (selectedPackage?.securityDeposit || 0);
  const payableAmount = booking?.charges.total ?? estimatedAmount;

  function changeCustomer(event) {
    setCustomer((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  function changeAddress(event) {
    setAddress((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  function changeRental(event) {
    setRental((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  function validateBeforePayment() {
    if (!theme || !selectedPackage) return "Please choose a rental theme before checkout.";
    if (!location) return "Select your delivery pin on the map or use your current location.";
    if (!/^[6-9]\d{9}$/.test(customer.phone.replace(/\D/g, "").slice(-10)))
      return "Enter a valid 10-digit Indian mobile number.";
    if (rental.startDate && rental.endDate && rental.endDate < rental.startDate)
      return "The return date must be on or after the rental start date.";
    if (!rental.startDate || !rental.endDate || !rental.deliveryDate)
      return "Choose rental and delivery dates.";
    return "";
  }

  async function createBooking(event) {
    event.preventDefault();
    const validationMessage = validateBeforePayment();
    if (validationMessage) {
      setError(validationMessage);
      return;
    }
    setError("");
    setBusy(true);
    try {
      const created = await submitBooking({
        customer,
        whatsappOptIn,
        themeId: theme._id,
        packageId: selectedPackage._id,
        rental: { ...rental, guests: Number(rental.guests), days },
        address,
        location,
      });
      setBooking(created);
      setStep(2);
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          "We couldn't submit your booking. Please check your details and try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function payAndSubmit(event) {
    event.preventDefault();
    if (!booking || !paymentReference.trim() || !paymentFile) {
      setError(
        "Add your UPI transaction reference and payment screenshot to submit for verification.",
      );
      return;
    }
    const formData = new FormData();
    formData.append("reference", paymentReference.trim());
    formData.append("screenshot", paymentFile);
    formData.append("phone", customer.phone);
    setBusy(true);
    setError("");
    try {
      const result = await submitPayment(booking._id, formData);
      navigate(`/booking/${result._id}`);
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          "Payment details could not be submitted. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function copyUpiId() {
    if (!settings.upiId) return;
    try {
      await navigator.clipboard.writeText(settings.upiId);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setError("Could not copy the UPI ID. Please select and copy it manually.");
    }
  }

  if (!params.get("theme"))
    return (
      <main className="checkout-wrap">
        <div className="empty-state">
          <h1>Choose a theme first.</h1>
          <p>Your celebration starts with finding the right setup.</p>
          <Link className="button button-dark" to="/themes">
            Browse themes
          </Link>
        </div>
      </main>
    );
  if (!theme && error)
    return (
      <main className="empty-state">
        <p>{error}</p>
        <Link to="/themes" className="button button-dark">
          Browse themes
        </Link>
      </main>
    );
  if (!theme) return <main className="loading-state">Getting your booking ready…</main>;

  return (
    <main className="checkout-wrap">
      <Link to={`/themes/${theme._id}`} className="back-link">
        <ArrowLeft size={16} /> Back to {theme.name}
      </Link>
      <div className="checkout-heading">
        <div className="eyebrow">YOUR CELEBRATION, IN THE MAKING</div>
        <h1>{step === 1 ? "Let's make it official." : "One quick payment step."}</h1>
        <p>
          {step === 1
            ? "Share a few details so we can check your dates and delivery."
            : "Pay by UPI and submit your reference. We verify every payment manually."}
        </p>
      </div>
      <div className="checkout-steps">
        <span className="active">
          01 <small>Booking details</small>
        </span>
        <i />
        <span className={step === 2 ? "active" : ""}>
          02 <small>UPI payment</small>
        </span>
      </div>
      {error && (
        <div className="error-banner" role="alert">
          {error}
        </div>
      )}
      <div className="checkout-layout">
        <form className="checkout-form" onSubmit={step === 1 ? createBooking : payAndSubmit}>
          {step === 1 ? (
            <>
              <section className="form-section">
                <div className="form-section-title">
                  <span>01</span>
                  <div>
                    <h2>Your details</h2>
                    <p>We’ll use these to coordinate your booking.</p>
                  </div>
                </div>
                <div className="form-grid">
                  <label>
                    Full name
                    <input
                      required
                      name="name"
                      autoComplete="name"
                      value={customer.name}
                      onChange={changeCustomer}
                      placeholder="Your name"
                    />
                  </label>
                  <label>
                    Mobile number
                    <input
                      required
                      name="phone"
                      type="tel"
                      autoComplete="tel"
                      value={customer.phone}
                      onChange={changeCustomer}
                      placeholder="+91 98765 43210"
                    />
                  </label>
                  <label className="full-field">
                    Email <span className="optional">(optional)</span>
                    <input
                      name="email"
                      type="email"
                      autoComplete="email"
                      value={customer.email}
                      onChange={changeCustomer}
                      placeholder="you@example.com"
                    />
                  </label>
                </div>
                <label className="whatsapp-opt-in">
                  <input
                    type="checkbox"
                    checked={whatsappOptIn}
                    onChange={(event) => setWhatsappOptIn(event.target.checked)}
                  />
                  <span>
                    Send me booking and delivery updates on WhatsApp. I can contact you there if I
                    need help.
                  </span>
                </label>
              </section>
              <section className="form-section">
                <div className="form-section-title">
                  <span>02</span>
                  <div>
                    <h2>Make it a date</h2>
                    <p>We’ll confirm availability before your booking is final.</p>
                  </div>
                </div>
                <div className="form-grid">
                  <label>
                    Rental starts
                    <input
                      required
                      type="date"
                      name="startDate"
                      min={localDate()}
                      value={rental.startDate}
                      onChange={changeRental}
                    />
                  </label>
                  <label>
                    Return date
                    <input
                      required
                      type="date"
                      name="endDate"
                      min={rental.startDate || localDate()}
                      value={rental.endDate}
                      onChange={changeRental}
                    />
                  </label>
                  <label>
                    Delivery date
                    <input
                      required
                      type="date"
                      name="deliveryDate"
                      min={rental.startDate || localDate()}
                      max={rental.endDate || undefined}
                      value={rental.deliveryDate}
                      onChange={changeRental}
                    />
                  </label>
                  <label>
                    Preferred time
                    <select name="deliveryTime" value={rental.deliveryTime} onChange={changeRental}>
                      <option value="">Select a time</option>
                      <option>9 AM – 12 PM</option>
                      <option>12 PM – 3 PM</option>
                      <option>3 PM – 6 PM</option>
                      <option>6 PM – 9 PM</option>
                    </select>
                  </label>
                  <label>
                    Guests
                    <select name="guests" value={rental.guests} onChange={changeRental}>
                      {[2, 4, 6, 8, 10, 15, 20, 30, 50].map((n) => (
                        <option key={n} value={n}>
                          {n} guests
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    How would you like it?
                    <select name="service" value={rental.service} onChange={changeRental}>
                      <option value="delivery">Delivery</option>
                      <option value="setup">Delivery + setup</option>
                      <option value="pickup">I'll collect it</option>
                    </select>
                  </label>
                </div>
              </section>
              <section className="form-section">
                <div className="form-section-title">
                  <span>03</span>
                  <div>
                    <h2>Where's the party?</h2>
                    <p>We'll deliver and collect your rentals at this address.</p>
                  </div>
                </div>
                <LocationPicker
                  address={address}
                  onAddressChange={changeAddress}
                  location={location}
                  onLocationChange={setLocation}
                />
              </section>
              <div className="deposit-policy">
                <ShieldCheck size={19} />
                <p>
                  Your{" "}
                  <strong>
                    ₹{selectedPackage?.securityDeposit?.toLocaleString("en-IN")} refundable deposit
                  </strong>{" "}
                  is returned after your items are brought back and inspected. Normal wear is not
                  charged. Any deductions are explained with evidence and actual costs.
                </p>
              </div>
              <button type="submit" className="button button-dark button-wide" disabled={busy}>
                {busy ? "Submitting…" : "Continue to payment"} {!busy && <ArrowRight size={17} />}
              </button>
            </>
          ) : (
            <>
              <section className="form-section payment-panel">
                <div className="form-section-title">
                  <span>04</span>
                  <div>
                    <h2>Pay securely with UPI</h2>
                    <p>
                      Booking <strong>{booking.bookingNumber}</strong> · Scan with any UPI app.
                    </p>
                  </div>
                </div>
                {settings.upiQrUrl ? (
                  <img className="upi-qr" src={settings.upiQrUrl} alt="Business UPI QR code" />
                ) : (
                  <div className="qr-missing">
                    The business UPI QR code hasn't been configured yet. Please contact us on
                    WhatsApp before paying.
                  </div>
                )}
                <div className="amount-pay">₹{payableAmount.toLocaleString("en-IN")}</div>
                <p className="muted centered">Exact amount to pay for this booking</p>
                <div className="upi-id">
                  <span>{settings.upiId || "UPI ID not configured"}</span>
                  <button type="button" onClick={copyUpiId} disabled={!settings.upiId}>
                    <Copy size={15} />
                    {copied ? "Copied" : "Copy"}
                  </button>
                </div>
                <p className="security-note">
                  <ShieldCheck size={16} /> Your booking stays pending until we verify the payment
                  in our account. Screenshots alone aren't proof of payment.
                </p>
              </section>
              <section className="form-section">
                <div className="form-section-title">
                  <span>05</span>
                  <div>
                    <h2>Submit payment details</h2>
                    <p>Enter the UPI reference shown in your payment app.</p>
                  </div>
                </div>
                <label>
                  UPI transaction reference number
                  <input
                    required
                    value={paymentReference}
                    onChange={(e) => setPaymentReference(e.target.value)}
                    placeholder="12-digit UTR / transaction ID"
                  />
                </label>
                <label className="upload-field">
                  <Upload size={19} />
                  <span>
                    {paymentFile ? paymentFile.name : "Upload payment screenshot (PNG, JPG, WEBP)"}
                  </span>
                  <input
                    required
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => setPaymentFile(e.target.files?.[0] || null)}
                  />
                </label>
                <p className="privacy-note">
                  Your screenshot is used only to help identify the payment. We still verify the
                  actual credit manually.
                </p>
              </section>
              <button
                type="submit"
                className="button button-dark button-wide"
                disabled={busy || !settings.upiQrUrl}
              >
                {busy ? "Submitting payment…" : "Submit for verification"}{" "}
                {!busy && <CheckCircle2 size={17} />}
              </button>
            </>
          )}
        </form>
        <aside className="order-summary">
          <div className="summary-header">
            <span>YOUR LITTLE BIG NIGHT</span>
            <strong>Booking summary</strong>
          </div>
          <div className="summary-theme">
            <img src={theme.coverImage} alt="" />
            <div>
              <strong>{theme.name}</strong>
              <span>{selectedPackage?.name}</span>
            </div>
          </div>
          <div className="summary-line">
            <span>
              Rental ({booking?.rental?.days ?? days}{" "}
              {(booking?.rental?.days ?? days) === 1 ? "day" : "days"})
            </span>
            <strong>₹{(booking?.charges.rental ?? rentalTotal).toLocaleString("en-IN")}</strong>
          </div>
          <div className="summary-line">
            <span>Delivery</span>
            <strong>₹{(booking?.charges.delivery ?? deliveryFee).toLocaleString("en-IN")}</strong>
          </div>
          {(booking?.charges.setup ?? setupFee) > 0 && (
            <div className="summary-line">
              <span>Setup</span>
              <strong>₹{(booking?.charges.setup ?? setupFee).toLocaleString("en-IN")}</strong>
            </div>
          )}
          <div className="summary-line deposit-line">
            <span>Refundable deposit</span>
            <strong>
              ₹
              {(booking?.charges.deposit ?? selectedPackage?.securityDeposit ?? 0).toLocaleString(
                "en-IN",
              )}
            </strong>
          </div>
          <div className="summary-total">
            <span>Total payable</span>
            <strong>₹{payableAmount.toLocaleString("en-IN")}</strong>
          </div>
          <p className="summary-footnote">
            The security deposit is included in today's payment and refunded after return
            inspection.
          </p>
        </aside>
      </div>
    </main>
  );
}
