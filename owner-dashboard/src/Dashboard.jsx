import { useCallback, useEffect, useState } from "react";
import {
  Check,
  CircleDollarSign,
  ClipboardList,
  ExternalLink,
  LogOut,
  MapPin,
  MessageSquare,
  Package,
  Shapes,
  Search,
  Settings,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import * as api from "./services/api.js";
import ThemeManagement from "./ThemeManagement.jsx";
import PropInventoryPanel from "./PropInventoryPanel.jsx";

const states = [
  "Booking Confirmed",
  "Preparing Order",
  "Out for Delivery",
  "Delivered",
  "Rental Active",
  "Return Scheduled",
  "Returned",
  "Inspection Completed",
  "Completed",
];
const tabs = [
  ["bookings", ClipboardList, "Bookings"],
  ["payments", CircleDollarSign, "Payments"],
  ["packages", Package, "Packages"],
  ["themes", Shapes, "Themes"],
  ["inventory", ClipboardList, "Inventory"],
  ["customers", Users, "Customers"],
  ["complaints", MessageSquare, "Complaints"],
  ["settings", Settings, "Settings"],
];
const money = (value) => `₹${Number(value || 0).toLocaleString("en-IN")}`;

function Login({ onLogin }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api.login({ email, password });
      onLogin();
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Unable to sign in.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="login-shell">
      <div className="login-brand">
        <span className="logo-mark">p.</span>
        <span>
          party pop <small>OWNER STUDIO</small>
        </span>
      </div>
      <form className="login-card" onSubmit={submit}>
        <div className="eyebrow">WELCOME BACK</div>
        <h1>
          Your celebrations,
          <br />
          <em>under control.</em>
        </h1>
        <p>Sign in to manage bookings, payments and deliveries.</p>
        {error && <div className="error">{error}</div>}
        <label>
          Email address
          <input
            required
            type="email"
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="owner@example.com"
          />
        </label>
        <label>
          Password
          <input
            required
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Your password"
          />
        </label>
        <button className="primary-button" disabled={busy}>
          {busy ? "Signing in…" : "Sign in to dashboard"}
        </button>
      </form>
      <small className="login-foot">Secure owner access · Party Pop</small>
    </main>
  );
}

function BookingTable({ bookings, onSelect }) {
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>BOOKING</th>
            <th>CUSTOMER</th>
            <th>THEME</th>
            <th>EVENT DATE</th>
            <th>PAYMENT</th>
            <th>STATUS</th>
          </tr>
        </thead>
        <tbody>
          {bookings.map((booking) => (
            <tr key={booking._id} onClick={() => onSelect(booking._id)}>
              <td>
                <strong>{booking.bookingNumber}</strong>
                <small>{new Date(booking.createdAt).toLocaleDateString("en-IN")}</small>
              </td>
              <td>
                <strong>{booking.customer.name}</strong>
                <small>{booking.customer.phone}</small>
              </td>
              <td>{booking.theme?.name || "Theme"}</td>
              <td>
                {new Date(booking.rental.deliveryDate).toLocaleDateString("en-IN", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                })}
              </td>
              <td>
                <span
                  className={`tag ${booking.paymentStatus === "Paid" ? "tag-green" : booking.paymentStatus === "Not Submitted" ? "tag-neutral" : "tag-amber"}`}
                >
                  {booking.paymentStatus}
                </span>
              </td>
              <td>
                <span className="status-dot" />
                {booking.status}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {bookings.length === 0 && (
        <div className="empty-table">No bookings found for this filter.</div>
      )}
    </div>
  );
}

function BookingDetails({ id, onClose, refresh }) {
  const [booking, setBooking] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [proofBusy, setProofBusy] = useState(false);
  const [refund, setRefund] = useState({
    refundAmount: "",
    deductionAmount: "0",
    deductionReason: "",
    refundReference: "",
  });
  useEffect(() => {
    api
      .getBooking(id)
      .then(setBooking)
      .catch(() => setError("Could not load booking details."));
  }, [id]);
  async function verify(approved) {
    setBusy(true);
    setError("");
    try {
      await api.verifyPayment(id, approved);
      await refresh();
      setBooking(await api.getBooking(id));
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Payment update failed.");
    } finally {
      setBusy(false);
    }
  }
  async function advance(status) {
    setBusy(true);
    setError("");
    try {
      await api.updateBookingStatus(id, status);
      await refresh();
      setBooking(await api.getBooking(id));
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Booking update failed.");
    } finally {
      setBusy(false);
    }
  }
  async function submitRefund(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api.refundDeposit(id, {
        ...refund,
        refundAmount: Number(refund.refundAmount),
        deductionAmount: Number(refund.deductionAmount),
      });
      await refresh();
      setBooking(await api.getBooking(id));
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not record refund.");
    } finally {
      setBusy(false);
    }
  }
  async function openPaymentProof(event) {
    event.preventDefault();
    setProofBusy(true);
    setError("");
    try {
      const { url } = await api.getPaymentProof(id);
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Payment proof could not be opened.");
    } finally {
      setProofBusy(false);
    }
  }
  if (!booking && !error)
    return (
      <div className="drawer-backdrop" onMouseDown={onClose}>
        <aside className="drawer" onMouseDown={(e) => e.stopPropagation()}>
          Loading booking…
        </aside>
      </div>
    );
  return (
    <div className="drawer-backdrop" onMouseDown={onClose}>
      <aside className="drawer" onMouseDown={(e) => e.stopPropagation()}>
        <div className="drawer-heading">
          <div>
            <span className="eyebrow">BOOKING DETAILS</span>
            <h2>{booking?.bookingNumber || "Booking"}</h2>
          </div>
          <button className="icon-button" onClick={onClose} aria-label="Close">
            <X size={19} />
          </button>
        </div>
        {error && <div className="error">{error}</div>}
        {booking && (
          <>
            <div className="drawer-status">
              <span
                className={`tag ${booking.paymentStatus === "Paid" ? "tag-green" : booking.paymentStatus === "Not Submitted" ? "tag-neutral" : "tag-amber"}`}
              >
                {booking.paymentStatus}
              </span>
              <strong>{booking.status}</strong>
            </div>
            <h3>Customer</h3>
            <div className="detail-pair">
              <span>Name</span>
              <b>{booking.customer.name}</b>
            </div>
            <div className="detail-pair">
              <span>Account phone</span>
              <a href={`tel:+91${booking.customer.phone}`}>{booking.customer.phone}</a>
            </div>
            <div className="detail-pair">
              <span>Email</span>
              {booking.customer.email ? (
                <a href={`mailto:${booking.customer.email}`}>{booking.customer.email}</a>
              ) : (
                <b>—</b>
              )}
            </div>
            {booking.customer.whatsAppNumber && (
              <div className="detail-pair">
                <span>WhatsApp</span>
                <a
                  href={`https://wa.me/${booking.customer.whatsAppNumber.replace(/\D/g, "")}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  {booking.customer.whatsAppNumber}
                </a>
              </div>
            )}
            {booking.customer.alternateContact && (
              <div className="detail-pair">
                <span>Alternate phone</span>
                <a href={`tel:${booking.customer.alternateContact}`}>
                  {booking.customer.alternateContact}
                </a>
              </div>
            )}
            {booking.customer.preferredCommunication && (
              <div className="detail-pair">
                <span>Preferred contact</span>
                <b>{booking.customer.preferredCommunication}</b>
              </div>
            )}
            <h3>Delivery location</h3>
            <p className="address-copy">
              {booking.address.line1}, {booking.address.building} {booking.address.street},{" "}
              {booking.address.area}, {booking.address.city} {booking.address.postalCode}
              {booking.address.landmark ? ` · Near ${booking.address.landmark}` : ""}
            </p>
            <p className="address-copy">Instructions: {booking.address.instructions || "None"}</p>
            <a className="map-button" href={booking.mapsUrl} target="_blank" rel="noreferrer">
              <MapPin size={16} /> Open delivery pin in Maps <ExternalLink size={14} />
            </a>
            <div className="detail-pair">
              <span>Pin captured</span>
              <b>
                {booking.location?.capturedAt
                  ? new Date(booking.location.capturedAt).toLocaleString("en-IN", {
                      timeZone: "Asia/Kolkata",
                    })
                  : "Saved address pin"}
              </b>
            </div>
            <div className="detail-pair">
              <span>Pin source</span>
              <b>
                {booking.location?.source === "gps"
                  ? "GPS snapshot at checkout"
                  : booking.location?.source === "manual"
                    ? "Customer-selected map pin"
                    : "Previously saved address"}
              </b>
            </div>
            <h3>Rental</h3>
            <div className="detail-pair">
              <span>Theme / package</span>
              <b>
                {booking.theme?.name} · {booking.packageName}
              </b>
            </div>
            <div className="detail-pair">
              <span>Dates</span>
              <b>
                {new Date(booking.rental.startDate).toLocaleDateString("en-IN")} –{" "}
                {new Date(booking.rental.endDate).toLocaleDateString("en-IN")}
              </b>
            </div>
            <div className="detail-pair">
              <span>Delivery</span>
              <b>
                {booking.rental.deliveryDate
                  ? new Date(booking.rental.deliveryDate).toLocaleDateString("en-IN")
                  : "Not scheduled"}{" "}
                · {booking.rental.deliveryTime || "Time to be confirmed"}
              </b>
            </div>
            <div className="detail-pair">
              <span>Service / guests</span>
              <b>
                {booking.rental.service === "setup" ? "Delivery + setup" : "Delivery"} ·{" "}
                {booking.rental.guests} guests
              </b>
            </div>
            <h3>Payment & deposit</h3>
            <div className="detail-pair">
              <span>
                {booking.payment?.provider === "razorpay"
                  ? "Razorpay payment"
                  : "Payment reference"}
              </span>
              <b>
                {booking.payment?.razorpayPaymentId ||
                  booking.payment?.reference ||
                  "Not submitted"}
              </b>
            </div>
            <div className="detail-pair">
              <span>Total</span>
              <b>{money(booking.charges.total)}</b>
            </div>
            <div className="detail-pair">
              <span>Deposit</span>
              <b>
                {money(booking.charges.deposit)} · {booking.deposit.status}
              </b>
            </div>
            {booking.payment?.refundRequired && (
              <p className="error">
                Payment was captured after this booking was cancelled. Contact the customer to
                arrange a refund.
              </p>
            )}
            {booking.payment?.submittedAt && (
              <button className="proof-link" onClick={openPaymentProof} disabled={proofBusy}>
                {proofBusy ? "Opening…" : "View private payment screenshot"}{" "}
                <ExternalLink size={14} />
              </button>
            )}
            {booking.paymentStatus !== "Paid" && booking.payment?.reference && (
              <div className="action-row">
                <button className="approve-button" disabled={busy} onClick={() => verify(true)}>
                  <Check size={15} /> Verify & confirm
                </button>
                <button className="reject-button" disabled={busy} onClick={() => verify(false)}>
                  <X size={15} /> Reject
                </button>
              </div>
            )}
            {booking.paymentStatus === "Paid" &&
              !["Completed", "Cancelled", "Deposit Refunded"].includes(booking.status) && (
                <label className="status-picker">
                  Update delivery status
                  <select
                    value=""
                    onChange={(e) => e.target.value && advance(e.target.value)}
                    disabled={busy}
                  >
                    <option value="">Choose status…</option>
                    {states.map((status) => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            {booking.status === "Deposit Refunded" && (
              <button
                className="approve-button completion-button"
                disabled={busy}
                onClick={() => advance("Completed")}
              >
                Complete booking
              </button>
            )}
            {booking.status === "Payment Pending" && booking.paymentStatus !== "Paid" && (
              <button
                className="cancel-booking"
                disabled={busy}
                onClick={() => advance("Cancelled")}
              >
                Cancel unpaid booking and release reserved dates
              </button>
            )}
            {booking.status === "Inspection Completed" &&
              !["Refunded", "Partially deducted"].includes(booking.deposit.status) && (
                <form className="refund-form" onSubmit={submitRefund}>
                  <h3>Record deposit refund</h3>
                  <p>Record the refund after you send it manually through UPI.</p>
                  <label>
                    Refund amount
                    <input
                      required
                      type="number"
                      min="0"
                      step="1"
                      value={refund.refundAmount}
                      onChange={(e) => setRefund({ ...refund, refundAmount: e.target.value })}
                    />
                  </label>
                  <label>
                    Deduction amount
                    <input
                      required
                      type="number"
                      min="0"
                      step="1"
                      value={refund.deductionAmount}
                      onChange={(e) => setRefund({ ...refund, deductionAmount: e.target.value })}
                    />
                  </label>
                  <label>
                    Deduction reason (if any)
                    <input
                      value={refund.deductionReason}
                      onChange={(e) => setRefund({ ...refund, deductionReason: e.target.value })}
                    />
                  </label>
                  <label>
                    Refund UPI reference
                    <input
                      required
                      value={refund.refundReference}
                      onChange={(e) => setRefund({ ...refund, refundReference: e.target.value })}
                    />
                  </label>
                  <button className="primary-button" disabled={busy}>
                    Save refund record
                  </button>
                </form>
              )}
          </>
        )}
      </aside>
    </div>
  );
}

function SettingsPanel() {
  const [form, setForm] = useState(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    api
      .getSettings()
      .then((settings) =>
        setForm({
          businessName: settings.businessName || "",
          businessPhone: settings.businessPhone || "",
          deliveryCharge: settings.deliveryCharge ?? 100,
          setupCharge: settings.setupCharge ?? 500,
          serviceAreas: (settings.serviceAreas || ["Bengaluru"]).join(", "),
          serviceAreaLabel: settings.serviceAreaLabel || "Kumaraswamy Layout",
          serviceablePostalCodes: (settings.serviceablePostalCodes || ["560078"]).join(", "),
        }),
      )
      .catch(() => setError("Could not load settings."));
  }, []);
  function update(key, value) {
    setForm((current) => ({ ...current, [key]: value }));
  }
  async function save(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const saved = await api.saveSettings({
        ...form,
        deliveryCharge: Number(form.deliveryCharge),
        setupCharge: Number(form.setupCharge),
        serviceAreas: form.serviceAreas
          .split(",")
          .map((area) => area.trim())
          .filter(Boolean),
        serviceablePostalCodes: form.serviceablePostalCodes
          .split(",")
          .map((postalCode) => postalCode.trim())
          .filter(Boolean),
      });
      setForm({
        ...saved,
        serviceAreas: (saved.serviceAreas || []).join(", "),
        serviceablePostalCodes: (saved.serviceablePostalCodes || []).join(", "),
      });
      setNotice("Business settings saved.");
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Settings could not be saved.");
    } finally {
      setBusy(false);
    }
  }
  if (!form) return <div className="panel-loading">Loading settings…</div>;
  return (
    <div className="settings-page">
      <div className="page-title">
        <div>
          <span className="eyebrow">YOUR BUSINESS, YOUR WAY</span>
          <h1>Business settings</h1>
          <p>Keep payment and delivery details up to date.</p>
        </div>
      </div>
      {error && <div className="error">{error}</div>}
      {notice && <div className="success">{notice}</div>}
      <div className="settings-grid">
        <form className="settings-card" onSubmit={save}>
          <h2>Business details</h2>
          <label>
            Business name
            <input
              required
              value={form.businessName}
              onChange={(e) => update("businessName", e.target.value)}
            />
          </label>
          <label>
            WhatsApp business number
            <input
              value={form.businessPhone}
              onChange={(e) => update("businessPhone", e.target.value)}
              placeholder="919876543210"
            />
          </label>
          <p className="help-text">Use country code without + or spaces for wa.me links.</p>
          <label>
            Delivery charge (₹)
            <input
              type="number"
              min="0"
              value={form.deliveryCharge}
              onChange={(e) => update("deliveryCharge", e.target.value)}
            />
          </label>
          <label>
            Setup charge (₹)
            <input
              type="number"
              min="0"
              value={form.setupCharge}
              onChange={(e) => update("setupCharge", e.target.value)}
            />
          </label>
          <label>
            Delivery cities (comma separated)
            <input
              value={form.serviceAreas}
              onChange={(e) => update("serviceAreas", e.target.value)}
            />
          </label>
          <p className="help-text">
            City names must match the city entered in the checkout address.
          </p>
          <label>
            Delivery area name
            <input
              required
              value={form.serviceAreaLabel}
              onChange={(e) => update("serviceAreaLabel", e.target.value)}
              placeholder="Kumaraswamy Layout"
            />
          </label>
          <label>
            Allowed PIN codes (comma separated)
            <input
              required
              value={form.serviceablePostalCodes}
              onChange={(e) => update("serviceablePostalCodes", e.target.value)}
              placeholder="560078"
            />
          </label>
          <button className="primary-button" disabled={busy}>
            Save business details
          </button>
        </form>
        <section className="settings-card qr-card">
          <h2>Online payments</h2>
          <p>
            Customer payments use Razorpay Checkout. Configure test or live Razorpay keys and the
            payment webhook in the backend environment.
          </p>
          <div className="secure-callout">
            <ShieldCheck size={17} /> Razorpay secrets stay server-side; they are never shown in
            this dashboard or sent to customer browsers.
          </div>
        </section>
      </div>
    </div>
  );
}

function PackagesPanel() {
  const [themes, setThemes] = useState([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [values, setValues] = useState({});
  useEffect(() => {
    api
      .getThemes()
      .then((items) => {
        setThemes(items);
        const next = {};
        items.forEach((theme) =>
          theme.packages.forEach((pkg) => {
            next[pkg._id] = {
              rentalPrice: pkg.rentalPrice,
              securityDeposit: pkg.securityDeposit,
              inventory: pkg.inventory,
            };
          }),
        );
        setValues(next);
      })
      .catch(() => setError("Could not load rental packages."));
  }, []);
  function change(packageId, key, value) {
    setValues((current) => ({ ...current, [packageId]: { ...current[packageId], [key]: value } }));
  }
  async function save(themeId, pkg) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await api.updatePackage(themeId, pkg._id, {
        rentalPrice: Number(values[pkg._id].rentalPrice),
        securityDeposit: Number(values[pkg._id].securityDeposit),
        inventory: Number(values[pkg._id].inventory),
      });
      setNotice(`${pkg.name} updated. Prices and deposit amounts are used for new bookings.`);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Package could not be updated.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="settings-page">
      <div className="page-title">
        <div>
          <span className="eyebrow">RENTAL CATALOGUE</span>
          <h1>Packages & pricing</h1>
          <p>Set rental rates, refundable deposits and the number available per date.</p>
        </div>
      </div>
      {error && <div className="error">{error}</div>}
      {notice && <div className="success">{notice}</div>}
      <div className="package-list">
        {themes.map((theme) => (
          <section key={theme._id} className="package-theme">
            <div className="package-theme-title">
              <img src={theme.coverImage} alt="" />
              <div>
                <strong>{theme.name}</strong>
                <small>
                  {theme.category} · up to {theme.guestCapacity} guests
                </small>
              </div>
            </div>
            {theme.packages.map((pkg) => (
              <div className="package-edit" key={pkg._id}>
                <strong>{pkg.name}</strong>
                <label>
                  Rental price (₹)
                  <input
                    type="number"
                    min="0"
                    value={values[pkg._id]?.rentalPrice ?? ""}
                    onChange={(e) => change(pkg._id, "rentalPrice", e.target.value)}
                  />
                </label>
                <label>
                  Refundable deposit (₹)
                  <input
                    type="number"
                    min="0"
                    value={values[pkg._id]?.securityDeposit ?? ""}
                    onChange={(e) => change(pkg._id, "securityDeposit", e.target.value)}
                  />
                </label>
                <label>
                  Units / date
                  <input
                    type="number"
                    min="0"
                    value={values[pkg._id]?.inventory ?? ""}
                    onChange={(e) => change(pkg._id, "inventory", e.target.value)}
                  />
                </label>
                <button
                  className="primary-button"
                  disabled={busy}
                  onClick={() => save(theme._id, pkg)}
                >
                  Save package
                </button>
              </div>
            ))}
          </section>
        ))}
      </div>
    </div>
  );
}

function CustomersPanel() {
  const [customers, setCustomers] = useState([]);
  const [search, setSearch] = useState("");
  const [reasons, setReasons] = useState({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (searchTerm) => {
    try {
      const response = await api.getCustomers(searchTerm ? { search: searchTerm } : {});
      setCustomers(response.customers);
      setError("");
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Customer records could not be loaded.");
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => load(search), 250);
    return () => window.clearTimeout(timer);
  }, [load, search]);

  async function toggleSuspension(customer) {
    const suspended = !customer.suspendedAt;
    const reason = reasons[customer.id] || "";
    if (suspended && reason.trim().length < 5) {
      setError("Enter a clear suspension reason of at least five characters.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await api.updateCustomerStatus(customer.id, { suspended, reason });
      await load();
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Customer status could not be updated.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="customer-admin-panel">
      <div className="page-title">
        <div>
          <span className="eyebrow">CUSTOMER ACCOUNTS</span>
          <h1>Customers</h1>
          <p>Search verification status, account standing and booking history.</p>
        </div>
      </div>
      {error && <div className="error">{error}</div>}
      <label className="admin-search">
        <Search size={17} />
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search name, mobile or email"
        />
      </label>
      <div className="customer-admin-list">
        {customers.map((customer) => (
          <article className="customer-admin-card" key={customer.id}>
            <header>
              <div>
                <strong>{customer.fullName || "Customer"}</strong>
                <small>
                  {customer.phone} · {customer.email}
                </small>
              </div>
              <span className={customer.suspendedAt ? "tag tag-amber" : "tag tag-green"}>
                {customer.suspendedAt
                  ? "Suspended"
                  : customer.active
                    ? "Active"
                    : "Pending verification"}
              </span>
            </header>
            <div className="customer-admin-status">
              <span>Mobile: {customer.mobileVerifiedAt ? "Verified" : "Not verified"}</span>
              <span>Email: {customer.emailVerifiedAt ? "Verified" : "Not verified"}</span>
              <span>Profile: {customer.profileCompletedAt ? "Complete" : "Incomplete"}</span>
            </div>
            {customer.suspensionReason && (
              <p className="suspension-reason">Reason: {customer.suspensionReason}</p>
            )}
            <div className="customer-admin-bookings">
              <strong>Bookings ({customer.bookings.length})</strong>
              {customer.bookings.map((booking) => (
                <span key={booking.id}>
                  {booking.bookingNumber} · {booking.status} · {booking.paymentStatus} ·{" "}
                  {money(booking.total)}
                </span>
              ))}
              {!customer.bookings.length && <span>No booking history.</span>}
            </div>
            <footer>
              {customer.suspendedAt ? (
                <button
                  className="secondary-button"
                  disabled={busy}
                  onClick={() => toggleSuspension(customer)}
                >
                  Reinstate account
                </button>
              ) : (
                <>
                  <input
                    aria-label={`Suspension reason for ${customer.fullName}`}
                    value={reasons[customer.id] || ""}
                    onChange={(event) =>
                      setReasons({ ...reasons, [customer.id]: event.target.value })
                    }
                    placeholder="Reason required to suspend"
                    maxLength={500}
                  />
                  <button
                    className="secondary-button"
                    disabled={busy}
                    onClick={() => toggleSuspension(customer)}
                  >
                    Suspend account
                  </button>
                </>
              )}
            </footer>
          </article>
        ))}
        {!customers.length && (
          <div className="empty-table">No customer accounts match this search.</div>
        )}
      </div>
    </div>
  );
}

function ComplaintsPanel() {
  const [complaints, setComplaints] = useState([]);
  const [drafts, setDrafts] = useState({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const response = await api.getComplaints();
      setComplaints(response.complaints);
      setDrafts((current) => {
        const next = { ...current };
        response.complaints.forEach((item) => {
          next[item.id] ||= { status: item.status, adminResponse: item.adminResponse || "" };
        });
        return next;
      });
      setError("");
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Customer complaints could not be loaded.");
    }
  }, []);

  useEffect(() => {
    let active = true;
    api
      .getComplaints()
      .then((response) => {
        if (!active) return;
        setComplaints(response.complaints);
        setDrafts((current) => {
          const next = { ...current };
          response.complaints.forEach((item) => {
            next[item.id] ||= { status: item.status, adminResponse: item.adminResponse || "" };
          });
          return next;
        });
      })
      .catch((requestError) => {
        if (active)
          setError(
            requestError.response?.data?.message || "Customer complaints could not be loaded.",
          );
      });
    return () => {
      active = false;
    };
  }, []);

  async function save(item) {
    setBusy(true);
    setError("");
    try {
      await api.updateComplaint(item.id, drafts[item.id]);
      await load();
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Complaint updates could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="customer-admin-panel">
      <div className="page-title">
        <div>
          <span className="eyebrow">CUSTOMER SUPPORT</span>
          <h1>Complaints</h1>
          <p>Review and respond to customer messages.</p>
        </div>
      </div>
      {error && <div className="error">{error}</div>}
      <div className="complaint-admin-list">
        {complaints.map((item) => {
          const draft = drafts[item.id] || {
            status: item.status,
            adminResponse: item.adminResponse || "",
          };
          return (
            <article className="complaint-admin-card" key={item.id}>
              <header>
                <div>
                  <strong>{item.subject}</strong>
                  <small>
                    {item.customer?.fullName || "Former customer"} ·{" "}
                    {item.customer?.phone || "No phone"} · {item.customer?.email || "No email"}
                  </small>
                </div>
                <span className="tag tag-neutral">{item.status.replace("_", " ")}</span>
              </header>
              <p>{item.message}</p>
              {item.bookingId && <small>Booking: {item.bookingId}</small>}
              <div className="complaint-admin-controls">
                <label>
                  Status
                  <select
                    value={draft.status}
                    onChange={(event) =>
                      setDrafts({ ...drafts, [item.id]: { ...draft, status: event.target.value } })
                    }
                  >
                    <option value="open">Open</option>
                    <option value="in_review">In review</option>
                    <option value="resolved">Resolved</option>
                  </select>
                </label>
                <label>
                  Response
                  <textarea
                    rows={3}
                    maxLength={3000}
                    value={draft.adminResponse}
                    onChange={(event) =>
                      setDrafts({
                        ...drafts,
                        [item.id]: { ...draft, adminResponse: event.target.value },
                      })
                    }
                  />
                </label>
                <button className="secondary-button" disabled={busy} onClick={() => save(item)}>
                  Save update
                </button>
              </div>
            </article>
          );
        })}
        {!complaints.length && <div className="empty-table">There are no customer complaints.</div>}
      </div>
    </div>
  );
}

export default function Dashboard() {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);
  const [section, setSection] = useState("bookings");
  const [bookings, setBookings] = useState([]);
  const [summary, setSummary] = useState({ total: 0 });
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState(null);
  const [error, setError] = useState("");
  async function refresh() {
    try {
      const data = await api.getBookings({ limit: 100, status: filter, search });
      setBookings(data.bookings);
      setSummary({ total: data.total });
      setError("");
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Couldn't load bookings.");
    }
  }

  useEffect(() => {
    api
      .getMe()
      .then(setUser)
      .catch(() => setUser(null))
      .finally(() => setChecking(false));
  }, []);
  useEffect(() => {
    if (!user || !["bookings", "payments"].includes(section)) return;
    let active = true;
    api
      .getBookings({ limit: 100, status: filter, search })
      .then((data) => {
        if (!active) return;
        setBookings(data.bookings);
        setSummary({ total: data.total });
        setError("");
      })
      .catch((requestError) => {
        if (!active) return;
        setError(requestError.response?.data?.message || "Couldn't load bookings.");
      });
    return () => {
      active = false;
    };
  }, [user, filter, search, section]);
  async function signOut() {
    await api.logout();
    setUser(null);
  }
  if (checking) return <div className="screen-loading">Loading dashboard…</div>;
  if (!user)
    return (
      <Login
        onLogin={() =>
          api
            .getMe()
            .then(setUser)
            .catch(() => setUser(null))
        }
      />
    );

  const pending = bookings.filter(
    (booking) => booking.paymentStatus !== "Paid" && booking.status !== "Cancelled",
  ).length;
  return (
    <div className="dashboard-shell">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <span className="logo-mark">p.</span>
          <span>
            party pop<small>OWNER STUDIO</small>
          </span>
        </div>
        <div className="sidebar-label">WORKSPACE</div>
        <nav>
          {tabs.map(([id, Icon, title]) => (
            <button
              key={id}
              className={section === id ? "side-link selected" : "side-link"}
              onClick={() => setSection(id)}
            >
              <Icon size={17} />
              {title}
              {id === "payments" && pending > 0 && <span className="nav-count">{pending}</span>}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <span className="account-dot">{user.email.slice(0, 1).toUpperCase()}</span>
          <div>
            <strong>{user.email}</strong>
            <small>Owner</small>
          </div>
          <button onClick={signOut} aria-label="Sign out">
            <LogOut size={16} />
          </button>
        </div>
      </aside>
      <main className="dashboard-main">
        <header className="topbar">
          <div>
            <span className="eyebrow">PARTY POP / OWNER STUDIO</span>
            <div className="topbar-title">Good things are happening.</div>
          </div>
          <span className="live-tag">
            <i /> Live dashboard
          </span>
          <button className="topbar-signout" onClick={signOut}>
            <LogOut size={15} /> Sign out
          </button>
        </header>
        {section === "settings" ? (
          <SettingsPanel />
        ) : section === "customers" ? (
          <CustomersPanel />
        ) : section === "complaints" ? (
          <ComplaintsPanel />
        ) : section === "packages" ? (
          <PackagesPanel />
        ) : section === "themes" ? (
          <ThemeManagement />
        ) : section === "inventory" ? (
          <PropInventoryPanel />
        ) : (
          <>
            <div className="page-title">
              <div>
                <span className="eyebrow">YOUR PARTY OPERATIONS</span>
                <h1>{section === "payments" ? "Payment verification" : "Bookings"}</h1>
                <p>
                  {section === "payments"
                    ? "Monitor Razorpay payments and any older transfers awaiting review."
                    : "A clear view of every celebration in the making."}
                </p>
              </div>
              <div className="booking-count">
                <strong>{summary.total}</strong>
                <span>total bookings</span>
              </div>
            </div>
            {error && <div className="error">{error}</div>}
            <div className="stats-row">
              <div className="stat-card">
                <span>PAYMENTS NOT CONFIRMED</span>
                <strong>
                  {
                    bookings.filter(
                      (booking) =>
                        booking.paymentStatus !== "Paid" && booking.status !== "Cancelled",
                    ).length
                  }
                </strong>
                <small>Razorpay checkouts and older transfers</small>
              </div>
              <div className="stat-card">
                <span>CONFIRMED</span>
                <strong>
                  {
                    bookings.filter(
                      (booking) =>
                        booking.paymentStatus === "Paid" &&
                        !["Completed", "Cancelled"].includes(booking.status),
                    ).length
                  }
                </strong>
                <small>active paid bookings</small>
              </div>
              <div className="stat-card">
                <span>UPCOMING DELIVERY</span>
                <strong>
                  {
                    bookings.filter(
                      (booking) =>
                        new Date(booking.rental.deliveryDate) >= new Date() &&
                        booking.status !== "Cancelled",
                    ).length
                  }
                </strong>
                <small>scheduled deliveries</small>
              </div>
            </div>
            <div className="table-controls">
              <div className="filter-tabs">
                <button
                  className={filter === "all" ? "active" : ""}
                  onClick={() => setFilter("all")}
                >
                  All bookings
                </button>
                <button
                  className={filter === "Payment Pending" ? "active" : ""}
                  onClick={() => setFilter("Payment Pending")}
                >
                  Payment pending
                </button>
                <button
                  className={filter === "Booking Confirmed" ? "active" : ""}
                  onClick={() => setFilter("Booking Confirmed")}
                >
                  Confirmed
                </button>
              </div>
              <label className="search-field">
                <Search size={16} />
                <input
                  placeholder="Search name or booking ID"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </label>
            </div>
            <BookingTable
              bookings={
                section === "payments"
                  ? bookings.filter(
                      (booking) =>
                        booking.paymentStatus !== "Paid" && booking.status !== "Cancelled",
                    )
                  : bookings
              }
              onSelect={setSelected}
            />
          </>
        )}
        {selected && (
          <BookingDetails id={selected} onClose={() => setSelected(null)} refresh={refresh} />
        )}
      </main>
    </div>
  );
}
