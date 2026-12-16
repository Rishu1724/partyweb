import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";

export default function ThemeCard({ theme }) {
  const pkg = theme.packages?.[0];
  const unavailable = theme.availabilityStatus === "unavailable";
  const hasPrice = Number.isFinite(pkg?.rentalPrice);
  return (
    <article className="theme-card">
      <Link
        to={`/themes/${theme._id}`}
        className="theme-image-link"
        aria-label={`View ${theme.name}`}
      >
        <img
          src={theme.coverImage}
          alt={`${theme.name} party setup`}
          className="theme-image"
          loading="lazy"
        />
        {theme.category && <span className="theme-category">{theme.category}</span>}
        {theme.availabilityStatus === "unavailable" && (
          <span className="theme-unavailable">Temporarily unavailable</span>
        )}
      </Link>
      <div className="theme-card-body">
        <div className="theme-card-title">
          <h3>{theme.name}</h3>
          <span className="arrow-circle" aria-hidden="true">
            <ArrowRight size={16} />
          </span>
        </div>
        <div className="theme-card-meta">
          <span>Rental price</span>
          <strong>
            {hasPrice ? `₹${pkg.rentalPrice.toLocaleString("en-IN")}` : "Price unavailable"}
          </strong>
        </div>
        {unavailable ? (
          <button type="button" className="card-link button-disabled" disabled>
            Currently unavailable
          </button>
        ) : (
          <Link
            className="card-link"
            to={hasPrice ? `/checkout?theme=${theme._id}` : `/themes/${theme._id}`}
          >
            {hasPrice ? "Rent now" : "View details"} <ArrowRight size={16} />
          </Link>
        )}
      </div>
    </article>
  );
}
