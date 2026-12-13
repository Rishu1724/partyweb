import { useEffect, useState } from "react";
import { Link, Navigate, Route, Routes, useLocation, useParams } from "react-router-dom";
import { ArrowDown, ArrowRight, Check, ChevronDown, Menu, X } from "lucide-react";
import { getPublicSettings, getTheme, getThemeAvailability, getThemes } from "./services/api.js";
import ThemeCard from "./components/ThemeCard.jsx";
import WhatsAppButton from "./components/WhatsAppButton.jsx";
import SeasonalEffects from "./components/SeasonalEffects.jsx";
import CheckoutPage from "./pages/CheckoutPage.jsx";
import BookingPage from "./pages/BookingPage.jsx";
import {
  CompleteProfilePage,
  ForgotPasswordPage,
  LoginPage,
  RegisterPage,
  ResetPasswordPage,
  VerifyEmailPage,
  VerifyMobilePage,
} from "./pages/CustomerAuthPages.jsx";
import CustomerAccountPage from "./pages/CustomerAccountPage.jsx";
import PolicyPage from "./pages/PolicyPage.jsx";
import { CustomerAuthProvider } from "./context/CustomerAuthContext.jsx";
import { useCustomerAuth } from "./context/customerAuthContext.js";

const heroImage =
  "https://images.unsplash.com/photo-1530103862676-de8c9de42e18?auto=format&fit=crop&w=2000&q=85";

function useSettings() {
  const [settings, setSettings] = useState({});
  useEffect(() => {
    getPublicSettings()
      .then(setSettings)
      .catch(() => setSettings({}));
  }, []);
  return settings;
}

function Header() {
  const [open, setOpen] = useState(false);
  const { customer } = useCustomerAuth();
  return (
    <header className="site-header">
      <Link to="/" className="brand">
        <span className="brand-mark">p.</span>
        <span>
          party pop<small>CELEBRATIONS, MADE EASY</small>
        </span>
      </Link>
      <button
        className="mobile-menu"
        onClick={() => setOpen(!open)}
        aria-label={open ? "Close menu" : "Open menu"}
        aria-expanded={open}
        aria-controls="primary-navigation"
      >
        {open ? <X /> : <Menu />}
      </button>
      <nav id="primary-navigation" className={open ? "main-nav nav-open" : "main-nav"}>
        <Link to="/themes" onClick={() => setOpen(false)}>
          Explore themes
        </Link>
        <a href="/#how-it-works" onClick={() => setOpen(false)}>
          How it works
        </a>
        <a href="/#faq" onClick={() => setOpen(false)}>
          FAQs
        </a>
        <Link to={customer ? "/account" : "/login"} onClick={() => setOpen(false)}>
          {customer ? "My account" : "Sign in"}
        </Link>
        <Link to="/themes" className="button button-dark nav-cta" onClick={() => setOpen(false)}>
          Find your party <ArrowRight size={16} />
        </Link>
      </nav>
    </header>
  );
}

function CustomerRoute({ children, requireProfile = false, requireEmail = false }) {
  const { customer, loading, authError, refreshCustomer } = useCustomerAuth();
  const location = useLocation();
  if (loading) return <main className="loading-state">Checking your account…</main>;
  if (authError)
    return (
      <main className="customer-auth-page">
        <div className="customer-auth-card">
          <div className="auth-message auth-error" role="alert">
            {authError}
          </div>
          <button
            className="button button-dark button-wide"
            onClick={() => refreshCustomer().catch(() => {})}
          >
            Retry account check
          </button>
        </div>
      </main>
    );
  if (!customer) {
    const next = encodeURIComponent(`${location.pathname}${location.search}`);
    return <Navigate to={`/login?next=${next}`} replace />;
  }
  if (requireProfile && !customer.profileCompleted)
    return <Navigate to="/complete-profile" replace />;
  if (requireEmail && !customer.emailVerified) return <Navigate to="/verify-email" replace />;
  return children;
}

function HomePage() {
  const [themes, setThemes] = useState([]);
  const [error, setError] = useState("");
  useEffect(() => {
    getThemes({ featured: true })
      .then(setThemes)
      .catch(() => setError("We couldn't load themes right now. Please try again shortly."));
  }, []);
  return (
    <>
      <section className="hero">
        <div className="hero-copy">
          <div className="eyebrow">
            <span className="eyebrow-dot" /> Bengaluru's party rental studio
          </div>
          <h1>
            Make every
            <br />
            <em>celebration</em>
            <br />
            unforgettable.
          </h1>
          <p>
            Big-night energy, without the big-night waste. Find your theme, rent the details, and
            make memories that stay.
          </p>
          <div className="hero-actions">
            <Link to="/themes" className="button button-dark">
              Browse themes <ArrowRight size={17} />
            </Link>
            <a className="text-link" href="#how-it-works">
              How renting works <ArrowDown size={16} />
            </a>
          </div>
          <div className="hero-footnote">
            <span className="tiny-stars">✳</span> Thoughtfully curated. Delivered with care.
          </div>
        </div>
        <div className="hero-visual">
          <img src={heroImage} alt="Warmly decorated celebration table with flowers and candles" />
          <div className="hero-note">
            <span className="note-icon">✳</span>
            <span>
              Good times,
              <br />
              <b>good to go.</b>
            </span>
          </div>
          <div className="hero-index">
            01 <span /> 03
          </div>
        </div>
        <span className="hero-side-label">CELEBRATE MORE / OWN LESS</span>
      </section>
      <section className="trust-strip">
        <span>THE GOOD STUFF, READY TO RENT</span>
        <div>
          <i>01</i> One-of-a-kind themes
        </div>
        <div>
          <i>02</i> No-stress setup options
        </div>
        <div>
          <i>03</i> A lighter footprint
        </div>
      </section>
      <section className="section themes-section" id="themes">
        <div className="section-heading">
          <div>
            <div className="eyebrow">A LITTLE SOMETHING FOR EVERYONE</div>
            <h2>Set the scene.</h2>
            <p>From a little sparkle to a full-on spectacle, find a look worth celebrating.</p>
          </div>
          <Link to="/themes" className="button button-outline">
            All themes <ArrowRight size={16} />
          </Link>
        </div>
        {error ? (
          <div className="notice">{error}</div>
        ) : (
          <div className="theme-grid">
            {themes.slice(0, 3).map((theme) => (
              <ThemeCard key={theme._id} theme={theme} />
            ))}
          </div>
        )}
      </section>
      <section className="how-section" id="how-it-works">
        <div className="how-intro">
          <div className="eyebrow">THE FUN PART, WITHOUT THE FUSS</div>
          <h2>
            Three steps.
            <br />
            <em>One great party.</em>
          </h2>
          <p>
            Good celebrations don't need complicated plans. We make the getting-ready part easy.
          </p>
          <Link className="text-link dark-link" to="/themes">
            Start exploring <ArrowRight size={16} />
          </Link>
        </div>
        <div className="steps">
          {[
            ["01", "Pick your vibe", "Browse our themes and find the one that feels like you."],
            [
              "02",
              "Choose your dates",
              "Tell us when and where. We'll confirm availability and delivery.",
            ],
            ["03", "Make it a night", "We bring the good stuff. You bring the people."],
          ].map(([number, title, copy]) => (
            <div className="step" key={number}>
              <span>{number}</span>
              <div>
                <h3>{title}</h3>
                <p>{copy}</p>
              </div>
              <Check size={18} />
            </div>
          ))}
        </div>
      </section>
      <section className="quote-section">
        <span className="quote-mark">“</span>
        <blockquote>
          Rent the setup.
          <br />
          Keep the <em>memories.</em>
        </blockquote>
        <Link to="/themes" className="button button-dark">
          Find your celebration <ArrowRight size={16} />
        </Link>
        <span className="quote-decoration">✳</span>
      </section>
      <section className="faq-section" id="faq">
        <div>
          <div className="eyebrow">GOOD TO KNOW</div>
          <h2>
            A few quick
            <br />
            <em>answers.</em>
          </h2>
        </div>
        <div className="faq-list">
          {[
            [
              "How does renting work?",
              "Choose a theme and rental dates, tell us where to deliver, and submit your booking. We'll verify your payment and confirm availability before your booking is final.",
            ],
            [
              "Is the security deposit refundable?",
              "Yes. We refund it after the items are returned and inspected. Normal wear and tear is not charged; any deduction is explained with evidence and actual costs.",
            ],
            [
              "How do I pay?",
              "Pay securely through Razorpay at checkout. Your booking is confirmed after Razorpay reports a captured payment.",
            ],
            [
              "Do you deliver and set up?",
              "We personally deliver in our service area. Available delivery, pickup and setup options are confirmed for your address and dates.",
            ],
          ].map(([q, a]) => (
            <details key={q}>
              <summary>
                {q}
                <ChevronDown size={18} />
              </summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </section>
    </>
  );
}

function ThemesPage() {
  const [themes, setThemes] = useState([]);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All themes");
  const [budget, setBudget] = useState("any");
  const [guestCapacity, setGuestCapacity] = useState("any");
  const [popularOnly, setPopularOnly] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    getThemes()
      .then(setThemes)
      .catch(() => setError("Themes are temporarily unavailable. Please try again."));
  }, []);
  const categories = ["All themes", ...new Set(themes.map((t) => t.category).filter(Boolean))];
  const filtered = themes.filter(
    (theme) =>
      theme.name.toLowerCase().includes(query.toLowerCase()) &&
      (category === "All themes" || theme.category === category) &&
      (budget === "any" || (theme.packages?.[0]?.rentalPrice || 0) <= Number(budget)) &&
      (guestCapacity === "any" || theme.guestCapacity >= Number(guestCapacity)) &&
      (!popularOnly || theme.featured),
  );
  return (
    <main className="catalog-page">
      <div className="catalog-hero">
        <div className="eyebrow">THE PARTY STARTS HERE</div>
        <h1>
          Find your <em>kind</em>
          <br />
          of celebration.
        </h1>
        <p>Thoughtful themes and beautiful details, ready for your next big moment.</p>
      </div>
      <div className="catalog-tools">
        <input
          aria-label="Search themes"
          placeholder="Search themes..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <div className="filter-pills">
          {categories.map((name) => (
            <button
              key={name}
              onClick={() => setCategory(name)}
              className={category === name ? "filter-pill active" : "filter-pill"}
            >
              {name}
            </button>
          ))}
        </div>
        <select
          aria-label="Filter by maximum budget"
          className="catalog-select"
          value={budget}
          onChange={(e) => setBudget(e.target.value)}
        >
          <option value="any">Any budget</option>
          <option value="1000">Up to ₹1,000</option>
          <option value="1500">Up to ₹1,500</option>
          <option value="2000">Up to ₹2,000</option>
          <option value="3000">Up to ₹3,000</option>
        </select>
        <select
          aria-label="Filter by guest capacity"
          className="catalog-select"
          value={guestCapacity}
          onChange={(e) => setGuestCapacity(e.target.value)}
        >
          <option value="any">Any guest count</option>
          <option value="5">5+ guests</option>
          <option value="8">8+ guests</option>
          <option value="20">20+ guests</option>
        </select>
        <label className="popular-filter">
          <input
            type="checkbox"
            checked={popularOnly}
            onChange={(e) => setPopularOnly(e.target.checked)}
          />{" "}
          Popular themes
        </label>
      </div>
      {error ? (
        <div className="notice">{error}</div>
      ) : filtered.length ? (
        <div className="theme-grid catalog-grid">
          {filtered.map((theme) => (
            <ThemeCard key={theme._id} theme={theme} />
          ))}
        </div>
      ) : (
        <div className="empty-state">
          {themes.length === 0
            ? "No themes have been published yet. Please check back soon."
            : "No themes match that search. Try another name or category."}
        </div>
      )}
    </main>
  );
}

function ThemePage() {
  const { id } = useParams();
  const [theme, setTheme] = useState(null);
  const [error, setError] = useState("");
  const [selectedPackageId, setSelectedPackageId] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [availability, setAvailability] = useState(null);
  const [availabilityError, setAvailabilityError] = useState("");
  const [checkingAvailability, setCheckingAvailability] = useState(false);
  useEffect(() => {
    getTheme(id)
      .then((result) => {
        setTheme(result);
        setSelectedPackageId((current) => current || result.packages?.[0]?._id || "");
      })
      .catch(() => setError("We couldn't find this theme. Please browse our available themes."));
  }, [id]);
  const selectedPackage = theme?.packages?.find((pkg) => pkg._id === selectedPackageId);
  async function checkAvailability() {
    if (!selectedPackageId || !startDate || !endDate) {
      setAvailabilityError("Choose a package and both rental dates first.");
      return;
    }
    setCheckingAvailability(true);
    setAvailabilityError("");
    setAvailability(null);
    try {
      setAvailability(
        await getThemeAvailability(id, {
          packageId: selectedPackageId,
          startDate,
          endDate,
        }),
      );
    } catch (requestError) {
      setAvailabilityError(
        requestError.response?.data?.message || "Availability could not be checked.",
      );
    } finally {
      setCheckingAvailability(false);
    }
  }
  if (error)
    return (
      <main className="empty-state">
        <p>{error}</p>
        <Link to="/themes" className="button button-dark">
          Browse themes
        </Link>
      </main>
    );
  if (!theme) return <main className="loading-state">Finding your theme…</main>;
  return (
    <main className="detail-page">
      <Link to="/themes" className="back-link">
        ← All themes
      </Link>
      <div className="detail-layout">
        <div>
          <img className="detail-image" src={theme.coverImage} alt={`${theme.name} setup`} />
          <div className="detail-gallery">
            {(theme.gallery || []).slice(0, 3).map((src) => (
              <img src={src} key={src} alt={`${theme.name} detail`} />
            ))}
          </div>
        </div>
        <div className="detail-copy">
          <div className="eyebrow">
            {theme.category} · UP TO {theme.guestCapacity} GUESTS
          </div>
          <h1>{theme.name}</h1>
          {theme.availabilityStatus === "unavailable" && (
            <p className="availability-bad">This theme is temporarily unavailable for booking.</p>
          )}
          <p className="detail-description">{theme.description}</p>
          <div className="price-panel">
            <label className="package-choice">
              Choose a package
              <select
                value={selectedPackageId}
                onChange={(event) => {
                  setSelectedPackageId(event.target.value);
                  setAvailability(null);
                }}
              >
                {theme.packages?.map((pkg) => (
                  <option key={pkg._id} value={pkg._id}>
                    {pkg.name} · ₹{pkg.rentalPrice.toLocaleString("en-IN")}
                  </option>
                ))}
              </select>
            </label>
            <strong>₹{selectedPackage?.rentalPrice?.toLocaleString("en-IN")}</strong>
            <small>
              Rental charge · {selectedPackage?.durationDays || theme.rentalDurationHours / 24}{" "}
              day(s)
            </small>
            <small>
              Refundable deposit: ₹{selectedPackage?.securityDeposit?.toLocaleString("en-IN")}
            </small>
          </div>
          <p className="full-theme-description">{theme.fullDescription || theme.description}</p>
          <div className="color-palette">
            {theme.colorPalette?.map((color) => (
              <span key={color}>
                <i />
                {color}
              </span>
            ))}
          </div>
          <h3>What's included</h3>
          <ul className="included-list">
            {selectedPackage?.includedItems?.map((item) => (
              <li key={item}>
                <Check size={16} />
                {item}
              </li>
            ))}
          </ul>
          <h3>Props and quantities</h3>
          <ul className="props-list">
            {theme.props
              ?.filter((prop) => selectedPackage?.includedPropKeys?.includes(prop.key))
              .map((prop) => (
                <li key={prop.key}>
                  <span>{prop.name}</span>
                  <strong>
                    {prop.quantity} {prop.unit || (prop.quantity === 1 ? "piece" : "pieces")}
                  </strong>
                </li>
              ))}
          </ul>
          {theme.addOns?.length > 0 && (
            <>
              <h3>Optional add-ons</h3>
              <ul className="props-list">
                {theme.addOns.map((item) => (
                  <li key={item.name}>
                    <span>{item.name}</span>
                    <strong>₹{item.price.toLocaleString("en-IN")}</strong>
                  </li>
                ))}
              </ul>
            </>
          )}
          <section className="availability-check">
            <h3>Check rental dates</h3>
            <div className="availability-inputs">
              <label>
                Start
                <input
                  type="date"
                  min={new Date().toLocaleDateString("en-CA")}
                  value={startDate}
                  onChange={(event) => setStartDate(event.target.value)}
                />
              </label>
              <label>
                Return
                <input
                  type="date"
                  min={startDate || new Date().toLocaleDateString("en-CA")}
                  value={endDate}
                  onChange={(event) => setEndDate(event.target.value)}
                />
              </label>
              <button
                className="button button-outline"
                onClick={checkAvailability}
                disabled={checkingAvailability}
              >
                {checkingAvailability ? "Checking…" : "Check dates"}
              </button>
            </div>
            {availability && (
              <p className={availability.available ? "availability-good" : "availability-bad"}>
                {availability.available
                  ? "This package is available for those dates. Booking is confirmed after payment verification."
                  : "This package is not available for all selected dates. Try another date range."}
              </p>
            )}
            {availabilityError && <p className="availability-bad">{availabilityError}</p>}
          </section>
          <p className="detail-note">
            Dates and delivery availability are confirmed after you share your booking details.
          </p>
          <Link
            to={`/checkout?theme=${theme._id}&package=${selectedPackageId}`}
            className={
              theme.availabilityStatus === "unavailable"
                ? "button button-dark button-wide button-disabled"
                : "button button-dark button-wide"
            }
            aria-disabled={theme.availabilityStatus === "unavailable"}
            onClick={(event) => {
              if (theme.availabilityStatus === "unavailable") event.preventDefault();
            }}
          >
            {theme.availabilityStatus === "unavailable"
              ? "Currently unavailable"
              : "Book this theme"}{" "}
            {theme.availabilityStatus !== "unavailable" && <ArrowRight size={17} />}
          </Link>
        </div>
      </div>
    </main>
  );
}

function NotFound() {
  return (
    <main className="empty-state">
      <h1>That page wandered off.</h1>
      <Link to="/" className="button button-dark">
        Back to home
      </Link>
    </main>
  );
}

function AppContent() {
  const settings = useSettings();
  return (
    <>
      <SeasonalEffects season="christmas" />
      <Header />
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/themes" element={<ThemesPage />} />
        <Route path="/themes/:id" element={<ThemePage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/verify-mobile" element={<VerifyMobilePage />} />
        <Route path="/verify-email" element={<VerifyEmailPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/complete-profile" element={<CompleteProfilePage />} />
        <Route path="/terms" element={<PolicyPage />} />
        <Route path="/privacy" element={<PolicyPage />} />
        <Route
          path="/account"
          element={
            <CustomerRoute>
              <CustomerAccountPage />
            </CustomerRoute>
          }
        />
        <Route
          path="/checkout"
          element={
            <CustomerRoute requireProfile requireEmail>
              <CheckoutPage />
            </CustomerRoute>
          }
        />
        <Route
          path="/booking/:id"
          element={
            <CustomerRoute>
              <BookingPage />
            </CustomerRoute>
          }
        />
        <Route path="*" element={<NotFound />} />
      </Routes>
      <footer className="site-footer">
        <Link to="/" className="brand">
          <span className="brand-mark">p.</span>
          <span>
            party pop<small>CELEBRATIONS, MADE EASY</small>
          </span>
        </Link>
        <p>Good times, made easy. Bengaluru, India.</p>
        <div>
          <Link to="/themes">Explore themes</Link>
          <a href="/#faq">FAQs</a>
          {settings.businessPhone && (
            <a href={`https://wa.me/${settings.businessPhone}`} target="_blank" rel="noreferrer">
              WhatsApp us
            </a>
          )}
        </div>
        <small>© {new Date().getFullYear()} Party Pop. Rent the setup. Keep the memories.</small>
      </footer>
      <WhatsAppButton phone={settings.businessPhone} />
    </>
  );
}

export default function App() {
  return (
    <CustomerAuthProvider>
      <AppContent />
    </CustomerAuthProvider>
  );
}
