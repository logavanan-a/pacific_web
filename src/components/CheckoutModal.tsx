"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { API_BASE_URL as AUTH_API_BASE_URL } from "@/config/api";
import { ensureValidAccessToken, getClientSessionKey, setAuthTokens } from "@/lib/clientSession";
import styles from "./CheckoutModal.module.css";

export type CheckoutItem = {
  id: string;
  slug?: string;
  name: string;
  size: string;
  sku?: string;
  price: number;
  mrp?: number;
  qty: number;
  image?: string;
};

type PaymentMethod = "upi" | "credit_card" | "debit_card" | "cod";

type AddressForm = {
  fullName: string;
  mobile: string;
  email: string;
  pincode: string;
  address: string;
  city: string;
  state: string;
};

type SavedAddressRecord = {
  id: number;
  full_name: string;
  mobile: string;
  email: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  is_default?: boolean;
};

type ConfirmedOrder = {
  order_number: string;
  full_name: string;
  mobile: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  payment_label: string;
  status_label: string;
  status_note: string;
  grand_total: string | number;
  coupon_code?: string;
  coupon_discount?: string | number;
  wallet_amount?: string | number;
};

type CouponOption = {
  code: string;
  description: string;
  discount_type: "percent" | "flat";
  discount_value: string | number;
  min_order_amount: string | number;
  max_discount_amount: string | number | null;
};

type AppliedCoupon = {
  code: string;
  description: string;
  discount_amount: number;
};

type Props = {
  initialItems: CheckoutItem[];
  source: "buy-now" | "bag";
  onClose: () => void;
  onOrderComplete?: (orderId: string, source: "buy-now" | "bag") => void;
};

const ADDRESS_STORAGE_KEY = "fieldday:checkout-address";
const ADDRESS_BOOK_KEY = "fieldday:address-book";
const COD_FEE = 99;

const EMPTY_ADDRESS: AddressForm = {
  fullName: "",
  mobile: "",
  email: "",
  pincode: "",
  address: "",
  city: "",
  state: "",
};

const PAYMENT_OPTIONS: Array<{
  id: PaymentMethod;
  title: string;
  subtitle: string;
  badge?: string;
}> = [
  {
    id: "upi",
    title: "UPI",
    subtitle: "Google Pay, PhonePe, Paytm or any UPI ID",
    badge: "Recommended",
  },
  {
    id: "credit_card",
    title: "Credit Card",
    subtitle: "Visa, Mastercard, RuPay or American Express",
  },
  {
    id: "debit_card",
    title: "Debit Card",
    subtitle: "Visa, Mastercard or RuPay debit cards",
  },
  {
    id: "cod",
    title: "Cash on Delivery",
    subtitle: `Pay when delivered (₹${COD_FEE} handling fee applies)`,
  },
];

function formatInr(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(amount).replace(/\.00$/, "");
}

function readSavedAddress(): AddressForm {
  try {
    const raw = localStorage.getItem(ADDRESS_STORAGE_KEY);
    if (!raw) return EMPTY_ADDRESS;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) return EMPTY_ADDRESS;
    const record = parsed as Record<string, unknown>;
    return {
      fullName: typeof record.fullName === "string" ? record.fullName : "",
      mobile: typeof record.mobile === "string" ? record.mobile : "",
      email: typeof record.email === "string" ? record.email : "",
      pincode: typeof record.pincode === "string" ? record.pincode : "",
      address: typeof record.address === "string" ? record.address : "",
      city: typeof record.city === "string" ? record.city : "",
      state: typeof record.state === "string" ? record.state : "",
    };
  } catch {
    return EMPTY_ADDRESS;
  }
}

async function getBrowserEmail(): Promise<string> {
  try {
    if (!("credentials" in navigator) || !("PasswordCredential" in window)) return "";
    const cred = await navigator.credentials.get({ password: true, mediation: "optional" } as CredentialRequestOptions);
    const id = cred && "id" in cred ? String((cred as { id: string }).id) : "";
    return /^\S+@\S+\.\S+$/.test(id) ? id : "";
  } catch {
    return "";
  }
}

export function CheckoutModal({ initialItems, source, onClose, onOrderComplete }: Props) {
  const [items, setItems] = useState<CheckoutItem[]>(initialItems);
  const [step, setStep] = useState<"login" | "address" | "payment" | "confirmed">("address");
  // Checked when the checkout opens: guests log in first, signed-in users skip to the address.
  const [authState, setAuthState] = useState<"checking" | "guest" | "user">("checking");
  const [needsLogin, setNeedsLogin] = useState(false);
  const [loginMobile, setLoginMobile] = useState("");
  const [address, setAddress] = useState<AddressForm>(() => readSavedAddress());
  const [formError, setFormError] = useState("");
  const [pincodeStatus, setPincodeStatus] = useState("");
  const [checkingPincode, setCheckingPincode] = useState(false);
  const [locating, setLocating] = useState(false);
  const [locationMessage, setLocationMessage] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("upi");
  const [upiId, setUpiId] = useState("");
  const [placingOrder, setPlacingOrder] = useState(false);
  const [orderError, setOrderError] = useState("");
  const [otpStep, setOtpStep] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [otpSending, setOtpSending] = useState(false);
  const [otpNotice, setOtpNotice] = useState("");
  const [orderId, setOrderId] = useState("");
  const [confirmedOrder, setConfirmedOrder] = useState<ConfirmedOrder | null>(null);
  const [savedAddresses, setSavedAddresses] = useState<SavedAddressRecord[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<number | null>(null);
  const [availableCoupons, setAvailableCoupons] = useState<CouponOption[]>([]);
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<AppliedCoupon | null>(null);
  const [couponApplying, setCouponApplying] = useState(false);
  const [couponError, setCouponError] = useState("");
  const [walletBalance, setWalletBalance] = useState(0);
  const [useWallet, setUseWallet] = useState(false);
  const emailInputRef = useRef<HTMLInputElement | null>(null);
  const autoLocatedRef = useRef(false);
  const emailValueRef = useRef("");

  useEffect(() => {
    let active = true;
    void ensureValidAccessToken().then((token) => {
      if (!active) return;
      setAuthState(token ? "user" : "guest");
      if (!token) {
        setNeedsLogin(true);
        setStep("login");
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    emailValueRef.current = address.email;
  }, [address.email]);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const lenis = (window as unknown as { __lenis?: { stop: () => void; start: () => void } }).__lenis;
    lenis?.stop();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      lenis?.start();
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [onClose]);

  const subtotal = useMemo(
    () => items.reduce((sum, item) => sum + item.price * item.qty, 0),
    [items],
  );

  const totals = useMemo(() => {
    const mrpTotal = items.reduce(
      (sum, item) => sum + Math.max(item.mrp ?? item.price, item.price) * item.qty,
      0,
    );
    const discount = Math.max(0, mrpTotal - subtotal);
    const couponDiscount = appliedCoupon ? Math.min(appliedCoupon.discount_amount, subtotal) : 0;
    const codFee = paymentMethod === "cod" ? COD_FEE : 0;
    const payableBeforeWallet = Math.max(0, subtotal - couponDiscount + codFee);
    const walletUsed = useWallet && walletBalance > 0
      ? Math.min(walletBalance, payableBeforeWallet)
      : 0;
    const grandTotal = Math.max(0, payableBeforeWallet - walletUsed);
    const qtyCount = items.reduce((sum, item) => sum + item.qty, 0);
    return { subtotal, mrpTotal, discount, couponDiscount, walletUsed, codFee, grandTotal, qtyCount };
  }, [items, subtotal, paymentMethod, appliedCoupon, useWallet, walletBalance]);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const token = await ensureValidAccessToken();
        if (!active || !token) return;
        const res = await fetch("/api/wallet", {
          cache: "no-store",
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) return;
        const data: unknown = await res.json();
        if (!active || typeof data !== "object" || data === null) return;
        const bal = Number((data as Record<string, unknown>).balance ?? 0);
        if (Number.isFinite(bal) && bal > 0) {
          setWalletBalance(bal);
        }
      } catch {
        // Ignore wallet fetch errors.
      }
    })();
    return () => {
      active = false;
    };
  }, [authState]);

  useEffect(() => {
    let active = true;
    void fetch("/api/coupons", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : []))
      .then((data: unknown) => {
        if (!active || !Array.isArray(data)) return;
        setAvailableCoupons(data as CouponOption[]);
      })
      .catch(() => {
        // Ignore coupon list fetch errors.
      });
    return () => {
      active = false;
    };
  }, []);

  const applyCouponCode = async (rawCode: string, currentSubtotal: number) => {
    const code = rawCode.trim().toUpperCase();
    if (!code) {
      setCouponError("Please enter a coupon code.");
      return;
    }
    setCouponApplying(true);
    setCouponError("");
    try {
      const response = await fetch("/api/coupons/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, subtotal: currentSubtotal }),
      });
      const data: unknown = await response.json();
      if (!response.ok) {
        const msg =
          typeof data === "object" && data !== null && "detail" in data
            ? String((data as Record<string, unknown>).detail ?? "Invalid coupon code.")
            : "Invalid coupon code.";
        setAppliedCoupon(null);
        setCouponError(msg);
        return;
      }
      const record = data as Record<string, unknown>;
      const discountAmount = Number(record.discount_amount ?? 0);
      setAppliedCoupon({
        code: typeof record.code === "string" ? record.code : code,
        description: typeof record.description === "string" ? record.description : "",
        discount_amount: Number.isFinite(discountAmount) ? discountAmount : 0,
      });
      setCouponInput(typeof record.code === "string" ? record.code : code);
      setCouponError("");
    } catch {
      setCouponError("Unable to apply coupon right now.");
    } finally {
      setCouponApplying(false);
    }
  };

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null);
    setCouponInput("");
    setCouponError("");
  };

  useEffect(() => {
    if (!appliedCoupon) return;
    let active = true;
    void fetch("/api/coupons/apply", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: appliedCoupon.code, subtotal }),
    })
      .then(async (res) => {
        const data: unknown = await res.json();
        if (!active) return;
        if (!res.ok) {
          const msg =
            typeof data === "object" && data !== null && "detail" in data
              ? String((data as Record<string, unknown>).detail ?? "Coupon removed.")
              : "Coupon removed.";
          setAppliedCoupon(null);
          setCouponError(msg);
          return;
        }
        const record = data as Record<string, unknown>;
        const nextDiscount = Number(record.discount_amount ?? 0);
        if (Number.isFinite(nextDiscount) && nextDiscount !== appliedCoupon.discount_amount) {
          setAppliedCoupon((prev) => (prev ? { ...prev, discount_amount: nextDiscount } : null));
        }
      })
      .catch(() => {
        // Keep current coupon state on transient network failure.
      });
    return () => {
      active = false;
    };
    // Re-validate only when subtotal changes while a coupon is applied.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subtotal]);

  const updateQty = (index: number, nextQty: number) => {
    setItems((current) => {
      if (nextQty <= 0) {
        if (current.length <= 1) return current;
        return current.filter((_, i) => i !== index);
      }
      return current.map((item, i) => (i === index ? { ...item, qty: nextQty } : item));
    });
  };

  const checkPincode = async (pin: string) => {
    if (!/^[1-9]\d{5}$/.test(pin)) {
      setPincodeStatus("");
      return;
    }
    setCheckingPincode(true);
    try {
      const response = await fetch(`/api/check-pincode?pincode=${encodeURIComponent(pin)}`);
      const data: unknown = await response.json();
      if (response.ok && typeof data === "object" && data !== null) {
        const record = data as Record<string, unknown>;
        const msg = typeof record.delivery_message === "string" ? record.delivery_message : "";
        const detectedCity = typeof record.city === "string" ? record.city.trim() : "";
        const detectedState = typeof record.state === "string" ? record.state.trim() : "";
        const area = typeof record.area === "string" ? record.area.trim() : "";
        if (detectedCity || detectedState) {
          setAddress((current) => ({
            ...current,
            city: detectedCity || current.city,
            state: detectedState || current.state,
          }));
        }
        const locationLabel = [area, detectedCity, detectedState].filter(Boolean).join(", ");
        setPincodeStatus(
          [msg, locationLabel ? `(${locationLabel})` : ""].filter(Boolean).join(" "),
        );
      } else {
        setPincodeStatus("");
      }
    } catch {
      setPincodeStatus("");
    } finally {
      setCheckingPincode(false);
    }
  };

  const fetchProfileDetails = async (): Promise<Partial<AddressForm> | null> => {
    const token = (() => {
      try {
        return localStorage.getItem("access");
      } catch {
        return null;
      }
    })();
    if (!token) return null;
    try {
      const res = await fetch(`${AUTH_API_BASE_URL}/profile/`, {
        headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      });
      if (!res.ok) return null;
      const data: unknown = await res.json();
      if (typeof data !== "object" || data === null) return null;
      const record = data as Record<string, unknown>;
      const profileData = typeof record.data === "object" && record.data !== null
        ? (record.data as Record<string, unknown>)
        : record;
      const first = typeof profileData.first_name === "string" ? profileData.first_name.trim() : "";
      const last = typeof profileData.last_name === "string" ? profileData.last_name.trim() : "";
      const email = typeof profileData.email === "string" ? profileData.email.trim() : "";
      const mobileRaw = typeof profileData.mobile === "string" ? profileData.mobile.replace(/\D/g, "") : "";
      const mobile = mobileRaw.length > 10 ? mobileRaw.slice(-10) : mobileRaw;
      const fullName = [first, last].filter(Boolean).join(" ");
      return { fullName, email, mobile };
    } catch {
      return null;
    }
  };

  useEffect(() => {
    let active = true;
    void fetchProfileDetails().then((profile) => {
      if (!active || !profile) return;
      setAddress((current) => ({
        ...current,
        fullName: current.fullName || profile.fullName || "",
        email: current.email || profile.email || "",
        mobile: current.mobile || profile.mobile || "",
      }));
    });
    return () => {
      active = false;
    };
  }, [authState]);

  const runLocationLookup = (focusEmailIfEmpty: boolean) => {
    if (!navigator.geolocation) {
      setLocationMessage("Geolocation is not supported by your browser.");
      return;
    }
    setLocating(true);
    setLocationMessage("");
    setFormError("");

    const profilePromise = fetchProfileDetails();

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const { latitude, longitude } = position.coords;
          const [response, profile] = await Promise.all([
            fetch(
              `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(latitude)}&lon=${encodeURIComponent(longitude)}`,
              { headers: { Accept: "application/json" } },
            ),
            profilePromise,
          ]);
          if (!response.ok) {
            throw new Error("Could not resolve your address.");
          }
          const data: unknown = await response.json();
          const addr = typeof data === "object" && data !== null && "address" in data
            ? (data as { address?: Record<string, string> }).address ?? {}
            : {};

          const streetParts = [
            addr.house_number,
            addr.road,
            addr.neighbourhood ?? addr.suburb,
          ].filter(Boolean);
          const street = streetParts.join(", ")
            || (typeof data === "object" && data !== null && "display_name" in data
              ? String((data as Record<string, unknown>).display_name ?? "")
              : "");
          const city = addr.city ?? addr.town ?? addr.village ?? addr.county ?? "";
          const state = addr.state ?? "";
          const pin = (addr.postcode ?? "").replace(/\D/g, "").slice(0, 6);
          const saved = readSavedAddress();

          setAddress((current) => ({
            ...current,
            fullName: current.fullName || profile?.fullName || saved.fullName,
            mobile: current.mobile || profile?.mobile || saved.mobile,
            email: current.email || profile?.email || saved.email,
            address: street || current.address,
            city: city || current.city,
            state: state || current.state,
            pincode: pin.length === 6 ? pin : current.pincode,
          }));
          const emailReady = Boolean(profile?.email || saved.email || emailValueRef.current);
          setLocationMessage(
            emailReady
              ? "Location & email details filled."
              : "Location filled. Select your email from browser suggestions.",
          );
          if (pin.length === 6) {
            void checkPincode(pin);
          }
          if (!emailReady) {
            const browserEmail = await getBrowserEmail();
            if (browserEmail) {
              setAddress((current) => ({ ...current, email: current.email || browserEmail }));
              setLocationMessage("Location & browser email filled.");
            } else if (focusEmailIfEmpty) {
              emailInputRef.current?.focus();
            }
          }
        } catch {
          setLocationMessage("Unable to fetch address from location. Please enter manually.");
        } finally {
          setLocating(false);
        }
      },
      (error) => {
        setLocating(false);
        setLocationMessage(
          error.code === error.PERMISSION_DENIED
            ? "Location permission denied. Please allow access or enter address manually."
            : "Unable to get current location. Please enter address manually.",
        );
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const handleUseCurrentLocation = () => {
    runLocationLookup(true);
  };

  useEffect(() => {
    if (source !== "buy-now") return;
    const timer = window.setTimeout(() => {
      if (autoLocatedRef.current) return;
      autoLocatedRef.current = true;
      runLocationLookup(true);
    }, 0);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [source]);

  useEffect(() => {
    let active = true;
    const token = (() => {
      try {
        return localStorage.getItem("access");
      } catch {
        return null;
      }
    })();
    const savedMobile = readSavedAddress().mobile.trim();
    const url = token
      ? "/api/addresses"
      : /^[6-9]\d{9}$/.test(savedMobile)
        ? `/api/addresses?mobile=${encodeURIComponent(savedMobile)}`
        : "";
    if (!url) return;
    void fetch(url, {
      cache: "no-store",
      headers: token
        ? { Authorization: `Bearer ${token}`, Accept: "application/json" }
        : { Accept: "application/json" },
    })
      .then((res) => (res.ok ? res.json() : []))
      .then((data: unknown) => {
        if (!active || !Array.isArray(data)) return;
        setSavedAddresses(data as SavedAddressRecord[]);
      })
      .catch(() => {
        // Ignore address list errors.
      });
    return () => {
      active = false;
    };
  }, [authState]);

  const handleSelectSavedAddress = (saved: SavedAddressRecord) => {
    setSelectedAddressId(saved.id);
    setAddress({
      fullName: saved.full_name,
      mobile: saved.mobile,
      email: saved.email || "",
      address: saved.address,
      city: saved.city,
      state: saved.state || "",
      pincode: saved.pincode,
    });
    setFormError("");
    if (saved.pincode.length === 6) {
      void checkPincode(saved.pincode);
    }
  };

  const handleDeleteSavedAddress = async (id: number) => {
    const token = (() => {
      try {
        return localStorage.getItem("access");
      } catch {
        return null;
      }
    })();
    try {
      const res = await fetch(`/api/addresses/${encodeURIComponent(id)}`, {
        method: "DELETE",
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      if (res.ok) {
        setSavedAddresses((current) => current.filter((item) => item.id !== id));
        if (selectedAddressId === id) setSelectedAddressId(null);
      }
    } catch {
      // Ignore delete errors.
    }
  };

  const handleContinueToPayment = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!address.fullName.trim()) {
      setFormError("Please enter your full name.");
      return;
    }
    if (!/^[6-9]\d{9}$/.test(address.mobile.trim())) {
      setFormError("Please enter a valid 10-digit mobile number.");
      return;
    }
    if (!/^[1-9]\d{5}$/.test(address.pincode.trim())) {
      setFormError("Please enter a valid 6-digit PIN code.");
      return;
    }
    if (!address.address.trim() || !address.city.trim()) {
      setFormError("Please enter your street address and city.");
      return;
    }

    setFormError("");
    try {
      localStorage.setItem(ADDRESS_STORAGE_KEY, JSON.stringify(address));
      const bookRaw = localStorage.getItem(ADDRESS_BOOK_KEY);
      const book: Record<string, AddressForm> = bookRaw ? (JSON.parse(bookRaw) as Record<string, AddressForm>) : {};
      book[address.mobile.trim()] = address;
      localStorage.setItem(ADDRESS_BOOK_KEY, JSON.stringify(book));
    } catch {
      // Ignore storage errors.
    }
    const token = (() => {
      try {
        return localStorage.getItem("access");
      } catch {
        return null;
      }
    })();
    void fetch("/api/addresses", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({
        full_name: address.fullName.trim(),
        mobile: address.mobile.trim(),
        email: address.email.trim(),
        address: address.address.trim(),
        city: address.city.trim(),
        state: address.state.trim(),
        pincode: address.pincode.trim(),
      }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((saved: unknown) => {
        if (!saved || typeof saved !== "object" || !("id" in saved)) return;
        const record = saved as SavedAddressRecord;
        setSavedAddresses((current) => [
          record,
          ...current.filter((item) => item.id !== record.id),
        ]);
        setSelectedAddressId(record.id);
      })
      .catch(() => {
        // Non-blocking save; order placement will also save the address.
      });
    setStep("payment");
  };

  const submitOrderRequest = async (authToken: string) => {
    const response = await fetch("/api/orders", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        full_name: address.fullName.trim(),
        mobile: address.mobile.trim(),
        email: address.email.trim(),
        address: address.address.trim(),
        city: address.city.trim(),
        state: address.state.trim(),
        pincode: address.pincode.trim(),
        payment_method: paymentMethod,
        ...(appliedCoupon ? { coupon_code: appliedCoupon.code } : {}),
        ...(useWallet && walletBalance > 0 ? { use_wallet: true } : {}),
        items: items.map((item) => ({
          id: item.id,
          slug: item.slug,
          name: item.name,
          sku: item.sku,
          size: item.size,
          price: item.price,
          mrp: item.mrp,
          qty: item.qty,
          image: item.image,
        })),
      }),
    });
    const data: unknown = await response.json();
    if (!response.ok) {
      const msg = typeof data === "object" && data !== null && "detail" in data
        ? String((data as Record<string, unknown>).detail ?? "Unable to place order.")
        : "Unable to place order.";
      throw new Error(msg);
    }

    const serverOrderNumber = typeof data === "object" && data !== null && "order_number" in data
      ? String((data as Record<string, unknown>).order_number ?? "")
      : `FD-${Date.now().toString().slice(-6)}`;

    setOrderId(serverOrderNumber);
    if (typeof data === "object" && data !== null && "order_number" in data) {
      setConfirmedOrder(data as ConfirmedOrder);
    }
    setOtpStep(false);
    setStep("confirmed");
    onOrderComplete?.(serverOrderNumber, source);
  };

  const sendCheckoutOtp = async (mobile = address.mobile.trim()) => {
    setOtpSending(true);
    setOrderError("");
    setOtpNotice("");
    try {
      const res = await fetch(`${AUTH_API_BASE_URL}/send-otp/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mobile }),
      });
      const data: unknown = await res.json();
      if (!res.ok) {
        const msg = typeof data === "object" && data !== null && "message" in data
          ? String((data as Record<string, unknown>).message ?? "Unable to send OTP.")
          : "Unable to send OTP.";
        throw new Error(msg);
      }
      setOtpStep(true);
      setOtpNotice(`OTP sent to +91 ${mobile}. Enter the 6-digit code to continue.`);
    } catch (err) {
      setOrderError(err instanceof Error ? err.message : "Unable to send OTP.");
    } finally {
      setOtpSending(false);
    }
  };

  /** Verifies the code, stores the tokens and returns the access token. */
  const verifyOtp = async (mobile: string): Promise<string> => {
    const cleanOtp = otpCode.replace(/\D/g, "");
    if (!/^\d{6}$/.test(cleanOtp)) throw new Error("Please enter the 6-digit OTP.");
    const sessionKey = getClientSessionKey();
    const verifyRes = await fetch(`${AUTH_API_BASE_URL}/verify-otp/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mobile,
        otp: cleanOtp,
        ...(sessionKey ? { session_key: sessionKey } : {}),
      }),
    });
    const verifyData: unknown = await verifyRes.json();
    if (!verifyRes.ok || typeof verifyData !== "object" || verifyData === null) {
      const msg = typeof verifyData === "object" && verifyData !== null && "message" in verifyData
        ? String((verifyData as Record<string, unknown>).message ?? "Invalid OTP.")
        : "Invalid OTP.";
      throw new Error(msg);
    }
    const record = verifyData as { access?: string; refresh?: string };
    if (typeof record.access !== "string" || typeof record.refresh !== "string") {
      throw new Error("Login verification failed. Please try again.");
    }
    setAuthTokens(record.access, record.refresh);
    return record.access;
  };

  const handleVerifyOtpAndPlaceOrder = async () => {
    setPlacingOrder(true);
    setOrderError("");
    try {
      await submitOrderRequest(await verifyOtp(address.mobile.trim()));
    } catch (err) {
      setOrderError(err instanceof Error ? err.message : "Unable to verify OTP.");
    } finally {
      setPlacingOrder(false);
    }
  };

  const handleLogin = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!/^[6-9]\d{9}$/.test(loginMobile)) {
      setOrderError("Please enter a valid 10-digit mobile number.");
      return;
    }
    if (!otpStep) {
      await sendCheckoutOtp(loginMobile);
      return;
    }
    setPlacingOrder(true);
    setOrderError("");
    try {
      await verifyOtp(loginMobile);
      setAddress((current) => ({ ...current, mobile: current.mobile || loginMobile }));
      setAuthState("user");
      setOtpStep(false);
      setOtpCode("");
      setOtpNotice("");
      setStep("address");
    } catch (err) {
      setOrderError(err instanceof Error ? err.message : "Unable to verify OTP.");
    } finally {
      setPlacingOrder(false);
    }
  };

  const handlePlaceOrder = async () => {
    setOrderError("");
    const validToken = await ensureValidAccessToken();
    if (!validToken) {
      await sendCheckoutOtp();
      return;
    }

    setPlacingOrder(true);
    try {
      await submitOrderRequest(validToken);
    } catch (err) {
      setOrderError(err instanceof Error ? err.message : "Unable to place order right now.");
    } finally {
      setPlacingOrder(false);
    }
  };

  const selectedPayment = PAYMENT_OPTIONS.find((opt) => opt.id === paymentMethod) ?? PAYMENT_OPTIONS[0];

  return (
    <div
      className={styles.overlay}
      role="dialog"
      aria-modal="true"
      aria-labelledby="checkout-modal-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className={styles.modal}>
        <header className={styles.header}>
          <div className={styles.headerLeft}>
            <span className={styles.brand}>PACIFIC<i>.</i></span>
            <h2 id="checkout-modal-title">
              {step === "confirmed" ? "Order Confirmed" : "Express Checkout"}
            </h2>
          </div>
          {step !== "confirmed" && (
            <ol className={styles.steps} aria-label="Checkout progress">
              {needsLogin && (
                <li className={step === "login" ? styles.activeStep : styles.doneStep}>
                  <span>1</span> Login
                </li>
              )}
              <li className={step === "address" ? styles.activeStep : step === "payment" ? styles.doneStep : ""}>
                <span>{needsLogin ? 2 : 1}</span> Address
              </li>
              <li className={step === "payment" ? styles.activeStep : ""}>
                <span>{needsLogin ? 3 : 2}</span> Payment
              </li>
            </ol>
          )}
          <button
            type="button"
            className={styles.closeBtn}
            onClick={onClose}
            aria-label="Close checkout"
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none">
              <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
            </svg>
          </button>
        </header>

        {step === "confirmed" ? (
          <div className={styles.confirmBody}>
            <span className={styles.confirmIcon} aria-hidden="true">
              <svg viewBox="0 0 24 24" width="28" height="28" fill="none">
                <path d="m5 12.5 4.5 4.5L19 7.5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
            <h3>Thank you, {confirmedOrder?.full_name || address.fullName}!</h3>
            <p className={styles.orderId}>
              Order ID: <strong>{confirmedOrder?.order_number || orderId}</strong>
              {confirmedOrder?.status_label ? ` · ${confirmedOrder.status_label}` : ""}
            </p>
            <p className={styles.confirmNote}>
              {confirmedOrder?.status_note || "Your order has been saved dynamically in your account."}
              {" "}Static payment preview — no real charge was made.
            </p>
            <div className={styles.confirmCard}>
              <div>
                <strong>Deliver to</strong>
                <p>
                  {confirmedOrder?.address || address.address}, {confirmedOrder?.city || address.city}
                  {(confirmedOrder?.state || address.state) ? `, ${confirmedOrder?.state || address.state}` : ""} — {confirmedOrder?.pincode || address.pincode}
                </p>
                <p>Phone: +91 {confirmedOrder?.mobile || address.mobile}</p>
              </div>
              <div>
                <strong>Payment</strong>
                <p>
                  {confirmedOrder?.payment_label || selectedPayment.title} · {formatInr(Number(confirmedOrder?.grand_total ?? totals.grandTotal))}
                </p>
                {Number(confirmedOrder?.coupon_discount ?? totals.couponDiscount) > 0 && (
                  <p>
                    Coupon {confirmedOrder?.coupon_code || appliedCoupon?.code}: −{formatInr(Number(confirmedOrder?.coupon_discount ?? totals.couponDiscount))}
                  </p>
                )}
                {Number(confirmedOrder?.wallet_amount ?? totals.walletUsed) > 0 && (
                  <p>
                    Store Wallet Used: −{formatInr(Number(confirmedOrder?.wallet_amount ?? totals.walletUsed))}
                  </p>
                )}
              </div>
            </div>
            <div className={styles.confirmActions}>
              <Link href="/orders" className={styles.primaryBtn} onClick={onClose}>
                View Orders
              </Link>
              <button type="button" className={styles.secondaryBtn} onClick={onClose}>
                Continue Shopping
              </button>
            </div>
          </div>
        ) : (
          <div className={styles.body} data-step={step}>
            <section className={styles.mainCol}>
              {authState === "checking" ? (
                <p className={styles.pinNote} role="status">Checking your account…</p>
              ) : step === "login" ? (
                <form className={styles.form} onSubmit={handleLogin} noValidate>
                  <div className={styles.deliveryHead}>
                    <h3>Log in to continue</h3>
                  </div>
                  <p className={styles.pinNote}>Use your mobile number to see saved addresses, wallet and order history.</p>
                  <label>
                    <span>Mobile number *</span>
                    <input
                      type="tel"
                      autoComplete="tel-national"
                      inputMode="numeric"
                      maxLength={10}
                      value={loginMobile}
                      onChange={(e) => {
                        setLoginMobile(e.target.value.replace(/\D/g, "").slice(0, 10));
                        setOtpStep(false);
                        setOtpCode("");
                        setOrderError("");
                      }}
                      placeholder="10-digit mobile"
                    />
                  </label>
                  {otpStep && (
                    <>
                      <p className={styles.pinSuccess} role="status">{otpNotice}</p>
                      <label>
                        <span>OTP *</span>
                        <input
                          type="text"
                          inputMode="numeric"
                          autoComplete="one-time-code"
                          maxLength={6}
                          value={otpCode}
                          onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                          placeholder="Enter 6-digit OTP"
                        />
                      </label>
                    </>
                  )}
                  {orderError && <p className={styles.error} role="alert">{orderError}</p>}
                  <button type="submit" className={styles.primaryBtn} disabled={otpSending || placingOrder}>
                    {otpSending ? "Sending OTP…" : placingOrder ? "Verifying…" : otpStep ? "Verify & continue" : "Send OTP"}
                  </button>
                </form>
              ) : step === "address" ? (
                <form className={styles.form} onSubmit={handleContinueToPayment} autoComplete="on" noValidate>
                  <div className={styles.deliveryHead}>
                    <h3>Delivery details</h3>
                    <button
                      type="button"
                      className={styles.locationBtn}
                      onClick={handleUseCurrentLocation}
                      disabled={locating}
                    >
                      <svg aria-hidden="true" viewBox="0 0 24 24" width="14" height="14" fill="none">
                        <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="1.9" />
                        <path d="M12 2v3M12 19v3M2 12h3M19 12h3" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
                      </svg>
                      <span>{locating ? "Detecting…" : "Use current location"}</span>
                    </button>
                  </div>
                  {locationMessage && (
                    <p className={styles.locationNote} role="status">{locationMessage}</p>
                  )}
                  {savedAddresses.length > 0 && (
                    <div className={styles.savedAddresses}>
                      <span className={styles.savedLabel}>Saved addresses</span>
                      <div className={styles.savedList}>
                        {savedAddresses.map((saved) => {
                          const isSelected = selectedAddressId === saved.id;
                          return (
                            <div
                              key={saved.id}
                              className={`${styles.savedCard} ${isSelected ? styles.savedCardActive : ""}`}
                            >
                              <button
                                type="button"
                                className={styles.savedPickBtn}
                                onClick={() => handleSelectSavedAddress(saved)}
                              >
                                <strong>{saved.full_name}</strong>
                                <span>
                                  {saved.address}, {saved.city}
                                  {saved.state ? `, ${saved.state}` : ""} — {saved.pincode}
                                </span>
                                <small>+91 {saved.mobile}</small>
                              </button>
                              <button
                                type="button"
                                className={styles.savedDeleteBtn}
                                aria-label={`Delete saved address for ${saved.full_name}`}
                                onClick={() => void handleDeleteSavedAddress(saved.id)}
                              >
                                ×
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                  <div className={styles.row2}>
                    <label>
                      <span>Full name *</span>
                      <input
                        type="text"
                        name="name"
                        autoComplete="name"
                        value={address.fullName}
                        onChange={(e) => setAddress((a) => ({ ...a, fullName: e.target.value }))}
                        placeholder="e.g. Arun Kumar"
                      />
                    </label>
                    <label>
                      <span>Mobile number *</span>
                      <input
                        type="tel"
                        name="tel"
                        autoComplete="tel-national"
                        inputMode="numeric"
                        maxLength={10}
                        value={address.mobile}
                        onChange={(e) => {
                          const mobile = e.target.value.replace(/\D/g, "").slice(0, 10);
                          setAddress((a) => ({ ...a, mobile }));
                          if (mobile.length === 10) {
                            try {
                              const bookRaw = localStorage.getItem(ADDRESS_BOOK_KEY);
                              const book = bookRaw ? (JSON.parse(bookRaw) as Record<string, AddressForm>) : {};
                              const saved = book[mobile];
                              if (saved) {
                                setAddress((a) => ({
                                  ...a,
                                  ...saved,
                                  mobile,
                                }));
                                setLocationMessage("Saved address auto-filled for this mobile number.");
                                if (saved.pincode?.length === 6) void checkPincode(saved.pincode);
                              }
                            } catch {
                              // Ignore storage errors.
                            }
                          }
                        }}
                        placeholder="10-digit mobile"
                      />
                    </label>
                  </div>

                  <div className={styles.row2}>
                    <label>
                      <span>Email (optional)</span>
                      <input
                        ref={emailInputRef}
                        type="email"
                        name="email"
                        autoComplete="email"
                        value={address.email}
                        onChange={(e) => setAddress((a) => ({ ...a, email: e.target.value }))}
                        placeholder="you@example.com"
                      />
                    </label>
                    <label>
                      <span>PIN code *</span>
                      <input
                        type="text"
                        name="postal-code"
                        autoComplete="postal-code"
                        inputMode="numeric"
                        maxLength={6}
                        value={address.pincode}
                        onChange={(e) => {
                          const pin = e.target.value.replace(/\D/g, "").slice(0, 6);
                          setAddress((a) => ({ ...a, pincode: pin }));
                          if (pin.length === 6) void checkPincode(pin);
                          else setPincodeStatus("");
                        }}
                        placeholder="6-digit PIN"
                      />
                    </label>
                  </div>

                  {checkingPincode ? (
                    <p className={styles.pinNote}>Checking delivery date…</p>
                  ) : pincodeStatus ? (
                    <p className={styles.pinSuccess}>{pincodeStatus}</p>
                  ) : null}

                  <label>
                    <span>Street address / House no. *</span>
                    <textarea
                      name="street-address"
                      autoComplete="street-address"
                      rows={2}
                      value={address.address}
                      onChange={(e) => setAddress((a) => ({ ...a, address: e.target.value }))}
                      placeholder="Flat / House No., Street, Landmark"
                    />
                  </label>

                  <div className={styles.row2}>
                    <label>
                      <span>City *</span>
                      <input
                        type="text"
                        name="address-level2"
                        autoComplete="address-level2"
                        value={address.city}
                        onChange={(e) => setAddress((a) => ({ ...a, city: e.target.value }))}
                        placeholder="Chennai"
                      />
                    </label>
                    <label>
                      <span>State</span>
                      <input
                        type="text"
                        name="address-level1"
                        autoComplete="address-level1"
                        value={address.state}
                        onChange={(e) => setAddress((a) => ({ ...a, state: e.target.value }))}
                        placeholder="Tamil Nadu"
                      />
                    </label>
                  </div>

                  {formError && <p className={styles.error} role="alert">{formError}</p>}

                  <button type="submit" className={styles.primaryBtn}>
                    Continue to Payment · {formatInr(totals.grandTotal)}
                  </button>
                </form>
              ) : (
                <div className={styles.paymentSection}>
                  <div className={styles.addressPreview}>
                    <div>
                      <strong>Delivering to {address.fullName}</strong>
                      <p>
                        {address.address}, {address.city}
                        {address.state ? `, ${address.state}` : ""} — {address.pincode} · +91 {address.mobile}
                      </p>
                    </div>
                    <button type="button" onClick={() => setStep("address")}>Change</button>
                  </div>

                  <div className={styles.paymentHeading}>
                    <h3>Payment option</h3>
                    <span className={styles.staticTag}>Demo / Static</span>
                  </div>

                  <div className={styles.paymentList} role="radiogroup" aria-label="Payment method">
                    {PAYMENT_OPTIONS.map((option) => {
                      const active = paymentMethod === option.id;
                      return (
                        <button
                          key={option.id}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          className={`${styles.paymentCard} ${active ? styles.paymentCardActive : ""}`}
                          onClick={() => setPaymentMethod(option.id)}
                        >
                          <span className={styles.radioDot} aria-hidden="true" />
                          <span className={styles.paymentCopy}>
                            <strong>
                              {option.title}
                              {option.badge ? <em>{option.badge}</em> : null}
                            </strong>
                            <small>{option.subtitle}</small>
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {paymentMethod === "upi" && (
                    <label className={styles.upiField}>
                      <span>UPI ID (optional preview)</span>
                      <input
                        type="text"
                        value={upiId}
                        onChange={(e) => setUpiId(e.target.value)}
                        placeholder="example@upi"
                      />
                    </label>
                  )}

                  {(paymentMethod === "credit_card" || paymentMethod === "debit_card") && (
                    <p className={styles.pinNote}>Card details are entered on the secure payment page once the gateway is connected.</p>
                  )}

                  <p className={styles.staticNotice}>
                    Payment gateway is kept static for now. Clicking below saves your order dynamically in the database with no real charge.
                  </p>

                  {otpStep && (
                    <div
                      style={{
                        padding: "14px 16px",
                        borderRadius: 12,
                        border: "1px solid #d8d5cf",
                        background: "#faf9f6",
                        display: "flex",
                        flexDirection: "column",
                        gap: 10,
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                        <strong style={{ fontSize: 13.5, color: "#171717" }}>Verify mobile with OTP</strong>
                        <button
                          type="button"
                          disabled={otpSending}
                          onClick={() => void sendCheckoutOtp()}
                          style={{
                            background: "none",
                            border: 0,
                            padding: 0,
                            fontSize: 12,
                            fontWeight: 600,
                            color: "#a65308",
                            textDecoration: "underline",
                            cursor: "pointer",
                          }}
                        >
                          {otpSending ? "Sending…" : "Resend OTP"}
                        </button>
                      </div>
                      {otpNotice && (
                        <p style={{ margin: 0, fontSize: 12.5, color: "#15803d" }} role="status">
                          {otpNotice}
                        </p>
                      )}
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        autoComplete="one-time-code"
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                        placeholder="Enter 6-digit OTP"
                        aria-label="Enter 6-digit OTP"
                        style={{
                          padding: "10px 12px",
                          borderRadius: 10,
                          border: "1px solid #c9c5be",
                          fontSize: 16,
                          letterSpacing: "0.22em",
                          fontWeight: 700,
                          background: "#ffffff",
                        }}
                      />
                    </div>
                  )}

                  {orderError && <p className={styles.error} role="alert">{orderError}</p>}

                  <div className={styles.paymentActions}>
                    <button
                      type="button"
                      className={styles.secondaryBtn}
                      onClick={() => {
                        setOtpStep(false);
                        setStep("address");
                      }}
                      disabled={placingOrder || otpSending}
                    >
                      Back
                    </button>
                    {otpStep ? (
                      <button
                        type="button"
                        className={styles.primaryBtn}
                        onClick={() => void handleVerifyOtpAndPlaceOrder()}
                        disabled={placingOrder}
                      >
                        {placingOrder ? "Verifying & placing…" : `Verify OTP & Place Order · ${formatInr(totals.grandTotal)}`}
                      </button>
                    ) : (
                      <button
                        type="button"
                        className={styles.primaryBtn}
                        onClick={() => void handlePlaceOrder()}
                        disabled={placingOrder || otpSending}
                      >
                        {otpSending
                          ? "Sending OTP…"
                          : placingOrder
                            ? "Placing Order…"
                            : `${paymentMethod === "cod" ? "Place Order" : "Pay & Place Order"} · ${formatInr(totals.grandTotal)}`}
                      </button>
                    )}
                  </div>
                </div>
              )}
            </section>

            <aside className={styles.summaryCol} aria-label="Order summary">
              <h3>Order summary ({totals.qtyCount})</h3>
              <ul className={styles.itemList}>
                {items.map((item, idx) => (
                  <li key={`${item.id}-${item.size}-${idx}`} className={styles.itemRow}>
                    <div className={styles.itemThumb}>
                      {item.image ? (
                        <Image src={item.image} alt={item.name} fill sizes="64px" unoptimized />
                      ) : (
                        <span aria-hidden="true" />
                      )}
                    </div>
                    <div className={styles.itemInfo}>
                      <p className={styles.itemName}>{item.name}</p>
                      <p className={styles.itemMeta}>
                        {item.size ? `Size ${item.size}` : ""}
                        {item.size && item.sku ? " · " : ""}
                        {item.sku ?? ""}
                      </p>
                      <div className={styles.itemBottom}>
                        <div className={styles.miniQty}>
                          <button
                            type="button"
                            onClick={() => updateQty(idx, item.qty - 1)}
                            aria-label={`Decrease quantity for ${item.name}`}
                          >
                            −
                          </button>
                          <span>{item.qty}</span>
                          <button
                            type="button"
                            onClick={() => updateQty(idx, item.qty + 1)}
                            aria-label={`Increase quantity for ${item.name}`}
                          >
                            +
                          </button>
                        </div>
                        <div className={styles.itemPrices}>
                          {item.mrp && item.mrp > item.price && (
                            <s>{formatInr(item.mrp * item.qty)}</s>
                          )}
                          <strong>{formatInr(item.price * item.qty)}</strong>
                        </div>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>

              <div className={styles.couponBox}>
                <div className={styles.couponHeader}>
                  <span>Apply coupon</span>
                  {appliedCoupon && (
                    <button
                      type="button"
                      className={styles.couponRemoveLink}
                      onClick={handleRemoveCoupon}
                    >
                      Remove
                    </button>
                  )}
                </div>
                {appliedCoupon ? (
                  <div className={styles.couponApplied} role="status">
                    <div>
                      <strong>{appliedCoupon.code}</strong>
                      <span>
                        You save {formatInr(totals.couponDiscount)}
                        {appliedCoupon.description ? ` · ${appliedCoupon.description}` : ""}
                      </span>
                    </div>
                    <span className={styles.couponTick} aria-hidden="true">✓</span>
                  </div>
                ) : (
                  <form
                    className={styles.couponForm}
                    onSubmit={(e) => {
                      e.preventDefault();
                      void applyCouponCode(couponInput, totals.subtotal);
                    }}
                  >
                    <input
                      type="text"
                      value={couponInput}
                      onChange={(e) => {
                        setCouponInput(e.target.value.toUpperCase());
                        if (couponError) setCouponError("");
                      }}
                      placeholder="Enter coupon code"
                      aria-label="Coupon code"
                      autoCapitalize="characters"
                    />
                    <button type="submit" disabled={couponApplying}>
                      {couponApplying ? "Checking…" : "Apply"}
                    </button>
                  </form>
                )}
                {couponError && (
                  <p className={styles.couponError} role="alert">{couponError}</p>
                )}
                {!appliedCoupon && availableCoupons.length > 0 && (
                  <div className={styles.couponChips} aria-label="Available coupons">
                    {availableCoupons.map((coupon) => {
                      const minOrder = Number(coupon.min_order_amount ?? 0);
                      const eligible = totals.subtotal >= minOrder;
                      return (
                        <button
                          key={coupon.code}
                          type="button"
                          className={`${styles.couponChip} ${!eligible ? styles.couponChipDisabled : ""}`}
                          disabled={couponApplying}
                          onClick={() => {
                            setCouponInput(coupon.code);
                            void applyCouponCode(coupon.code, totals.subtotal);
                          }}
                          title={coupon.description}
                        >
                          <strong>{coupon.code}</strong>
                          <span>{coupon.description}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {walletBalance > 0 && (
                <label className={`${styles.walletBox} ${useWallet ? styles.walletBoxActive : ""}`}>
                  <input
                    type="checkbox"
                    checked={useWallet}
                    onChange={(e) => setUseWallet(e.target.checked)}
                  />
                  <div className={styles.walletCopy}>
                    <strong>Use Store Wallet</strong>
                    <span>Available balance: {formatInr(walletBalance)}</span>
                  </div>
                  <span className={styles.walletAmount}>
                    {useWallet ? `−${formatInr(totals.walletUsed)}` : formatInr(walletBalance)}
                  </span>
                </label>
              )}

              <dl className={styles.totals}>
                <div>
                  <dt>Total MRP</dt>
                  <dd>{formatInr(totals.mrpTotal)}</dd>
                </div>
                {totals.discount > 0 && (
                  <div className={styles.savingsRow}>
                    <dt>Discount</dt>
                    <dd>−{formatInr(totals.discount)}</dd>
                  </div>
                )}
                {totals.couponDiscount > 0 && appliedCoupon && (
                  <div className={styles.savingsRow}>
                    <dt>Coupon ({appliedCoupon.code})</dt>
                    <dd>−{formatInr(totals.couponDiscount)}</dd>
                  </div>
                )}
                {totals.walletUsed > 0 && (
                  <div className={styles.savingsRow}>
                    <dt>Store Wallet</dt>
                    <dd>−{formatInr(totals.walletUsed)}</dd>
                  </div>
                )}
                <div>
                  <dt>Shipping</dt>
                  <dd className={styles.freeText}>FREE</dd>
                </div>
                {totals.codFee > 0 && (
                  <div>
                    <dt>COD Handling Fee</dt>
                    <dd>{formatInr(totals.codFee)}</dd>
                  </div>
                )}
                <div className={styles.grandTotal}>
                  <dt>To Pay</dt>
                  <dd>{formatInr(totals.grandTotal)}</dd>
                </div>
              </dl>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}
