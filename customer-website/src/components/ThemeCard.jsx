import { Link } from "react-router-dom";
import { ArrowUpRight, Users } from "lucide-react";

export default function ThemeCard({ theme }) {
  const pkg = theme.packages?.[0];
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
        <span className="theme-category">{theme.category}</span>
        {theme.isDemo && <span className="theme-demo-badge">Demo preview</span>}
        {theme.availabilityStatus === "unavailable" && (
          <span className="theme-unavailable">Temporarily unavailable</span>
        )}
      </Link>
      <div className="theme-card-body">
        <div className="theme-card-title">
          <h3>{theme.name}</h3>
          <span className="arrow-circle">
            <ArrowUpRight size={17} />
          </span>
        </div>
        <p>{theme.tagline || theme.description}</p>
        <div className="theme-card-meta">
          <span>
            <Users size={15} /> Up to {theme.guestCapacity} guests
          </span>
          <strong>From ₹{pkg?.rentalPrice?.toLocaleString("en-IN") || "—"}</strong>
        </div>
        <Link className="card-link" to={`/themes/${theme._id}`}>
          Explore theme <span aria-hidden="true">→</span>
        </Link>
      </div>
    </article>
  );
}
