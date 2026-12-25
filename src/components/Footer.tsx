"use client";

import { useEffect, useState } from "react";
import { fetchMenuItems, filterMenuItemsByDisplay, type MenuItem } from "@/lib/menus";
import { BRAND } from "@/data/products";
import { SOCIAL_LINKS } from "@/data/socialLinks";
import { SocialIcon } from "@/components/SocialLinks";

function sentenceCase(value: string) {
  const lowercase = value.toLowerCase();
  return lowercase.charAt(0).toUpperCase() + lowercase.slice(1);
}

function FooterMenuLink({ item }: { item: MenuItem }) {
  const href = item.app_link?.trim();
  const label = sentenceCase(item.name);
  if (!href) return <span className="foot-link">{label}</span>;

  const external = /^https?:\/\//i.test(href);
  return (
    <a className="foot-link" href={href} target={external ? "_blank" : undefined} rel={external ? "noreferrer" : undefined}>
      {label}
    </a>
  );
}

export function Footer() {
  const [menus, setMenus] = useState<MenuItem[]>([]);

  useEffect(() => {
    let active = true;
    const loadMenus = async () => {
      try {
        const data = await fetchMenuItems();
        if (active) {
          setMenus(filterMenuItemsByDisplay(data, 2).filter((menu) => menu.slug !== "follow-us"));
        }
      } catch (error) {
        if (active) {
          console.error("Unable to load footer menus:", error);
        }
      }
    };

    void loadMenus();
    return () => {
      active = false;
    };
  }, []);

  return (
    <footer className="foot">
      <div className="foot-cols">
        <div>
          <p className="foot-brand">{BRAND.name}<i>.</i></p>
          <p>Heavyweight clothes for days off. Made for wherever the day takes you.</p>
        </div>
        {menus.map((menu) => (
          <nav key={menu.id} aria-label={menu.name}>
            <b>{menu.name}</b>
            {menu.slug === "visit-us" && (
              <p>Visit our store for an exclusive experience!</p>
            )}
            {(menu.sub_menus ?? []).map((item) => <FooterMenuLink key={item.id} item={item} />)}
          </nav>
        ))}
      </div>
      {/* phones: the floating social rail is hidden, so the links live here (same as the app's footer) */}
      <div className="foot-social">
        <b>Follow us</b>
        <div className="foot-social-row">
          {SOCIAL_LINKS.map((link) => (
            <a
              key={link.platform}
              className="social-item social-button"
              data-platform={link.platform}
              href={link.href}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Open ${link.name}`}
              title={link.name}
            >
              <SocialIcon platform={link.platform} />
            </a>
          ))}
        </div>
      </div>
      <p className="foot-mark" aria-hidden="true">PACIFIC</p>
      <p className="foot-small">© {BRAND.name}. Take the long way home.</p>
    </footer>
  );
}
