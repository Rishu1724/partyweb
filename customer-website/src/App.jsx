import { useEffect, useState } from "react";
import { Link, Route, Routes, useParams } from "react-router-dom";
import { ArrowDown, ArrowRight, Check, ChevronDown, Menu, X } from "lucide-react";
import { getPublicSettings, getTheme, getThemes } from "./services/api.js";
import ThemeCard from "./components/ThemeCard.jsx";
import WhatsAppButton from "./components/WhatsAppButton.jsx";
import CheckoutPage from "./pages/CheckoutPage.jsx";
import BookingPage from "./pages/BookingPage.jsx";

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
      >
        {open ? <X /> : <Menu />}
      </button>
      <nav className={open ? "main-nav nav-open" : "main-nav"}>
        <Link to="/themes" onClick={() => setOpen(false)}>
          Explore themes
        </Link>
        <a href="/#how-it-works" onClick={() => setOpen(false)}>
          How it works
        </a>
        <a href="/#faq" onClick={() => setOpen(false)}>
          FAQs
        </a>
        <Link to="/themes" className="button button-dark nav-cta" onClick={() => setOpen(false)}>
          Find your party <ArrowRight size={16} />
        </Link>
      </nav>
    </header>
  );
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
              "We currently accept UPI. Scan the QR at checkout, submit your payment reference and proof, and we'll verify it against our account before confirming.",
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
      (category === "All themes" || theme.category === category),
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
          No themes match that search. Try another name or category.
        </div>
      )}
    </main>
  );
}

function ThemePage() {
  const { id } = useParams();
  const [theme, setTheme] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    getTheme(id)
      .then(setTheme)
      .catch(() => setError("We couldn't find this theme. Please browse our available themes."));
  }, [id]);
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
          <p className="detail-description">{theme.description}</p>
          <div className="price-panel">
            <span>Packages from</span>
            <strong>₹{theme.packages?.[0]?.rentalPrice?.toLocaleString("en-IN")}</strong>
            <small>
              Refundable deposit from ₹
              {theme.packages?.[0]?.securityDeposit?.toLocaleString("en-IN")}
            </small>
          </div>
          <h3>What's included</h3>
          <ul className="included-list">
            {theme.packages?.[0]?.includedItems?.map((item) => (
              <li key={item}>
                <Check size={16} />
                {item}
              </li>
            ))}
          </ul>
          <p className="detail-note">
            Dates and delivery availability are confirmed after you share your booking details.
          </p>
          <Link
            to={`/checkout?theme=${theme._id}&package=${theme.packages?.[0]?._id}`}
            className="button button-dark button-wide"
          >
            Book this theme <ArrowRight size={17} />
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

export default function App() {
  const settings = useSettings();
  return (
    <>
      <Header />
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/themes" element={<ThemesPage />} />
        <Route path="/themes/:id" element={<ThemePage />} />
        <Route path="/checkout" element={<CheckoutPage />} />
        <Route path="/booking/:id" element={<BookingPage />} />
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
