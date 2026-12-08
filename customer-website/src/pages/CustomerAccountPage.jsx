import { useCallback, useEffect, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { CheckCircle2, LogOut, MapPin, ShieldCheck, Trash2 } from "lucide-react";
import { useCustomerAuth } from "../context/customerAuthContext.js";
import {
  addCustomerAddress,
  changeCustomerPassword,
  deleteCustomerAddress,
  getCustomerAddresses,
  getCustomerBookings,
  getCustomerComplaints,
  getCustomerProfile,
  resendCustomerEmailVerification,
  submitCustomerComplaint,
  updateCustomerAddress,
  updateCustomerProfile,
} from "../services/api.js";
import LocationPicker from "../components/LocationPicker.jsx";
import { getPublicSettings } from "../services/api.js";

const emptyAddress = {
  line1: "",
  building: "",
  street: "",
  area: "",
  city: "Bengaluru",
  postalCode: "",
  landmark: "",
  instructions: "",
};

function AccountSection({ id, title, children }) {
  return (
    <section className="account-section" id={id}>
      <h2>{title}</h2>
      {children}
    </section>
  );
}

export default function CustomerAccountPage() {
  const { customer, loading, logout, setCustomer } = useCustomerAuth();
  const navigate = useNavigate();
  const [profile, setProfile] = useState(null);
  const [addresses, setAddresses] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [complaints, setComplaints] = useState([]);
  const [settings, setSettings] = useState({});
  const [address, setAddress] = useState(emptyAddress);
  const [location, setLocation] = useState(null);
  const [addressLabel, setAddressLabel] = useState("Home");
  const [addressIsDefault, setAddressIsDefault] = useState(false);
  const [editingAddressId, setEditingAddressId] = useState("");
  const [complaint, setComplaint] = useState({ subject: "", message: "", bookingId: "" });
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [accountLoading, setAccountLoading] = useState(true);

  const load = useCallback(async () => {
    const [profileResponse, addressResponse, bookingResponse, complaintResponse, publicSettings] =
      await Promise.all([
        getCustomerProfile(),
        getCustomerAddresses(),
        getCustomerBookings(),
        getCustomerComplaints(),
        getPublicSettings(),
      ]);
    setProfile(profileResponse);
    setAddresses(addressResponse.addresses);
    setBookings(bookingResponse.bookings);
    setComplaints(complaintResponse.complaints);
    setSettings(publicSettings);
  }, []);

  useEffect(() => {
    if (!customer) return;
    Promise.resolve()
      .then(load)
      .catch((requestError) => {
        setError(requestError.response?.data?.message || "Your account could not be loaded.");
      })
      .finally(() => setAccountLoading(false));
  }, [customer, load]);

  if (loading) return <main className="loading-state">Loading your account…</main>;
  if (!customer) return <Navigate to="/login?next=%2Faccount" replace />;

  async function saveProfile(event) {
    event.preventDefault();
    setError("");
    setNotice("");
    setBusy(true);
    try {
      const response = await updateCustomerProfile({
        ...profile.customer,
        whatsappOptIn: profile.whatsappOptIn,
        emailOptIn: profile.emailOptIn,
        smsOptIn: profile.smsOptIn,
      });
      setProfile({
        ...profile,
        customer: response.customer,
        whatsappOptIn: response.notificationPreferences.whatsapp,
        emailOptIn: response.notificationPreferences.email,
        smsOptIn: response.notificationPreferences.sms,
      });
      setCustomer(response.customer);
      setNotice("Profile saved.");
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Profile could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  function editAddress(item) {
    setEditingAddressId(item.id);
    setAddressLabel(item.label);
    setAddressIsDefault(item.isDefault);
    setAddress({
      line1: item.houseNumber,
      building: "",
      street: item.street,
      area: item.area,
      city: item.city,
      postalCode: item.postalCode,
      landmark: item.landmark || "",
      instructions: item.deliveryInstructions || "",
    });
    setLocation({ latitude: item.latitude, longitude: item.longitude });
    document.getElementById("address-form")?.scrollIntoView({ behavior: "smooth" });
  }

  function resetAddress() {
    setEditingAddressId("");
    setAddressLabel("Home");
    setAddressIsDefault(false);
    setAddress(emptyAddress);
    setLocation(null);
  }

  async function saveAddress(event) {
    event.preventDefault();
    setError("");
    setNotice("");
    if (!location) {
      setError("Select your delivery pin on the map or use your current location.");
      return;
    }
    setBusy(true);
    try {
      const payload = {
        label: addressLabel,
        houseNumber: [address.line1, address.building].filter(Boolean).join(", "),
        street: address.street,
        area: address.area,
        landmark: address.landmark,
        city: address.city,
        state: profile.customer.state || "Karnataka",
        postalCode: address.postalCode,
        latitude: location.latitude,
        longitude: location.longitude,
        deliveryInstructions: address.instructions,
        isDefault: addressIsDefault || addresses.length === 0,
      };
      if (editingAddressId) await updateCustomerAddress(editingAddressId, payload);
      else await addCustomerAddress(payload);
      resetAddress();
      await load();
      setNotice("Delivery address saved.");
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Address could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  async function removeAddress(id) {
    setError("");
    try {
      await deleteCustomerAddress(id);
      await load();
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Address could not be removed.");
    }
  }

  async function saveComplaint(event) {
    event.preventDefault();
    setError("");
    setNotice("");
    setBusy(true);
    try {
      await submitCustomerComplaint(complaint);
      setComplaint({ subject: "", message: "", bookingId: "" });
      await load();
      setNotice("Your message has been sent to our team.");
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Your message could not be sent.");
    } finally {
      setBusy(false);
    }
  }

  async function resendEmail() {
    setError("");
    setNotice("");
    setBusy(true);
    try {
      const response = await resendCustomerEmailVerification();
      setNotice(response.message);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Verification email could not be sent.");
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    await logout();
    navigate("/");
  }

  const profileValues = profile?.customer || customer;
  return (
    <main className="customer-account-page">
      <header className="account-heading">
        <div>
          <p className="auth-eyebrow">YOUR PARTY POP ACCOUNT</p>
          <h1>Hello, {profileValues.fullName || "there"}</h1>
          <p>Manage your profile, delivery addresses and rental history.</p>
        </div>
        <button className="button button-outline" onClick={signOut}>
          <LogOut size={16} /> Sign out
        </button>
      </header>

      <nav className="account-nav" aria-label="Account sections">
        <a href="#profile">Profile</a>
        <a href="#addresses">Addresses</a>
        <a href="#bookings">Bookings</a>
        <a href="#support">Support</a>
        <a href="#security">Security</a>
      </nav>
      {error && (
        <div className="auth-message auth-error" role="alert">
          {error}
        </div>
      )}
      {notice && (
        <div className="auth-message auth-success" role="status">
          {notice}
        </div>
      )}
      {accountLoading && (
        <div className="auth-message" role="status">
          Refreshing account details…
        </div>
      )}

      <AccountSection id="profile" title="Profile and verification">
        <div className="verification-status">
          <span className={profileValues.mobileVerified ? "verified" : "unverified"}>
            <CheckCircle2 size={16} /> Mobile{" "}
            {profileValues.mobileVerified ? "verified" : "not verified"}
          </span>
          <span className={profileValues.emailVerified ? "verified" : "unverified"}>
            <CheckCircle2 size={16} /> Email{" "}
            {profileValues.emailVerified ? "verified" : "not verified"}
          </span>
          {!profileValues.emailVerified && (
            <button
              type="button"
              className="auth-text-button"
              onClick={resendEmail}
              disabled={busy}
            >
              Resend email verification
            </button>
          )}
        </div>
        <form className="account-form-grid" onSubmit={saveProfile}>
          <label>
            Full name
            <input
              required
              value={profileValues.fullName || ""}
              onChange={(e) =>
                setProfile({ ...profile, customer: { ...profileValues, fullName: e.target.value } })
              }
            />
          </label>
          <label>
            Mobile
            <input value={profileValues.phone || ""} readOnly />
          </label>
          <label>
            Email
            <input value={profileValues.email || ""} readOnly />
          </label>
          <label>
            WhatsApp number
            <input
              required
              value={profileValues.whatsAppNumber || ""}
              onChange={(e) =>
                setProfile({
                  ...profile,
                  customer: { ...profileValues, whatsAppNumber: e.target.value },
                })
              }
            />
          </label>
          <label>
            Alternate contact
            <input
              value={profileValues.alternateContact || ""}
              onChange={(e) =>
                setProfile({
                  ...profile,
                  customer: { ...profileValues, alternateContact: e.target.value },
                })
              }
            />
          </label>
          <label>
            Preferred communication
            <select
              value={profileValues.preferredCommunication || "whatsapp"}
              onChange={(e) =>
                setProfile({
                  ...profile,
                  customer: { ...profileValues, preferredCommunication: e.target.value },
                })
              }
            >
              <option value="whatsapp">WhatsApp</option>
              <option value="sms">SMS</option>
              <option value="email">Email</option>
              <option value="phone">Phone call</option>
            </select>
          </label>
          <label>
            City
            <input
              required
              value={profileValues.city || ""}
              onChange={(e) =>
                setProfile({ ...profile, customer: { ...profileValues, city: e.target.value } })
              }
            />
          </label>
          <label>
            State
            <input
              required
              value={profileValues.state || ""}
              onChange={(e) =>
                setProfile({ ...profile, customer: { ...profileValues, state: e.target.value } })
              }
            />
          </label>
          <div className="notification-preferences full-field">
            <strong>Notification preferences</strong>
            <label className="auth-check">
              <input
                type="checkbox"
                checked={Boolean(profile?.whatsappOptIn)}
                onChange={(e) => setProfile({ ...profile, whatsappOptIn: e.target.checked })}
              />
              <span>WhatsApp updates (explicit consent required)</span>
            </label>
            <label className="auth-check">
              <input
                type="checkbox"
                checked={Boolean(profile?.smsOptIn)}
                onChange={(e) => setProfile({ ...profile, smsOptIn: e.target.checked })}
              />
              <span>SMS notifications</span>
            </label>
            <label className="auth-check">
              <input
                type="checkbox"
                checked={Boolean(profile?.emailOptIn)}
                onChange={(e) => setProfile({ ...profile, emailOptIn: e.target.checked })}
              />
              <span>Email notifications</span>
            </label>
          </div>
          <button className="button button-dark" disabled={busy || accountLoading || !profile}>
            {busy ? "Saving…" : "Save profile"}
          </button>
        </form>
      </AccountSection>

      <AccountSection id="addresses" title="Saved delivery addresses">
        <div className="address-list">
          {addresses.map((item) => (
            <article className="saved-address" key={item.id}>
              <div>
                <strong>
                  <MapPin size={16} /> {item.label}
                  {item.isDefault ? " · Default" : ""}
                </strong>
                <p>
                  {item.houseNumber}, {item.street}, {item.area}, {item.city}, {item.state}{" "}
                  {item.postalCode}
                </p>
                <small>
                  {item.latitude.toFixed(5)}, {item.longitude.toFixed(5)}
                </small>
              </div>
              <div className="address-actions">
                <button
                  type="button"
                  className="auth-text-button"
                  onClick={() => editAddress(item)}
                >
                  Edit
                </button>
                <button
                  type="button"
                  className="icon-button"
                  aria-label={`Delete ${item.label} address`}
                  onClick={() => removeAddress(item.id)}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </article>
          ))}
          {!addresses.length && (
            <p className="empty-account-message">
              Add a delivery address to get ready for your first booking.
            </p>
          )}
        </div>
        <form className="address-editor" id="address-form" onSubmit={saveAddress}>
          <h3>{editingAddressId ? "Update address" : "Add a delivery address"}</h3>
          <div className="account-form-grid">
            <label>
              Label
              <input
                required
                value={addressLabel}
                onChange={(e) => setAddressLabel(e.target.value)}
                placeholder="Home, Work…"
              />
            </label>
            <label>
              House / flat number
              <input
                required
                value={address.line1}
                onChange={(e) => setAddress({ ...address, line1: e.target.value })}
              />
            </label>
            <label>
              Building / apartment
              <input
                value={address.building}
                onChange={(e) => setAddress({ ...address, building: e.target.value })}
              />
            </label>
            <label>
              State
              <input required value={profileValues.state || "Karnataka"} readOnly />
            </label>
            <label className="auth-check">
              <input
                type="checkbox"
                checked={addressIsDefault}
                onChange={(event) => setAddressIsDefault(event.target.checked)}
              />
              <span>Make this my default address</span>
            </label>
          </div>
          <LocationPicker
            address={address}
            onAddressChange={(event) =>
              setAddress((current) => ({ ...current, [event.target.name]: event.target.value }))
            }
            location={location}
            onLocationChange={setLocation}
            serviceAreaLabel={settings.serviceAreaLabel}
            serviceablePostalCodes={settings.serviceablePostalCodes || ["560078"]}
          />
          <div className="address-editor-actions">
            <button type="submit" className="button button-dark" disabled={busy}>
              {busy ? "Saving…" : editingAddressId ? "Update address" : "Save address"}
            </button>
            {editingAddressId && (
              <button type="button" className="button button-outline" onClick={resetAddress}>
                Cancel edit
              </button>
            )}
          </div>
        </form>
      </AccountSection>

      <AccountSection id="bookings" title="My bookings and rental history">
        {bookings.length ? (
          <div className="account-bookings">
            {bookings.map((item) => (
              <article className="account-booking" key={item.id}>
                <div>
                  <strong>{item.theme}</strong>
                  <span>
                    {item.bookingNumber} · {item.status}
                  </span>
                </div>
                <div>
                  <span>Payment: {item.paymentStatus}</span>
                  <strong>₹{(item.charges?.total || 0).toLocaleString("en-IN")}</strong>
                </div>
                <div>
                  <span>Deposit: {item.deposit?.status || "Not collected"}</span>
                  <span>Refund: ₹{(item.deposit?.refundAmount || 0).toLocaleString("en-IN")}</span>
                </div>
                <Link to={`/booking/${item.id}`}>View booking</Link>
              </article>
            ))}
          </div>
        ) : (
          <p className="empty-account-message">Your booking history will appear here.</p>
        )}
      </AccountSection>

      <AccountSection id="support" title="Customer support and complaints">
        <form className="customer-auth-form complaint-form" onSubmit={saveComplaint}>
          <label>
            Related booking <span className="auth-hint">Optional</span>
            <select
              value={complaint.bookingId}
              onChange={(e) => setComplaint({ ...complaint, bookingId: e.target.value })}
            >
              <option value="">Select a booking (optional)</option>
              {bookings.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.bookingNumber}
                </option>
              ))}
            </select>
          </label>
          <label>
            Subject
            <input
              required
              minLength={3}
              maxLength={120}
              value={complaint.subject}
              onChange={(e) => setComplaint({ ...complaint, subject: e.target.value })}
            />
          </label>
          <label>
            How can we help?
            <textarea
              required
              minLength={10}
              maxLength={3000}
              rows={4}
              value={complaint.message}
              onChange={(e) => setComplaint({ ...complaint, message: e.target.value })}
            />
          </label>
          <button className="button button-dark" disabled={busy}>
            {busy ? "Sending…" : "Send message"}
          </button>
        </form>
        {complaints.map((item) => (
          <article className="complaint-card" key={item.id}>
            <strong>
              {item.subject} · {item.status.replace("_", " ")}
            </strong>
            <p>{item.message}</p>
            {item.adminResponse && <small>Response: {item.adminResponse}</small>}
          </article>
        ))}
      </AccountSection>

      <AccountSection id="security" title="Security">
        <p>
          Use a unique password and keep your sign-in details private. Changing it signs out other
          devices.
        </p>
        <ChangePasswordForm onError={setError} onSuccess={setNotice} />
      </AccountSection>
    </main>
  );
}

function ChangePasswordForm({ onError, onSuccess }) {
  const [values, setValues] = useState({ currentPassword: "", newPassword: "" });
  const [busy, setBusy] = useState(false);
  const { logout } = useCustomerAuth();
  async function submit(event) {
    event.preventDefault();
    onError("");
    onSuccess("");
    setBusy(true);
    try {
      const response = await changeCustomerPassword(values);
      onSuccess(response.message);
      await logout();
    } catch (requestError) {
      onError(requestError.response?.data?.message || "Password could not be changed.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="account-form-grid" onSubmit={submit}>
      <label>
        Current password
        <input
          type="password"
          autoComplete="current-password"
          minLength={12}
          required
          value={values.currentPassword}
          onChange={(e) => setValues({ ...values, currentPassword: e.target.value })}
        />
      </label>
      <label>
        New password
        <input
          type="password"
          autoComplete="new-password"
          minLength={12}
          maxLength={72}
          required
          value={values.newPassword}
          onChange={(e) => setValues({ ...values, newPassword: e.target.value })}
        />
      </label>
      <button className="button button-outline" disabled={busy}>
        {busy ? "Updating…" : "Change password"}
      </button>
    </form>
  );
}
