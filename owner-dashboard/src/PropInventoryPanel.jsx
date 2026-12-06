import { useEffect, useState } from "react";
import * as api from "./services/api.js";

export default function PropInventoryPanel() {
  const [items, setItems] = useState([]);
  const [values, setValues] = useState({});
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busyKey, setBusyKey] = useState("");

  function applyInventory(data) {
    setItems(data);
    setValues(
      Object.fromEntries(
        data.map((item) => [
          `${item.themeId}:${item.propKey}`,
          {
            total: item.total,
            damaged: item.damaged,
            missing: item.missing,
          },
        ]),
      ),
    );
  }

  useEffect(() => {
    api
      .getPropInventory()
      .then(applyInventory)
      .catch(() => setError("Could not load physical prop inventory."));
  }, []);

  function change(item, field, value) {
    const key = `${item.themeId}:${item.propKey}`;
    setValues((current) => ({ ...current, [key]: { ...current[key], [field]: value } }));
  }

  async function save(item) {
    const key = `${item.themeId}:${item.propKey}`;
    setBusyKey(key);
    setError("");
    setNotice("");
    try {
      await api.updatePropInventory(item.themeId, item.propKey, {
        total: Number(values[key].total),
        damaged: Number(values[key].damaged),
        missing: Number(values[key].missing),
      });
      applyInventory(await api.getPropInventory());
      setNotice(`${item.name} inventory updated.`);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Inventory could not be updated.");
    } finally {
      setBusyKey("");
    }
  }

  return (
    <div className="settings-page">
      <div className="page-title">
        <div>
          <span className="eyebrow">PHYSICAL PROPS</span>
          <h1>Inventory</h1>
          <p>Available stock reflects reservations, rented, damaged and missing items.</p>
        </div>
      </div>
      {error && <div className="error">{error}</div>}
      {notice && <div className="success">{notice}</div>}
      <div className="table-wrap inventory-table">
        <table>
          <thead>
            <tr>
              <th>THEME / PROP</th>
              <th>TOTAL</th>
              <th>RESERVED</th>
              <th>RENTED</th>
              <th>DAMAGED</th>
              <th>MISSING</th>
              <th>AVAILABLE</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => {
              const key = `${item.themeId}:${item.propKey}`;
              return (
                <tr key={key}>
                  <td>
                    <strong>{item.name}</strong>
                    <small>
                      {item.themeName} · {item.unit}
                    </small>
                  </td>
                  {["total", "reserved", "rented", "damaged", "missing", "available"].map(
                    (field) => (
                      <td key={field}>
                        {["total", "damaged", "missing"].includes(field) ? (
                          <input
                            className="inventory-quantity"
                            aria-label={`${item.name} ${field}`}
                            type="number"
                            min="0"
                            value={values[key]?.[field] ?? 0}
                            onChange={(event) => change(item, field, event.target.value)}
                          />
                        ) : (
                          item[field]
                        )}
                      </td>
                    ),
                  )}
                  <td>
                    <button
                      className="inventory-save"
                      disabled={busyKey === key}
                      onClick={() => save(item)}
                    >
                      {busyKey === key ? "Saving…" : "Save"}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {items.length === 0 && (
          <div className="empty-table">Add a theme with props to start inventory tracking.</div>
        )}
      </div>
    </div>
  );
}
