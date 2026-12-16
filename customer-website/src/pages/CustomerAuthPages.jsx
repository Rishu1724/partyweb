import { useEffect, useRef, useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { CheckCircle2, ShieldCheck } from "lucide-react";
import { useCustomerAuth } from "../context/customerAuthContext.js";
import {
  requestPasswordReset,
  resendCustomerEmailVerification,
  resendMobileOtp,
  resetCustomerPassword,
  updateCustomerProfile,
  verifyCustomerEmail,
  verifyMobileOtp,
} from "../services/api.js";

function AuthShell({ eyebrow = "PARTY POP ACCOUNT", title, description, children }) {
  return (
    <main className="customer-auth-page">
      <section className="customer-auth-card">
        <div className="auth-icon">
          <ShieldCheck size={22} />
        </div>
        <p className="auth-eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        {description && <p className="auth-description">{description}</p>}
        {children}
      </section>
    </main>
  );
}

function ErrorMessage({ children }) {
  return children ? (
    <div className="auth-message auth-error" role="alert">
      {children}
    </div>
  ) : null;
}

function safeNextPath(value, fallback = "/account") {
  return value?.startsWith("/") && !value.startsWith("//") && !value.includes("\\")
    ? value
    : fallback;
}

export function RegisterPage() {
  const [values, setValues] = useState({
    fullName: "",
    phone: "",
    email: "",
    password: "",
    confirmPassword: "",
    termsAccepted: false,
    privacyAccepted: false,
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const { customer, register } = useCustomerAuth();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const next = safeNextPath(params.get("next"));

  if (customer) return <Navigate to={next} replace />;
  function change(event) {
    const { name, value, checked, type } = event.target;
    setValues((current) => ({ ...current, [name]: type === "checkbox" ? checked : value }));
  }
  async function submit(event) {
    event.preventDefault();
    setError("");
    if (values.password !== values.confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      await register(values);
      navigate(next, { replace: true });
    } catch (requestError) {
      setError(
        requestError.response?.data?.message || "Registration could not be completed. Try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell
      title="Create your account"
      description="Create an account to manage your details and book your celebration. Email and mobile verification are paused for now."
    >
      <form className="customer-auth-form" onSubmit={submit}>
        <label>
          Full name
          <input
            name="fullName"
            autoComplete="name"
            required
            minLength={2}
            maxLength={100}
            value={values.fullName}
            onChange={change}
          />
        </label>
        <label>
          Mobile number
          <input
            name="phone"
            type="tel"
            autoComplete="tel"
            inputMode="tel"
            required
            placeholder="+91 98765 43210"
            value={values.phone}
            onChange={change}
          />
        </label>
        <label>
          Email address
          <input
            name="email"
            type="email"
            autoComplete="email"
            required
            value={values.email}
            onChange={change}
          />
        </label>
        <label>
          Password <span className="auth-hint">At least 12 characters</span>
          <input
            name="password"
            type="password"
            autoComplete="new-password"
            required
            minLength={12}
            maxLength={72}
            value={values.password}
            onChange={change}
          />
        </label>
        <label>
          Confirm password
          <input
            name="confirmPassword"
            type="password"
            autoComplete="new-password"
            required
            minLength={12}
            maxLength={72}
            value={values.confirmPassword}
            onChange={change}
          />
        </label>
        <label className="auth-check">
          <input
            type="checkbox"
            name="termsAccepted"
            checked={values.termsAccepted}
            onChange={change}
            required
          />
          <span>
            I accept the <Link to="/terms">Terms and Conditions</Link>.
          </span>
        </label>
        <label className="auth-check">
          <input
            type="checkbox"
            name="privacyAccepted"
            checked={values.privacyAccepted}
            onChange={change}
            required
          />
          <span>
            I have read and accept the <Link to="/privacy">Privacy Policy</Link>.
          </span>
        </label>
        <ErrorMessage>{error}</ErrorMessage>
        <button className="button button-dark button-wide" disabled={busy}>
          {busy ? "Creating account…" : "Create account"}
        </button>
      </form>
      <p className="auth-footer">
        Already registered? <Link to={`/login?next=${encodeURIComponent(next)}`}>Sign in</Link>
      </p>
    </AuthShell>
  );
}

export function LoginPage() {
  const [values, setValues] = useState({ identifier: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const { customer, login } = useCustomerAuth();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const next = safeNextPath(params.get("next"));

  if (customer) return <Navigate to={next} replace />;
  async function submit(event) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      await login(values);
      navigate(next, { replace: true });
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Sign in could not be completed.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <AuthShell
      title="Welcome back"
      description="Sign in to manage your details and bookings. Email and mobile verification are paused for now."
    >
      <form className="customer-auth-form" onSubmit={submit}>
        <label>
          Email or mobile number
          <input
            autoComplete="username"
            required
            value={values.identifier}
            onChange={(event) => setValues({ ...values, identifier: event.target.value })}
          />
        </label>
        <label>
          Password
          <input
            type="password"
            autoComplete="current-password"
            required
            value={values.password}
            onChange={(event) => setValues({ ...values, password: event.target.value })}
          />
        </label>
        <ErrorMessage>{error}</ErrorMessage>
        <button className="button button-dark button-wide" disabled={busy}>
          {busy ? "Signing in…" : "Sign in"}
        </button>
      </form>
      <p className="auth-footer">
        <Link to="/forgot-password">Forgot your password?</Link>
      </p>
      <p className="auth-footer">
        New here? <Link to={`/register?next=${encodeURIComponent(next)}`}>Create an account</Link>
      </p>
    </AuthShell>
  );
}

export function VerifyMobilePage() {
  const [otp, setOtp] = useState("");
  const [remaining, setRemaining] = useState(45);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const { refreshCustomer } = useCustomerAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!remaining) return undefined;
    const timer = window.setTimeout(() => setRemaining((value) => value - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [remaining]);

  async function verify(event) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      await verifyMobileOtp(otp);
      await refreshCustomer();
      navigate("/complete-profile", { replace: true });
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Verification could not be completed.");
    } finally {
      setBusy(false);
    }
  }
  async function resend() {
    setError("");
    setNotice("");
    try {
      const response = await resendMobileOtp();
      setNotice(response.message);
      setRemaining(45);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "A new code could not be sent.");
    }
  }
  return (
    <AuthShell
      title="Verify your mobile"
      description="Enter the six-digit code sent to your Indian mobile number."
    >
      <form className="customer-auth-form" onSubmit={verify}>
        <label>
          Verification code
          <input
            autoComplete="one-time-code"
            inputMode="numeric"
            pattern="[0-9]{6}"
            maxLength={6}
            required
            value={otp}
            onChange={(event) => setOtp(event.target.value.replace(/\D/g, "").slice(0, 6))}
          />
        </label>
        <ErrorMessage>{error}</ErrorMessage>
        {notice && (
          <div className="auth-message auth-success" role="status">
            {notice}
          </div>
        )}
        <button className="button button-dark button-wide" disabled={busy}>
          {busy ? "Verifying…" : "Verify mobile"}
        </button>
      </form>
      <p className="auth-footer">
        {remaining ? (
          `Request another code in ${remaining}s`
        ) : (
          <button className="auth-text-button" onClick={resend}>
            Resend code
          </button>
        )}
      </p>
      <p className="auth-footer">
        <Link to="/register">Restart registration</Link>
      </p>
    </AuthShell>
  );
}

export function VerifyEmailPage() {
  const [params] = useSearchParams();
  const pendingRegistration = params.get("pending") === "1";
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const ran = useRef(false);
  const { customer, refreshCustomer } = useCustomerAuth();

  useEffect(() => {
    const token = params.get("token");
    if (!token || ran.current) return;
    ran.current = true;
    verifyCustomerEmail(token)
      .then(async (response) => {
        setNotice(response.message);
        await refreshCustomer().catch(() => null);
      })
      .catch((requestError) =>
        setError(
          requestError.response?.data?.message || "This verification link is invalid or expired.",
        ),
      );
  }, [params, refreshCustomer]);

  async function resend() {
    setError("");
    setNotice("");
    setBusy(true);
    try {
      const response = await resendCustomerEmailVerification({ pendingRegistration });
      setNotice(response.message);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "A verification email could not be sent.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <AuthShell
      title="Verify your email"
      description={
        pendingRegistration
          ? "We sent an activation link to your email. Open it to finish creating your account."
          : "Verify your email to secure your account and continue to checkout."
      }
    >
      {notice && (
        <div className="auth-message auth-success">
          <CheckCircle2 size={17} />
          {notice}
        </div>
      )}
      <ErrorMessage>{error}</ErrorMessage>
      {(customer && !customer.emailVerified) || pendingRegistration ? (
        <button className="button button-dark button-wide" onClick={resend} disabled={busy}>
          {busy ? "Sending…" : "Resend verification email"}
        </button>
      ) : (
        <Link className="button button-dark button-wide" to={customer ? "/account" : "/login"}>
          {customer ? "Continue to account" : "Sign in"}
        </Link>
      )}
      {!notice && !error && !params.get("token") && (
        <p className="auth-footer">Open the link in your inbox to verify your email.</p>
      )}
    </AuthShell>
  );
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const response = await requestPasswordReset(email);
      setNotice(response.message);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Password reset could not be requested.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <AuthShell
      title="Reset your password"
      description="If an account matches your email, we’ll send a secure reset link."
    >
      <form className="customer-auth-form" onSubmit={submit}>
        <label>
          Email address
          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </label>
        <ErrorMessage>{error}</ErrorMessage>
        {notice && (
          <div className="auth-message auth-success" role="status">
            {notice}
          </div>
        )}
        <button className="button button-dark button-wide" disabled={busy}>
          {busy ? "Sending…" : "Send reset link"}
        </button>
      </form>
      <p className="auth-footer">
        <Link to="/login">Back to sign in</Link>
      </p>
    </AuthShell>
  );
}

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event) {
    event.preventDefault();
    setError("");
    if (!params.get("token")) return setError("This reset link is invalid or expired.");
    setBusy(true);
    try {
      await resetCustomerPassword({ token: params.get("token"), password, confirmPassword });
      navigate("/login", {
        replace: true,
        state: { message: "Password reset. Sign in with your new password." },
      });
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Password could not be reset.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <AuthShell title="Choose a new password" description="Use at least 12 characters.">
      <form className="customer-auth-form" onSubmit={submit}>
        <label>
          New password
          <input
            type="password"
            autoComplete="new-password"
            required
            minLength={12}
            maxLength={72}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </label>
        <label>
          Confirm password
          <input
            type="password"
            autoComplete="new-password"
            required
            minLength={12}
            maxLength={72}
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
          />
        </label>
        <ErrorMessage>{error}</ErrorMessage>
        <button className="button button-dark button-wide" disabled={busy}>
          {busy ? "Updating…" : "Reset password"}
        </button>
      </form>
    </AuthShell>
  );
}

export function CompleteProfilePage() {
  const { customer, loading } = useCustomerAuth();
  const [params] = useSearchParams();
  const next = safeNextPath(params.get("next"), "/account#addresses");
  if (loading) return <main className="loading-state">Loading your account…</main>;
  if (!customer) {
    const profilePath = `/complete-profile?next=${encodeURIComponent(next)}`;
    return <Navigate to={`/login?next=${encodeURIComponent(profilePath)}`} replace />;
  }
  return <CompleteProfileForm key={customer.id} customer={customer} returnTo={next} />;
}

function CompleteProfileForm({ customer, returnTo }) {
  const { setCustomer } = useCustomerAuth();
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [values, setValues] = useState(() => ({
    fullName: customer.fullName || "",
    whatsAppNumber: customer.whatsAppNumber || "",
    alternateContact: customer.alternateContact || "",
    preferredCommunication: customer.preferredCommunication || "whatsapp",
    city: customer.city || "Bengaluru",
    state: customer.state || "Karnataka",
    whatsappOptIn: false,
  }));
  async function submit(event) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const response = await updateCustomerProfile(values);
      setCustomer(response.customer);
      navigate(returnTo, { replace: true });
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Profile could not be saved.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <AuthShell
      title="Complete your profile"
      description="We need these details to manage your rentals and contact you about delivery."
    >
      <form className="customer-auth-form" onSubmit={submit}>
        <label>
          Full name
          <input
            required
            autoComplete="name"
            value={values.fullName}
            onChange={(e) => setValues({ ...values, fullName: e.target.value })}
          />
        </label>
        <label>
          WhatsApp number
          <input
            required
            type="tel"
            placeholder="+91 98765 43210"
            value={values.whatsAppNumber}
            onChange={(e) => setValues({ ...values, whatsAppNumber: e.target.value })}
          />
        </label>
        <label>
          Alternate contact <span className="auth-hint">Optional</span>
          <input
            type="tel"
            value={values.alternateContact}
            onChange={(e) => setValues({ ...values, alternateContact: e.target.value })}
          />
        </label>
        <label>
          Preferred communication
          <select
            value={values.preferredCommunication}
            onChange={(e) => setValues({ ...values, preferredCommunication: e.target.value })}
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
            value={values.city}
            onChange={(e) => setValues({ ...values, city: e.target.value })}
          />
        </label>
        <label>
          State
          <input
            required
            value={values.state}
            onChange={(e) => setValues({ ...values, state: e.target.value })}
          />
        </label>
        <label className="auth-check">
          <input
            type="checkbox"
            checked={values.whatsappOptIn}
            onChange={(e) => setValues({ ...values, whatsappOptIn: e.target.checked })}
          />
          <span>
            I explicitly consent to receive booking and delivery notifications on WhatsApp. I can
            withdraw this consent later.
          </span>
        </label>
        <ErrorMessage>{error}</ErrorMessage>
        <button className="button button-dark button-wide" disabled={busy}>
          {busy ? "Saving…" : "Save and continue"}
        </button>
      </form>
    </AuthShell>
  );
}
