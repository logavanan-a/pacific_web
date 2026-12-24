"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import styles from "./ShareModal.module.css";

type Props = {
  title: string;
  priceLabel: string;
  imageUrl?: string;
  url: string;
  onClose: () => void;
};

async function copyText(text: string): Promise<boolean> {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below.
    }
  }
  try {
    const input = document.createElement("textarea");
    input.value = text;
    input.style.position = "fixed";
    input.style.opacity = "0";
    document.body.appendChild(input);
    input.focus();
    input.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(input);
    return ok;
  } catch {
    return false;
  }
}

export function ShareModal({ title, priceLabel, imageUrl, url, onClose }: Props) {
  const [copied, setCopied] = useState(false);
  const [igNotice, setIgNotice] = useState(false);
  const canNativeShare = typeof navigator !== "undefined" && typeof navigator.share === "function";

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const shareMessage = priceLabel ? `${title} — ${priceLabel}\n${url}` : `${title}\n${url}`;
  const shortText = priceLabel ? `${title} — ${priceLabel}` : title;
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(shareMessage)}`;
  const linkedinUrl = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`;
  const smsUrl = `sms:?body=${encodeURIComponent(shareMessage)}`;
  const xUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(shortText)}&url=${encodeURIComponent(url)}`;
  const facebookUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`;
  const telegramUrl = `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(shortText)}`;
  const mailUrl = `mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(shareMessage)}`;

  const handleInstagramShare = async () => {
    const ok = await copyText(url);
    if (ok) {
      setCopied(true);
      setIgNotice(true);
      window.setTimeout(() => {
        setCopied(false);
        setIgNotice(false);
      }, 2800);
    }
    window.open("https://www.instagram.com/", "_blank", "noopener,noreferrer");
  };

  const handleCopy = async () => {
    const ok = await copyText(url);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleNativeShare = async () => {
    if (!navigator.share) return;
    try {
      await navigator.share({
        title,
        text: priceLabel ? `${title} — ${priceLabel}` : title,
        url,
      });
    } catch {
      // User dismissed share sheet.
    }
  };

  return (
    <div
      className={styles.backdrop}
      role="dialog"
      aria-modal="true"
      aria-label="Share product"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className={styles.modal}>
        <div className={styles.header}>
          <h2>Share this product</h2>
          <button type="button" className={styles.closeBtn} aria-label="Close share dialog" onClick={onClose}>
            ×
          </button>
        </div>

        <div className={styles.preview}>
          {imageUrl && (
            <div className={styles.thumb}>
              <Image src={imageUrl} alt={title} fill sizes="54px" unoptimized />
            </div>
          )}
          <div className={styles.previewMeta}>
            <p className={styles.previewTitle}>{title}</p>
            {priceLabel && <p className={styles.previewPrice}>{priceLabel}</p>}
          </div>
        </div>

        <div className={styles.body}>
          <div className={styles.copyRow}>
            <span className={styles.urlText} title={url}>{url}</span>
            <button
              type="button"
              className={`${styles.copyBtn} ${copied ? styles.copyBtnDone : ""}`}
              onClick={() => void handleCopy()}
            >
              {copied ? "Copied!" : "Copy link"}
            </button>
          </div>

          <div className={styles.channels}>
            <a href={whatsappUrl} target="_blank" rel="noreferrer" className={styles.channelLink}>
              <span className={`${styles.channelIcon} ${styles.wa}`} aria-hidden="true">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
                  <path d="M12.04 2a9.94 9.94 0 0 0-8.48 15.14L2 22l5-1.48A9.96 9.96 0 1 0 12.04 2Zm5.8 14.07c-.24.68-1.4 1.3-1.93 1.37-.5.07-1.13.1-1.82-.12a16.5 16.5 0 0 1-1.66-.62c-2.92-1.26-4.82-4.2-4.96-4.4-.15-.2-1.19-1.58-1.19-3.02s.75-2.14 1.02-2.43c.27-.29.59-.36.79-.36h.57c.18 0 .43-.07.67.51.24.59.84 2.04.91 2.19.07.15.12.32.02.51-.1.2-.15.32-.29.49-.15.17-.31.38-.44.51-.15.15-.3.3-.13.6.17.29.76 1.26 1.63 2.04 1.12 1 2.07 1.31 2.36 1.46.29.15.46.12.63-.07.17-.2.73-.85.93-1.14.2-.29.39-.24.66-.15.27.1 1.7.8 1.99.95.29.15.49.22.56.34.07.12.07.7-.17 1.38Z" />
                </svg>
              </span>
              WhatsApp
            </a>
            <button type="button" className={styles.channelLink} onClick={() => void handleInstagramShare()}>
              <span className={`${styles.channelIcon} ${styles.ig}`} aria-hidden="true">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="3" width="18" height="18" rx="5" />
                  <circle cx="12" cy="12" r="4" />
                  <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
                </svg>
              </span>
              Instagram
            </button>
            <a href={linkedinUrl} target="_blank" rel="noreferrer" className={styles.channelLink}>
              <span className={`${styles.channelIcon} ${styles.li}`} aria-hidden="true">
                <svg viewBox="0 0 24 24" width="17" height="17" fill="currentColor">
                  <path d="M6.94 8.5H3.56V19.5H6.94V8.5ZM5.25 3.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM20.44 13.02c0-3.17-1.69-4.65-3.95-4.65a3.4 3.4 0 0 0-3.09 1.7V8.5H10.03V19.5h3.37v-5.94c0-1.57.3-3.08 2.24-3.08 1.91 0 1.94 1.79 1.94 3.18v5.84h3.37l-.51-6.48Z" />
                </svg>
              </span>
              LinkedIn
            </a>
            <a href={smsUrl} className={styles.channelLink}>
              <span className={`${styles.channelIcon} ${styles.sms}`} aria-hidden="true">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2Z" />
                  <path d="M8 10h8M8 13h5" />
                </svg>
              </span>
              SMS
            </a>
            <a href={xUrl} target="_blank" rel="noreferrer" className={styles.channelLink}>
              <span className={`${styles.channelIcon} ${styles.x}`} aria-hidden="true">
                <svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor">
                  <path d="M18.9 2H22l-6.77 7.74L23.2 22h-6.24l-4.89-6.39L6.48 22H3.38l7.24-8.28L2.96 2h6.4l4.42 5.84L18.9 2Zm-1.1 18h1.72L8.42 3.9H6.57L17.8 20Z" />
                </svg>
              </span>
              X
            </a>
            <a href={facebookUrl} target="_blank" rel="noreferrer" className={styles.channelLink}>
              <span className={`${styles.channelIcon} ${styles.fb}`} aria-hidden="true">
                <svg viewBox="0 0 24 24" width="17" height="17" fill="currentColor">
                  <path d="M14 9h3V5.5h-3c-2.48 0-4.5 2.02-4.5 4.5v2H7v3.5h2.5V22H13v-6.5h3.2L17 12h-4v-2c0-.55.45-1 1-1Z" />
                </svg>
              </span>
              Facebook
            </a>
            <a href={telegramUrl} target="_blank" rel="noreferrer" className={styles.channelLink}>
              <span className={`${styles.channelIcon} ${styles.tg}`} aria-hidden="true">
                <svg viewBox="0 0 24 24" width="17" height="17" fill="currentColor">
                  <path d="M21.8 4.6 18.7 19.2c-.23 1.03-.85 1.28-1.72.8l-4.75-3.5-2.29 2.2c-.25.25-.46.46-.95.46l.34-4.83 8.8-7.95c.38-.34-.08-.53-.6-.19L6.66 13.06l-4.68-1.46c-1.02-.32-1.04-1.02.21-1.51L20.5 3.04c.85-.31 1.59.2 1.3 1.56Z" />
                </svg>
              </span>
              Telegram
            </a>
            <a href={mailUrl} className={styles.channelLink}>
              <span className={`${styles.channelIcon} ${styles.mail}`} aria-hidden="true">
                <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="5" width="18" height="14" rx="2" />
                  <path d="m3 7 9 6 9-6" />
                </svg>
              </span>
              Email
            </a>
          </div>
          {igNotice && (
            <p style={{ margin: 0, fontSize: 12.5, fontWeight: 600, color: "#15803d", textAlign: "center" }} role="status">
              Link copied! Paste it in Instagram to share.
            </p>
          )}

          {canNativeShare && (
            <button type="button" className={styles.nativeBtn} onClick={() => void handleNativeShare()}>
              More share options…
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
