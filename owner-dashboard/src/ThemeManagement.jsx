import { useEffect, useState } from "react";
import { ImagePlus, Plus, Save, Trash2 } from "lucide-react";
import * as api from "./services/api.js";

const blankPackage = (name, deposit) => ({
  name,
  rentalPrice: 0,
  securityDeposit: deposit,
  inventory: 1,
  includedItems: "",
  includedPropKeys: "",
  durationDays: 1,
  setupAvailable: false,
});

const blankTheme = () => ({
  name: "",
  category: "",
  tagline: "",
  description: "",
  fullDescription: "",
  colorPalette: "",
  guestCapacity: 8,
  minGuests: 5,
  rentalDurationHours: 24,
  coverImage: "",
  gallery: "",
  props: "",
  addOns: "",
  availabilityStatus: "available",
  featured: false,
  active: false,
  packages: [
    blankPackage("Basic", 300),
    blankPackage("Standard", 500),
    blankPackage("Premium", 800),
  ],
});

const splitLines = (value) =>
  value
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

function toForm(theme) {
  return {
    name: theme.name,
    category: theme.category,
    tagline: theme.tagline || "",
    description: theme.description,
    fullDescription: theme.fullDescription || "",
    colorPalette: (theme.colorPalette || []).join(", "),
    guestCapacity: theme.guestCapacity,
    minGuests: theme.minGuests || 1,
    rentalDurationHours: theme.rentalDurationHours || 24,
    coverImage: theme.coverImage,
    gallery: (theme.gallery || []).join("\n"),
    props: (theme.props || [])
      .map((prop) => `${prop.key} | ${prop.name} | ${prop.quantity} | ${prop.unit || "pieces"}`)
      .join("\n"),
    addOns: (theme.addOns || []).map((item) => `${item.name} | ${item.price}`).join("\n"),
    availabilityStatus: theme.availabilityStatus || "available",
    featured: Boolean(theme.featured),
    active: theme.active !== false,
    packages: theme.packages.map((pkg) => ({
      name: pkg.name,
      rentalPrice: pkg.rentalPrice,
      securityDeposit: pkg.securityDeposit,
      inventory: pkg.inventory,
      includedItems: (pkg.includedItems || []).join(", "),
      includedPropKeys: (pkg.includedPropKeys || []).join(", "),
      durationDays: pkg.durationDays || 1,
      setupAvailable: Boolean(pkg.setupAvailable),
    })),
  };
}

function toPayload(form) {
  const props = splitLines(form.props).map((line) => {
    const [key, name, quantity, unit = "pieces"] = line.split("|").map((part) => part.trim());
    if (!key || !name || !Number.isInteger(Number(quantity)) || Number(quantity) < 0) {
      throw new Error("Props use: key | name | quantity | unit");
    }
    return { key, name, quantity: Number(quantity), unit };
  });
  const addOns = splitLines(form.addOns).map((line) => {
    const [name, price] = line.split("|").map((part) => part.trim());
    if (!name || !Number.isFinite(Number(price)) || Number(price) < 0) {
      throw new Error("Add-ons use: name | price");
    }
    return { name, price: Number(price) };
  });
  const packages = form.packages.map((pkg) => ({
    ...pkg,
    rentalPrice: Number(pkg.rentalPrice),
    securityDeposit: Number(pkg.securityDeposit),
    inventory: Number(pkg.inventory),
    durationDays: Number(pkg.durationDays),
    includedItems: pkg.includedItems
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean),
    includedPropKeys: pkg.includedPropKeys
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean),
  }));
  return {
    ...form,
    colorPalette: form.colorPalette
      .split(",")
      .map((color) => color.trim())
      .filter(Boolean),
    guestCapacity: Number(form.guestCapacity),
    minGuests: Number(form.minGuests),
    rentalDurationHours: Number(form.rentalDurationHours),
    gallery: splitLines(form.gallery),
    props,
    addOns,
    packages,
  };
}

export default function ThemeManagement() {
  const [themes, setThemes] = useState([]);
  const [selectedId, setSelectedId] = useState("");
  const [form, setForm] = useState(blankTheme);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function loadThemes(selectId = selectedId) {
    const data = await api.getThemes();
    setThemes(data);
    if (selectId) {
      const selected = data.find((theme) => theme._id === selectId);
      if (selected) setForm(toForm(selected));
      else if (selectId !== "new") setSelectedId("");
    }
  }

  useEffect(() => {
    api
      .getThemes()
      .then((data) => setThemes(data))
      .catch(() => setError("Could not load themes."));
  }, []);

  function chooseTheme(id) {
    setError("");
    setNotice("");
    setSelectedId(id);
    const selected = themes.find((theme) => theme._id === id);
    setForm(selected ? toForm(selected) : blankTheme());
  }

  function updateField(key, value) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function updatePackage(index, key, value) {
    setForm((current) => ({
      ...current,
      packages: current.packages.map((pkg, i) => (i === index ? { ...pkg, [key]: value } : pkg)),
    }));
  }

  async function save(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const publish = event.nativeEvent.submitter?.value === "publish";
      const payload = toPayload({ ...form, active: publish || form.active });
      const saved =
        selectedId && selectedId !== "new"
          ? await api.updateTheme(selectedId, payload)
          : await api.createTheme(payload);
      setSelectedId(saved._id);
      await loadThemes(saved._id);
      setNotice(
        saved.active
          ? "Theme published. Customers can now see the saved details."
          : "Draft saved. Upload a cover photo, then publish it to the customer catalogue.",
      );
    } catch (requestError) {
      setError(
        requestError.response?.data?.message || requestError.message || "Theme could not be saved.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function archive() {
    if (
      !window.confirm("Archive this theme from customer browsing? Existing bookings will remain.")
    )
      return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await api.archiveTheme(selectedId);
      setSelectedId("");
      setForm(blankTheme());
      await loadThemes("");
      setNotice("Theme archived. Existing booking and inventory records were preserved.");
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Theme could not be archived.");
    } finally {
      setBusy(false);
    }
  }

  async function uploadImage(event, cover) {
    const file = event.target.files?.[0];
    if (!file || !selectedId || selectedId === "new") return;
    setBusy(true);
    setError("");
    try {
      const updated = await api.uploadThemeImage(selectedId, file, cover);
      const uploadedGalleryImage = updated.gallery?.[updated.gallery.length - 1];
      setForm((current) => ({
        ...current,
        coverImage: cover ? updated.coverImage : current.coverImage,
        gallery:
          !cover && uploadedGalleryImage
            ? [...splitLines(current.gallery), uploadedGalleryImage].join("\n")
            : current.gallery,
      }));
      setThemes((current) => current.map((theme) => (theme._id === selectedId ? updated : theme)));
      setNotice(cover ? "Cover image uploaded." : "Gallery image uploaded.");
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Image could not be uploaded.");
    } finally {
      setBusy(false);
      event.target.value = "";
    }
  }

  const isEditing = selectedId && selectedId !== "new";
  const canPublish = /^https:\/\/res\.cloudinary\.com\//.test(form.coverImage);
  return (
    <div className="settings-page theme-management">
      <div className="page-title">
        <div>
          <span className="eyebrow">CUSTOMER CATALOGUE</span>
          <h1>Theme management</h1>
          <p>
            Add your rental details and product photos. Drafts stay hidden until a Cloudinary cover
            image is uploaded and the listing is published.
          </p>
        </div>
        <button className="primary-button new-theme-button" onClick={() => chooseTheme("new")}>
          <Plus size={15} /> New theme
        </button>
      </div>
      {error && <div className="error">{error}</div>}
      {notice && <div className="success">{notice}</div>}
      <div className="theme-management-layout">
        <aside className="theme-list">
          <strong>All themes</strong>
          {themes.map((theme) => (
            <button
              key={theme._id}
              className={selectedId === theme._id ? "theme-list-item active" : "theme-list-item"}
              onClick={() => chooseTheme(theme._id)}
            >
              {theme.coverImage && <img src={theme.coverImage} alt="" />}
              <span>
                {theme.name}
                <small>{theme.active ? "Published" : "Draft / hidden"}</small>
              </span>
            </button>
          ))}
        </aside>
        <form className="theme-editor" onSubmit={save}>
          <div className="editor-heading">
            <div>
              <h2>{isEditing ? "Edit theme" : "Create a theme"}</h2>
              <p>
                {isEditing
                  ? themes.find((theme) => theme._id === selectedId)?.themeId
                  : "Custom themes get an ID when saved."}
              </p>
              {isEditing && (
                <span
                  className={form.active ? "publication-status is-published" : "publication-status"}
                  role="status"
                >
                  {form.active ? "Visible in customer catalogue" : "Draft · hidden from customers"}
                </span>
              )}
            </div>
            {isEditing && (
              <button type="button" className="archive-button" onClick={archive} disabled={busy}>
                <Trash2 size={14} /> Archive
              </button>
            )}
          </div>
          <div className="theme-editor-grid">
            <label>
              Theme name
              <input
                required
                minLength="2"
                maxLength="100"
                value={form.name}
                onChange={(e) => updateField("name", e.target.value)}
              />
            </label>
            <label>
              Category
              <input
                required
                value={form.category}
                onChange={(e) => updateField("category", e.target.value)}
                placeholder="Fantasy / Costume"
              />
            </label>
            <label className="editor-wide">
              Tagline
              <input
                value={form.tagline}
                onChange={(e) => updateField("tagline", e.target.value)}
              />
            </label>
            <label className="editor-wide">
              Short description
              <textarea
                required
                minLength="10"
                maxLength="300"
                rows="2"
                value={form.description}
                onChange={(e) => updateField("description", e.target.value)}
              />
            </label>
            <label className="editor-wide">
              Full description
              <textarea
                rows="3"
                value={form.fullDescription}
                onChange={(e) => updateField("fullDescription", e.target.value)}
              />
            </label>
            <label>
              Colours (comma separated)
              <input
                value={form.colorPalette}
                onChange={(e) => updateField("colorPalette", e.target.value)}
              />
            </label>
            <label>
              Maximum guests
              <input
                type="number"
                min="1"
                value={form.guestCapacity}
                onChange={(e) => updateField("guestCapacity", e.target.value)}
              />
            </label>
            <label>
              Minimum guests
              <input
                type="number"
                min="1"
                value={form.minGuests}
                onChange={(e) => updateField("minGuests", e.target.value)}
              />
            </label>
            <label>
              Rental duration (hours)
              <input
                type="number"
                min="1"
                value={form.rentalDurationHours}
                onChange={(e) => updateField("rentalDurationHours", e.target.value)}
              />
            </label>
            <div className="editor-wide image-upload-note">
              {form.coverImage ? (
                <>
                  <img className="theme-cover-preview" src={form.coverImage} alt="Theme cover" />
                  <span>
                    Cover image:{" "}
                    {canPublish
                      ? "uploaded to Cloudinary"
                      : "not on Cloudinary; replace it to publish"}
                  </span>
                </>
              ) : (
                <span>Save this theme as a draft first, then upload its cover photo below.</span>
              )}
              {form.gallery && (
                <span>
                  {splitLines(form.gallery).length} gallery photo
                  {splitLines(form.gallery).length === 1 ? "" : "s"} uploaded
                </span>
              )}
            </div>
            <label className="editor-wide">
              Props (one per line: key | name | quantity | unit)
              <textarea
                rows="7"
                value={form.props}
                onChange={(e) => updateField("props", e.target.value)}
                placeholder={"halo | Angel halo headbands | 4 | pieces"}
              />
            </label>
            <label className="editor-wide">
              Add-ons (one per line: name | price)
              <textarea
                rows="3"
                value={form.addOns}
                onChange={(e) => updateField("addOns", e.target.value)}
                placeholder={"Extra wings | 250"}
              />
            </label>
          </div>
          <h3>Packages & deposits</h3>
          <div className="package-editor-list">
            {form.packages.map((pkg, index) => (
              <section className="package-editor" key={`${pkg.name}-${index}`}>
                <strong>{pkg.name}</strong>
                <div className="theme-editor-grid">
                  <label>
                    Rental price (₹)
                    <input
                      type="number"
                      min="0"
                      value={pkg.rentalPrice}
                      onChange={(e) => updatePackage(index, "rentalPrice", e.target.value)}
                    />
                  </label>
                  <label>
                    Refundable deposit (₹)
                    <input
                      type="number"
                      min="0"
                      value={pkg.securityDeposit}
                      onChange={(e) => updatePackage(index, "securityDeposit", e.target.value)}
                    />
                  </label>
                  <label>
                    Sets per date
                    <input
                      type="number"
                      min="0"
                      value={pkg.inventory}
                      onChange={(e) => updatePackage(index, "inventory", e.target.value)}
                    />
                  </label>
                  <label>
                    Rental days
                    <input
                      type="number"
                      min="1"
                      value={pkg.durationDays}
                      onChange={(e) => updatePackage(index, "durationDays", e.target.value)}
                    />
                  </label>
                  <label className="editor-wide">
                    Included prop keys (comma separated)
                    <input
                      value={pkg.includedPropKeys}
                      onChange={(e) => updatePackage(index, "includedPropKeys", e.target.value)}
                    />
                  </label>
                  <label className="editor-wide">
                    Included package items (comma separated)
                    <input
                      value={pkg.includedItems}
                      onChange={(e) => updatePackage(index, "includedItems", e.target.value)}
                    />
                  </label>
                  <label className="checkbox-field">
                    <input
                      type="checkbox"
                      checked={pkg.setupAvailable}
                      onChange={(e) => updatePackage(index, "setupAvailable", e.target.checked)}
                    />{" "}
                    Setup available
                  </label>
                </div>
              </section>
            ))}
          </div>
          <div className="theme-editor-grid editor-options">
            <label>
              Availability
              <select
                value={form.availabilityStatus}
                onChange={(e) => updateField("availabilityStatus", e.target.value)}
              >
                <option value="available">Available</option>
                <option value="unavailable">Unavailable</option>
              </select>
            </label>
            <label className="checkbox-field">
              <input
                type="checkbox"
                checked={form.featured}
                onChange={(e) => updateField("featured", e.target.checked)}
              />{" "}
              Feature on homepage
            </label>
            <label className="checkbox-field">
              <input
                type="checkbox"
                checked={form.active}
                disabled={!canPublish}
                onChange={(e) => updateField("active", e.target.checked)}
              />{" "}
              Publish in customer catalogue
            </label>
          </div>
          <div className="editor-actions">
            {isEditing && (
              <>
                <label className="file-button">
                  <ImagePlus size={14} /> Upload cover
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => uploadImage(e, true)}
                    disabled={busy}
                  />
                </label>
                <label className="file-button">
                  <ImagePlus size={14} /> Add gallery photo
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => uploadImage(e, false)}
                    disabled={busy}
                  />
                </label>
              </>
            )}
            {isEditing && canPublish && !form.active && (
              <button
                className="publish-button"
                type="submit"
                name="action"
                value="publish"
                disabled={busy}
              >
                Publish to customer site
              </button>
            )}
            <button className="primary-button" disabled={busy}>
              <Save size={14} /> {busy ? "Saving…" : "Save theme"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
