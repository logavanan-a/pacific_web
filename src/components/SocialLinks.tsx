import { SOCIAL_LINKS } from "@/data/socialLinks";

type SocialPlatform = (typeof SOCIAL_LINKS)[number]["platform"];

export function SocialIcon({ platform }: { platform: SocialPlatform }) {
  switch (platform) {
    case "instagram":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
          <circle cx="12" cy="12" r="4" />
          <circle className="social-icon-dot" cx="17.5" cy="6.8" r="1" />
        </svg>
      );
    case "linkedin":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4.5 8.8h3V19h-3zM6 4a1.75 1.75 0 1 0 0 3.5A1.75 1.75 0 0 0 6 4Zm4 4.8h2.9v1.4h.04c.4-.8 1.4-1.6 2.9-1.6 3.1 0 3.7 2 3.7 4.5V19h-3v-5c0-1.2-.02-2.8-1.7-2.8-1.7 0-2 1.3-2 2.7V19h-3z" />
        </svg>
      );
    case "facebook":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M13.7 21v-8h2.8l.4-3h-3.2V8.1c0-.9.3-1.6 1.7-1.6H17V3.8c-.7-.1-1.6-.2-2.7-.2-2.8 0-4.7 1.7-4.7 4.8V10H7v3h2.6v8z" />
        </svg>
      );
    case "youtube":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <rect x="3" y="5.5" width="18" height="13" rx="4" />
          <path className="social-icon-play" d="m10 9 5 3-5 3z" />
        </svg>
      );
    case "x":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M18.9 3h2.1l-7.4 8.5L22 21h-6.3l-5-6.5L5 21H2.9l7.9-9.1L2 3h6.5l4.5 6L18.9 3Zm-.7 16h1.2L7.9 4.9H6.6z" />
        </svg>
      );
  }
}

export function SocialLinks() {
  return (
    <nav className="social-rail" aria-label="Follow us">
      {SOCIAL_LINKS.map((link) => {
        const labelId = `social-label-${link.platform}`;

        return (
          <div
            className="social-item"
            data-platform={link.platform}
            key={link.platform}
          >
            <a
              aria-controls={labelId}
              aria-label={`Open ${link.name}`}
              className="social-button"
              href={link.href}
              rel="noopener noreferrer"
              target="_blank"
              title={link.name}
            >
              <SocialIcon platform={link.platform} />
            </a>
            <a
              className="social-label"
              href={link.href}
              id={labelId}
              rel="noopener noreferrer"
              target="_blank"
            >
              {link.name}
            </a>
          </div>
        );
      })}
    </nav>
  );
}
