import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, CheckCircle2, ShieldCheck } from "lucide-react";
import {
  createPaymentOrder,
  getCustomerAddresses,
  getBooking,
  getPublicSettings,
  getTheme,
  submitBooking,
  verifyPayment,
} from "../services/api.js";
import { LocationPinPicker } from "../components/LocationPicker.jsx";
const localDate = () => {
  const now = new Date();
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-");
};

function loadRazorpayCheckout() {
  if (window.Razorpay) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Secure checkout could not be loaded."));
    document.body.appendChild(script);
  });
}

export default function CheckoutPage() {
  const [params] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const bookingId = params.get("booking");
  const themeId = params.get("theme");
  const packageId = params.get("package");
  const addressManagementUrl = `/account?next=${encodeURIComponent(`${location.pathname}${location.search}`)}#addresses`;
  const [theme, setTheme] = useState(null);
  const [settings, setSettings] = useState({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState(1);
  const [booking, setBooking] = useState(null);
  const [paymentAwaitingConfirmation, setPaymentAwaitingConfirmation] = useState(false);
  const [addresses, setAddresses] = useState([]);
  const [addressId, setAddressId] = useState("");
  const [deliveryLocation, setDeliveryLocation] = useState(null);
  const [bookingConfirmed, setBookingConfirmed] = useState(false);
  const [rental, setRental] = useState({
    startDate: "",
    endDate: "",
    deliveryDate: "",
    deliveryTime: "",
    guests: 2,
    service: "delivery",
  });

  useEffect(() => {
    if (bookingId) {
      getBooking(bookingId)
        .then((existingBooking) => {
          if (
            existingBooking.status !== "Payment Pending" ||
            !["Not Submitted", "Rejected"].includes(existingBooking.paymentStatus)
          ) {
            navigate(`/booking/${existingBooking._id}`, { replace: true });
            return;
          }
          setBooking(existingBooking);
          setTheme(existingBooking.theme);
          setStep(2);
        })
        .catch((requestError) =>
          setError(requestError.response?.data?.message || "This booking could not be loaded."),
        );
      return;
    }

    getPublicSettings()
      .then(setSettings)
      .catch(() => setError("Payment and business details could not be loaded."));
    getCustomerAddresses()
      .then(({ addresses: savedAddresses }) => {
        setAddresses(savedAddresses);
        setDeliveryLocation(null);
        setAddressId(
          (current) => current || savedAddresses.find((item) => item.isDefault)?.id || "",
        );
      })
      .catch(() => setError("Your saved delivery addresses could not be loaded."));
    if (themeId)
      getTheme(themeId)
        .then(setTheme)
        .catch(() => setError("The selected theme could not be loaded."));
  }, [bookingId, themeId, navigate]);

  const selectedPackage = useMemo(
    () => theme?.packages?.find((item) => item._id === packageId) || theme?.packages?.[0],
    [theme, packageId],
  );
  const selectedAddress = addresses.find((item) => item.id === addressId);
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
  const deliveryFee = settings.deliveryCharge ?? 100;
  const setupFee = rental.service === "setup" ? (settings.setupCharge ?? 500) : 0;
  const estimatedAmount =
    rentalTotal + deliveryFee + setupFee + (selectedPackage?.securityDeposit || 0);
  const payableAmount = booking?.charges.total ?? estimatedAmount;

  function changeRental(event) {
    setRental((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  function validateBeforePayment() {
    if (!theme || !selectedPackage) return "Please choose a rental theme before checkout.";
    if (!selectedAddress) return "Add or choose a saved delivery address.";
    if (!deliveryLocation)
      return "Capture your current location or select the delivery pin on the map.";
    if (!bookingConfirmed) return "Confirm the booking details before continuing to payment.";
    if (rental.startDate && rental.endDate && rental.endDate < rental.startDate)
      return "The return date must be on or after the rental start date.";
    if (!rental.startDate || !rental.endDate || !rental.deliveryDate)
      return "Choose rental and delivery dates.";
    const allowedPostalCodes = settings.serviceablePostalCodes || ["560078"];
    if (!allowedPostalCodes.includes(selectedAddress.postalCode.trim())) {
      const label = settings.serviceAreaLabel || "Kumaraswamy Layout";
      return `We currently deliver only to ${label} (PIN code${allowedPostalCodes.length === 1 ? "" : "s"} ${allowedPostalCodes.join(", ")}).`;
    }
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
        themeId: theme._id,
        packageId: selectedPackage._id,
        rental: { ...rental, guests: Number(rental.guests), days },
        addressId,
        deliveryLocation: {
          latitude: deliveryLocation.latitude,
          longitude: deliveryLocation.longitude,
          source: deliveryLocation.source,
        },
        bookingConfirmed: true,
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

  async function payWithRazorpay() {
    if (!booking || paymentAwaitingConfirmation) return;
    setBusy(true);
    setError("");
    try {
      await loadRazorpayCheckout();
      const order = await createPaymentOrder(booking._id);
      const checkout = new window.Razorpay({
        key: order.keyId,
        amount: order.amount,
        currency: order.currency,
        name: order.businessName,
        description: `Booking ${order.bookingNumber}`,
        order_id: order.orderId,
        prefill: order.prefill,
        notes: { bookingNumber: order.bookingNumber },
        theme: { color: "#262626" },
        handler: async (response) => {
          setPaymentAwaitingConfirmation(true);
          setError("");
          try {
            const confirmed = await verifyPayment(booking._id, response);
            navigate(`/booking/${confirmed._id}`);
          } catch (requestError) {
            setError(
              requestError.response?.data?.message ||
                "Payment may have completed, but confirmation is still pending. Do not pay again; check your booking status.",
            );
          } finally {
            setBusy(false);
          }
        },
        modal: {
          ondismiss: () => setBusy(false),
        },
      });
      checkout.on("payment.failed", (response) => {
        setBusy(false);
        setError(response.error?.description || "Payment did not complete. Please try again.");
      });
      checkout.open();
    } catch (requestError) {
      setBusy(false);
      setError(
        requestError.response?.data?.message ||
          requestError.message ||
          "Secure checkout could not be started. Please try again.",
      );
    }
  }

  if (!bookingId && !themeId)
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
            : "Pay securely through Razorpay to confirm your booking."}
        </p>
      </div>
      <div className="checkout-steps">
        <span className="active">
          01 <small>Booking details</small>
        </span>
        <i />
        <span className={step === 2 ? "active" : ""}>
          02 <small>Secure payment</small>
        </span>
      </div>
      {error && (
        <div className="error-banner" role="alert">
          {error}
        </div>
      )}
      <div className="checkout-layout">
        <form className="checkout-form" onSubmit={createBooking}>
          {step === 1 ? (
            <>
              <section className="form-section">
                <div className="form-section-title">
                  <span>01</span>
                  <div>
                    <h2>Choose your delivery address</h2>
                    <p>Choose your saved address, then confirm the delivery pin for this order.</p>
                  </div>
                </div>
                {addresses.length ? (
                  <>
                    <div className="checkout-address-options">
                      {addresses.map((savedAddress) => (
                        <label className="checkout-address-option" key={savedAddress.id}>
                          <input
                            type="radio"
                            name="deliveryAddress"
                            value={savedAddress.id}
                            checked={addressId === savedAddress.id}
                            onChange={() => {
                              setAddressId(savedAddress.id);
                              setDeliveryLocation(null);
                            }}
                          />
                          <span>
                            <strong>
                              {savedAddress.label}
                              {savedAddress.isDefault ? " · Default" : ""}
                            </strong>
                            <small>
                              {savedAddress.houseNumber}, {savedAddress.street}, {savedAddress.area}
                              , {savedAddress.city} {savedAddress.postalCode}
                            </small>
                          </span>
                        </label>
                      ))}
                    </div>
                    {selectedAddress && (
                      <LocationPinPicker
                        location={deliveryLocation}
                        initialLocation={{
                          latitude: selectedAddress.latitude,
                          longitude: selectedAddress.longitude,
                        }}
                        onLocationChange={setDeliveryLocation}
                        title="Current delivery pin"
                        description="Capture GPS now or manually adjust the pin. This one-time location is sent to the owner for delivery."
                      />
                    )}
                  </>
                ) : (
                  <div className="notice">
                    No saved addresses yet. Add one in your{" "}
                    <Link to={addressManagementUrl}>account</Link> before booking.
                  </div>
                )}
                <Link className="button button-outline" to={addressManagementUrl}>
                  Manage delivery addresses
                </Link>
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
                    Preferred delivery time (optional)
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
                    </select>
                  </label>
                </div>
              </section>
              <section className="form-section">
                <div className="form-section-title">
                  <span>03</span>
                  <div>
                    <h2>Confirm your booking</h2>
                    <p>We’ll use your saved profile and delivery address for this rental.</p>
                  </div>
                </div>
                <label className="auth-check">
                  <input
                    type="checkbox"
                    checked={bookingConfirmed}
                    onChange={(event) => setBookingConfirmed(event.target.checked)}
                    required
                  />
                  <span>
                    I confirm the selected theme, rental dates, saved delivery address, delivery
                    pin, and displayed total.
                  </span>
                </label>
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
                    <h2>Pay securely with Razorpay</h2>
                    <p>
                      Booking <strong>{booking.bookingNumber}</strong>
                    </p>
                  </div>
                </div>
                <div className="amount-pay">₹{payableAmount.toLocaleString("en-IN")}</div>
                <p className="muted centered">Exact amount, including the refundable deposit</p>
                <p className="security-note">
                  <ShieldCheck size={16} /> Your payment is confirmed only after Razorpay verifies
                  it with our server.
                </p>
              </section>
              <button
                type="button"
                className="button button-dark button-wide"
                onClick={payWithRazorpay}
                disabled={busy || paymentAwaitingConfirmation}
              >
                {busy
                  ? "Opening secure checkout…"
                  : paymentAwaitingConfirmation
                    ? "Payment confirmation pending"
                    : "Pay with Razorpay"}{" "}
                {!busy && <CheckCircle2 size={17} />}
              </button>
              {paymentAwaitingConfirmation && (
                <Link className="button button-outline button-wide" to={`/booking/${booking._id}`}>
                  Check booking status
                </Link>
              )}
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
              <span>{booking?.packageName || selectedPackage?.name}</span>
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
