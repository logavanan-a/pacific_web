"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { API_BASE_URL as API } from "@/config/api";
import { Spinner } from "@/components/Spinner";
import styles from "../profile/profile.module.css";

type Address = {
  id: number;
  full_name: string;
  mobile: string;
  email: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  is_default: boolean;
  address_type: "home" | "work";
};

type Draft = Omit<Address, "id">;

const EMPTY: Draft = {
  full_name: "",
  mobile: "",
  email: "",
  address: "",
  city: "",
  state: "",
  pincode: "",
  is_default: false,
  address_type: "home",
};

function authHeaders(): Record<string, string> {
  const token = localStorage.getItem("access");
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

export function ProfileAddresses() {
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editingId, setEditingId] = useState<number | "new" | null>(null);
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [saving, setSaving] = useState(false);
  const [lookingUp, setLookingUp] = useState(false);
  const [locating, setLocating] = useState(false);
  const [locationMsg, setLocationMsg] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await fetch(`${API}/addresses/`, { headers: authHeaders(), cache: "no-store" });
      const data: unknown = await res.json();
      setAddresses(Array.isArray(data) ? (data as Address[]) : []);
    } catch {
      setError("Unable to load your addresses.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    void fetch(`${API}/addresses/`, { headers: authHeaders(), cache: "no-store" })
      .then((res) => res.json() as Promise<unknown>)
      .then((data) => {
        if (active) setAddresses(Array.isArray(data) ? (data as Address[]) : []);
      })
      .catch(() => {
        if (active) setError("Unable to load your addresses.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const startNew = () => {
    setDraft({ ...EMPTY, is_default: addresses.length === 0 });
    setEditingId("new");
    setError("");
  };

  const startEdit = (a: Address) => {
    const { id, ...rest } = a;
    void id;
    setDraft(rest);
    setEditingId(a.id);
    setError("");
  };

  const lookupPincode = async (pin: string) => {
    if (!/^[1-9]\d{5}$/.test(pin)) return;
    setLookingUp(true);
    try {
      const res = await fetch(`/api/check-pincode?pincode=${encodeURIComponent(pin)}`);
      const data: unknown = await res.json();
      if (res.ok && typeof data === "object" && data !== null) {
        const r = data as Record<string, unknown>;
        setDraft((d) => ({
          ...d,
          city: typeof r.city === "string" && r.city ? r.city : d.city,
          state: typeof r.state === "string" && r.state ? r.state : d.state,
        }));
      }
    } catch {
      /* manual entry still works */
    } finally {
      setLookingUp(false);
    }
  };

  const useCurrentLocation = () => {
    if (!navigator.geolocation) {
      setLocationMsg("Geolocation is not supported by your browser.");
      return;
    }
    setLocating(true);
    setLocationMsg("");
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(coords.latitude)}&lon=${encodeURIComponent(coords.longitude)}`,
            { headers: { Accept: "application/json" } },
          );
          if (!res.ok) throw new Error();
          const data = (await res.json()) as { address?: Record<string, string>; display_name?: string };
          const a = data.address ?? {};
          const street = [a.house_number, a.road, a.neighbourhood ?? a.suburb].filter(Boolean).join(", ")
            || data.display_name || "";
          const pin = (a.postcode ?? "").replace(/\D/g, "").slice(0, 6);
          setDraft((d) => ({
            ...d,
            address: street || d.address,
            city: a.city ?? a.town ?? a.village ?? a.county ?? d.city,
            state: a.state ?? d.state,
            pincode: pin.length === 6 ? pin : d.pincode,
          }));
          setLocationMsg("Current location filled. Please review the details.");
        } catch {
          setLocationMsg("Unable to fetch address from location. Please enter it manually.");
        } finally {
          setLocating(false);
        }
      },
      (err) => {
        setLocating(false);
        setLocationMsg(
          err.code === err.PERMISSION_DENIED
            ? "Location permission denied. Allow access in the browser or enter the address manually."
            : "Unable to get current location. Please enter the address manually.",
        );
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!/^[6-9]\d{9}$/.test(draft.mobile.trim())) {
      setError("Please enter a valid 10-digit mobile number.");
      return;
    }
    if (!/^[1-9]\d{5}$/.test(draft.pincode.trim())) {
      setError("Please enter a valid 6-digit PIN code.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const isNew = editingId === "new";
      const res = await fetch(isNew ? `${API}/addresses/` : `${API}/addresses/${editingId}/`, {
        method: isNew ? "POST" : "PATCH",
        headers: authHeaders(),
        body: JSON.stringify(draft),
      });
      const data: unknown = await res.json();
      if (!res.ok) {
        throw new Error(
          typeof data === "object" && data !== null && "detail" in data
            ? String((data as Record<string, unknown>).detail)
            : "Unable to save address.",
        );
      }
      setEditingId(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save address.");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id: number) => {
    if (!window.confirm("Delete this address?")) return;
    try {
      const res = await fetch(`${API}/addresses/${id}/`, { method: "DELETE", headers: authHeaders() });
      if (!res.ok) throw new Error();
      setAddresses((list) => list.filter((a) => a.id !== id));
    } catch {
      setError("Unable to delete address.");
    }
  };

  const set = (key: keyof Draft) => (e: { target: { value: string } }) =>
    setDraft((d) => ({ ...d, [key]: e.target.value }));

  const form = (
    <form className={styles.addressForm} onSubmit={(e) => void save(e)}>
      <h3>{editingId === "new" ? "ADD A NEW ADDRESS" : "EDIT ADDRESS"}</h3>
      <button type="button" className={styles.locationBtn} disabled={locating} onClick={useCurrentLocation}>
        {locating ? "Detecting location…" : "◎ Use my current location"}
      </button>
      {locationMsg && <p className={styles.notice} role="status">{locationMsg}</p>}
      <div className={styles.fieldGrid}>
        <label className={styles.field}><span>Name</span>
          <input required value={draft.full_name} onChange={set("full_name")} autoComplete="name" /></label>
        <label className={styles.field}><span>10-digit mobile number</span>
          <input required inputMode="tel" maxLength={10} value={draft.mobile} onChange={set("mobile")} autoComplete="tel-national" /></label>
        <label className={styles.field}><span>Pincode {lookingUp ? "…" : ""}</span>
          <input required inputMode="numeric" maxLength={6} value={draft.pincode}
            onChange={(e) => {
              set("pincode")(e);
              void lookupPincode(e.target.value);
            }} autoComplete="postal-code" /></label>
        <label className={styles.field}><span>City / District</span>
          <input required value={draft.city} onChange={set("city")} autoComplete="address-level2" /></label>
        <label className={styles.field}><span>State</span>
          <input value={draft.state} onChange={set("state")} autoComplete="address-level1" /></label>
        <label className={styles.field}><span>Email (optional)</span>
          <input type="email" value={draft.email} onChange={set("email")} autoComplete="email" /></label>
      </div>
      <label className={styles.field}><span>Address (Area and Street)</span>
        <textarea required rows={3} value={draft.address} onChange={set("address")} autoComplete="street-address" /></label>
      <fieldset className={styles.genderField}>
        <legend>Address type</legend>
        <label><input type="radio" name="addr-type" checked={draft.address_type === "home"} onChange={() => setDraft((d) => ({ ...d, address_type: "home" }))} /> Home</label>
        <label><input type="radio" name="addr-type" checked={draft.address_type === "work"} onChange={() => setDraft((d) => ({ ...d, address_type: "work" }))} /> Work</label>
      </fieldset>
      <label className={styles.checkRow}>
        <input type="checkbox" checked={draft.is_default} onChange={(e) => setDraft((d) => ({ ...d, is_default: e.target.checked }))} /> Make this my default address
      </label>
      {error && <p className={styles.error} role="alert">{error}</p>}
      <div className={styles.actions}>
        <button className={styles.primaryButton} disabled={saving} type="submit">{saving ? "Saving…" : "Save"}</button>
        <button className={styles.secondaryButton} disabled={saving} type="button" onClick={() => setEditingId(null)}>Cancel</button>
      </div>
    </form>
  );

  return (
    <section className={styles.profileCard} aria-labelledby="addr-title">
      <header className={styles.sectionHeading}>
        <h2 id="addr-title">Manage Addresses</h2>
      </header>
      {editingId === "new" ? form : (
        <button type="button" className={styles.addAddressBtn} onClick={startNew}>+ ADD A NEW ADDRESS</button>
      )}
      {error && editingId === null && <p className={styles.error} role="alert">{error}</p>}
      {loading ? (
        <Spinner />
      ) : (
        <ul className={styles.addressList}>
          {addresses.map((a) => (
            <li key={a.id} className={styles.addressCard}>
              {editingId === a.id ? form : (
                <>
                  <div className={styles.addressTags}>
                    <span className={styles.typeTag}>{a.address_type === "work" ? "WORK" : "HOME"}</span>
                    {a.is_default && <span className={styles.defaultTag}>DEFAULT</span>}
                    <span className={styles.addressMenu}>
                      <button type="button" onClick={() => startEdit(a)}>Edit</button>
                      <button type="button" onClick={() => void remove(a.id)}>Delete</button>
                    </span>
                  </div>
                  <p className={styles.addressName}><strong>{a.full_name}</strong> <strong>{a.mobile}</strong></p>
                  <p className={styles.addressText}>
                    {a.address}, {a.city}{a.state ? `, ${a.state}` : ""} - <strong>{a.pincode}</strong>
                  </p>
                </>
              )}
            </li>
          ))}
          {!addresses.length && editingId !== "new" && <li className={styles.feedback}>No saved addresses yet.</li>}
        </ul>
      )}
    </section>
  );
}
