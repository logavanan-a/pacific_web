import Link from "next/link";
import { Breadcrumb } from "@/components/Breadcrumb";
import { Header } from "@/components/Header";
import { StoreProvider } from "@/components/Store";
import styles from "./customer-care.module.css";

const SUPPORT_OPTIONS = [
  {
    title: "Track an order",
    description: "Check the latest status of your delivery.",
    href: "https://bananaclub.clickpost.ai/en",
    external: true,
  },
  {
    title: "Returns & exchange",
    description: "Get help with a return or exchange.",
    href: "https://returns.logisy.tech/returns",
    external: true,
  },
  {
    title: "Chat on WhatsApp",
    description: "Message our customer care team.",
    href: "https://wa.me/919364098298",
    external: true,
  },
  {
    title: "Call customer care",
    description: "Speak with our support team.",
    href: "tel:+916363802383",
    external: false,
  },
];

export default function CustomerCarePage() {
  return (
    <StoreProvider>
      <Header />
      <main className={styles.page}>
        <Breadcrumb
          items={[
            { label: "Home", href: "/" },
            { label: "customer-care" },
          ]}
        />
        <section className={styles.support} aria-labelledby="support-title">
          <p className={styles.eyebrow}>HERE WHEN YOU NEED US</p>
          <h1 id="support-title">24x7 Customer Care Support</h1>
          <p className={styles.intro}>
            Choose a topic below and we’ll help you find the right next step.
          </p>
          <div className={styles.options} data-aos-stagger="80" data-aos-child="fade-up">
            {SUPPORT_OPTIONS.map((option) => (
              <a
                className={styles.option}
                href={option.href}
                key={option.title}
                rel={option.external ? "noreferrer" : undefined}
                target={option.external ? "_blank" : undefined}
              >
                <span>
                  <strong>{option.title}</strong>
                  <small>{option.description}</small>
                </span>
                <span className={styles.arrow} aria-hidden="true">↗</span>
              </a>
            ))}
          </div>
          <Link className={styles.backLink} href="/">Back to the store</Link>
        </section>
      </main>
    </StoreProvider>
  );
}
