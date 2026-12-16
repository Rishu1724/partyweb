import { useEffect, useState } from "react";
import {
  Link,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useParams,
} from "react-router-dom";
import {
  ArrowRight,
  Baby,
  Cake,
  Check,
  ChevronLeft,
  ChevronRight,
  Heart,
  PartyPopper,
  Pause,
  Play,
  Search,
  Sparkles,
  UserRound,
} from "lucide-react";
import { getPublicSettings, getTheme, getThemeAvailability, getThemes } from "./services/api.js";
import ThemeCard from "./components/ThemeCard.jsx";
import WhatsAppButton from "./components/WhatsAppButton.jsx";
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

function useSettings() {
  const [settings, setSettings] = useState({});
  useEffect(() => {
    getPublicSettings()
      .then(setSettings)
      .catch(() => setSettings({}));
  }, []);
  return settings;
}

function Header({ searchQuery, onSearchChange }) {
  const { customer } = useCustomerAuth();
  const location = useLocation();
  const navigate = useNavigate();

  function submitSearch(event) {
    event.preventDefault();
    if (!["/", "/themes"].includes(location.pathname)) navigate("/");
  }

  return (
    <header className="site-header marketplace-header">
      <Link to="/" className="brand marketplace-brand" aria-label="Party Pop home">
        <span className="brand-mark">p.</span>
        <span>
          party pop<small>CELEBRATIONS, MADE EASY</small>
        </span>
      </Link>
      <form className="marketplace-search" role="search" onSubmit={submitSearch}>
        <input
          type="search"
          aria-label="Search themes"
          placeholder="Search for a celebration theme"
          value={searchQuery}
          onChange={(event) => onSearchChange(event.target.value)}
        />
        <button type="submit" aria-label="Search themes">
          <Search size={20} />
        </button>
      </form>
      <Link className="marketplace-account" to={customer ? "/account" : "/login"}>
        <UserRound size={19} />
        <span>{customer ? "My account" : "Login"}</span>
      </Link>
    </header>
  );
}

function CustomerRoute({ children, requireProfile = false }) {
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
  return children;
}

const marketplaceHighlights = [
  {
    title: "One-of-a-kind themes",
    description: "Thoughtfully curated for your celebration.",
  },
  {
    title: "No-stress setup options",
    description: "Choose delivery or delivery with setup.",
  },
  {
    title: "A lighter footprint",
    description: "Rent the setup. Keep the memories.",
  },
];

function OccasionIcon({ occasion }) {
  const value = occasion.toLowerCase();
  if (value.includes("birthday")) return <Cake size={23} strokeWidth={1.7} />;
  if (value.includes("baby")) return <Baby size={23} strokeWidth={1.7} />;
  if (value.includes("wedding") || value.includes("anniversary"))
    return <Heart size={23} strokeWidth={1.7} />;
  if (value.includes("festival") || value.includes("season")) return <Sparkles size={23} />;
  return <PartyPopper size={23} strokeWidth={1.7} />;
}

function HighlightsBanner() {
  const [activeHighlight, setActiveHighlight] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return undefined;
    const timer = window.setInterval(
      () => setActiveHighlight((current) => (current + 1) % marketplaceHighlights.length),
      5000,
    );
    return () => window.clearInterval(timer);
  }, [paused]);

  function moveHighlight(direction) {
    setActiveHighlight(
      (current) =>
        (current + direction + marketplaceHighlights.length) % marketplaceHighlights.length,
    );
  }

  const highlight = marketplaceHighlights[activeHighlight];
  return (
    <section className="market-shell" aria-label="Party Pop highlights">
      <div className="marketplace-highlights">
        <div className="highlight-copy" aria-live="polite">
          <span className="highlight-kicker">PARTY POP PICKS</span>
          <strong>{highlight.title}</strong>
          <span>{highlight.description}</span>
        </div>
        <div className="highlight-controls">
          <button
            type="button"
            className="highlight-arrow"
            aria-label="Previous highlight"
            onClick={() => moveHighlight(-1)}
          >
            <ChevronLeft size={18} />
          </button>
          <span className="highlight-position">
            {activeHighlight + 1} / {marketplaceHighlights.length}
          </span>
          <button
            type="button"
            className="highlight-arrow"
            aria-label="Next highlight"
            onClick={() => moveHighlight(1)}
          >
            <ChevronRight size={18} />
          </button>
          <button
            type="button"
            className="highlight-pause"
            aria-label={paused ? "Resume highlights" : "Pause highlights"}
            aria-pressed={paused}
            onClick={() => setPaused((current) => !current)}
          >
            {paused ? <Play size={16} /> : <Pause size={16} />}
            <span>{paused ? "Play" : "Pause"}</span>
          </button>
        </div>
      </div>
    </section>
  );
}

function HomePage({ searchQuery, onSearchChange }) {
  const [themes, setThemes] = useState([]);
  const [error, setError] = useState("");
  const [themesLoading, setThemesLoading] = useState(true);
  const [occasionFilter, setOccasionFilter] = useState("all");
  const [sortOrder, setSortOrder] = useState("recommended");

  useEffect(() => {
    getThemes()
      .then(setThemes)
      .catch(() => setError("We couldn't load themes right now. Please try again shortly."))
      .finally(() => setThemesLoading(false));
  }, []);

  const occasions = [...new Set(themes.map((theme) => theme.category?.trim()).filter(Boolean))];
  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredThemes = themes
    .filter((theme) => {
      const searchableText = [
        theme.name,
        theme.category,
        theme.tagline,
        theme.description,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return (
        (!normalizedQuery || searchableText.includes(normalizedQuery)) &&
        (occasionFilter === "all" || theme.category === occasionFilter)
      );
    })
    .sort((first, second) => {
      if (sortOrder === "recommended") return 0;
      const firstPrice = first.packages?.[0]?.rentalPrice;
      const secondPrice = second.packages?.[0]?.rentalPrice;
      const firstHasPrice = Number.isFinite(firstPrice);
      const secondHasPrice = Number.isFinite(secondPrice);
      if (!firstHasPrice && !secondHasPrice) return 0;
      if (!firstHasPrice) return 1;
      if (!secondHasPrice) return -1;
      return sortOrder === "price-low" ? firstPrice - secondPrice : secondPrice - firstPrice;
    });

  return (
    <main className="market-home">
      <div className="occasion-band">
        <div className="market-shell occasion-row" role="group" aria-label="Filter by occasion">
          <button
            type="button"
            className={occasionFilter === "all" ? "occasion-option active" : "occasion-option"}
            aria-pressed={occasionFilter === "all"}
            onClick={() => setOccasionFilter("all")}
          >
            <span className="occasion-icon">
              <Sparkles size={23} strokeWidth={1.7} />
            </span>
            <span>All themes</span>
          </button>
          {occasions.map((occasion) => (
            <button
              type="button"
              key={occasion}
              className={
                occasionFilter === occasion ? "occasion-option active" : "occasion-option"
              }
              aria-pressed={occasionFilter === occasion}
              onClick={() => setOccasionFilter(occasionFilter === occasion ? "all" : occasion)}
            >
              <span className="occasion-icon">
                <OccasionIcon occasion={occasion} />
              </span>
              <span>{occasion}</span>
            </button>
          ))}
        </div>
      </div>

      <HighlightsBanner />

      <section className="market-shell marketplace-section" id="themes">
        <div className="marketplace-heading">
          <div>
            <span className="market-eyebrow">PARTY POP MARKETPLACE</span>
            <h1>Find your celebration theme</h1>
          </div>
          <label className="market-sort">
            <span>Sort by</span>
            <select
              aria-label="Sort themes by price"
              value={sortOrder}
              onChange={(event) => setSortOrder(event.target.value)}
            >
              <option value="recommended">Recommended</option>
              <option value="price-low">Price: Low to high</option>
              <option value="price-high">Price: High to low</option>
            </select>
          </label>
        </div>

        <div className="marketplace-results" aria-live="polite">
          {themesLoading
            ? "Loading themes…"
            : `${filteredThemes.length} ${filteredThemes.length === 1 ? "theme" : "themes"}`}
        </div>

        {error ? (
          <div className="marketplace-message" role="alert">
            {error}
          </div>
        ) : themesLoading ? (
          <div className="marketplace-message" role="status">
            Finding your themes…
          </div>
        ) : filteredThemes.length ? (
          <div className="marketplace-theme-grid">
            {filteredThemes.map((theme) => (
              <ThemeCard key={theme._id} theme={theme} />
            ))}
          </div>
        ) : (
          <div className="marketplace-message">
            <p>No themes match those filters.</p>
            <button
              type="button"
              className="market-clear"
              onClick={() => {
                onSearchChange("");
                setOccasionFilter("all");
                setSortOrder("recommended");
              }}
            >
              Clear filters
            </button>
          </div>
        )}
      </section>
    </main>
  );
}

function ThemesPage({ searchQuery, onSearchChange }) {
  const [themes, setThemes] = useState([]);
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
      [theme.name, theme.category, theme.tagline, theme.description]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(searchQuery.trim().toLowerCase()) &&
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
          value={searchQuery}
          onChange={(event) => onSearchChange(event.target.value)}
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
  const [searchQuery, setSearchQuery] = useState("");
  return (
    <>
      <Header searchQuery={searchQuery} onSearchChange={setSearchQuery} />
      <Routes>
        <Route
          path="/"
          element={<HomePage searchQuery={searchQuery} onSearchChange={setSearchQuery} />}
        />
        <Route
          path="/themes"
          element={<ThemesPage searchQuery={searchQuery} onSearchChange={setSearchQuery} />}
        />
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
            <CustomerRoute requireProfile>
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
          <a href="/#themes">Browse themes</a>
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
