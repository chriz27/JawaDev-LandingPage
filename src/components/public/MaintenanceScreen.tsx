import Image from "next/image";
import { ThemeToggle } from "@/components/ui/ThemeToggle";

interface MaintenanceScreenProps {
  siteName: string;
  logoUrl: string;
  message: string;
  contactEmail?: string;
  contactWhatsappUrl?: string;
  socialGithub?: string;
  socialInstagram?: string;
  socialX?: string;
  socialTelegram?: string;
}

export function MaintenanceScreen({
  siteName,
  logoUrl,
  message,
  contactEmail,
  contactWhatsappUrl,
  socialGithub,
  socialInstagram,
  socialX,
  socialTelegram,
}: MaintenanceScreenProps) {
  const email = contactEmail?.trim() || "";
  const primaryContactHref =
    contactWhatsappUrl?.trim() || (email ? `mailto:${email}` : "");

  const socialIcons = [
    {
      label: `GitHub ${siteName}`,
      href: socialGithub?.trim() || "",
      svg: (
        <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
          <path d="M12 .3a12 12 0 0 0-3.8 23.38c.6.12.82-.26.82-.57v-2.02c-3.34.72-4.04-1.61-4.04-1.61-.55-1.39-1.34-1.76-1.34-1.76-1.08-.74.08-.73.08-.73 1.2.09 1.84 1.24 1.84 1.24 1.07 1.83 2.8 1.3 3.49 1 .1-.78.42-1.3.76-1.6-2.66-.3-5.47-1.34-5.47-5.93 0-1.31.47-2.38 1.24-3.22-.13-.3-.54-1.52.12-3.17 0 0 1-.32 3.3 1.23a11.5 11.5 0 0 1 6 0c2.28-1.55 3.29-1.23 3.29-1.23.66 1.65.25 2.87.12 3.17.77.84 1.24 1.91 1.24 3.22 0 4.6-2.81 5.63-5.48 5.92.43.37.81 1.1.81 2.22v3.29c0 .31.22.7.83.57A12 12 0 0 0 12 .3Z" />
        </svg>
      ),
    },
    {
      label: `Instagram ${siteName}`,
      href: socialInstagram?.trim() || "",
      svg: (
        <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
          <path d="M7.8 2h8.4C19.4 2 22 4.6 22 7.8v8.4a5.8 5.8 0 0 1-5.8 5.8H7.8C4.6 22 2 19.4 2 16.2V7.8A5.8 5.8 0 0 1 7.8 2m-.2 2A3.6 3.6 0 0 0 4 7.6v8.8C4 18.39 5.61 20 7.6 20h8.8a3.6 3.6 0 0 0 3.6-3.6V7.6C20 5.61 18.39 4 16.4 4H7.6m9.65 1.5a1.25 1.25 0 0 1 1.25 1.25A1.25 1.25 0 0 1 17.25 8 1.25 1.25 0 0 1 16 6.75a1.25 1.25 0 0 1 1.25-1.25M12 7a5 5 0 0 1 5 5 5 5 0 0 1-5 5 5 5 0 0 1-5-5 5 5 0 0 1 5-5m0 2a3 3 0 0 0-3 3 3 3 0 0 0 3 3 3 3 0 0 0 3-3 3 3 0 0 0-3-3Z" />
        </svg>
      ),
    },
    {
      label: `X ${siteName}`,
      href: socialX?.trim() || "",
      svg: (
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 fill-current" aria-hidden="true">
          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231 5.45-6.231Zm-1.161 17.52h1.833L7.084 4.126H5.117L17.083 19.77Z" />
        </svg>
      ),
    },
    {
      label: `Telegram ${siteName}`,
      href: socialTelegram?.trim() || "",
      svg: (
        <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
          <path d="M9.78 18.65l.28-4.23 7.68-6.92c.34-.31-.07-.46-.52-.19L7.74 13.3 3.64 12c-.88-.25-.89-.86.2-1.3l15.97-6.16c.73-.33 1.43.18 1.15 1.3l-2.72 12.81c-.19.91-.74 1.13-1.5.71L12.6 16.3l-1.99 1.93c-.23.23-.42.42-.83.42Z" />
        </svg>
      ),
    },
  ].filter((item) => Boolean(item.href));

  return (
    <div className="flex min-h-screen flex-col bg-background text-on-background">
      {/* Minimal Header (Stitch jawadev_mode_maintenance) */}
      <header className="border-b border-outline-variant/70 bg-surface-card/90 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-outline-variant bg-white p-1">
              <Image
                src={logoUrl || "/images/brand/jawadev-logo.png"}
                alt={`Logo ${siteName}`}
                width={26}
                height={26}
                className="h-6 w-6 object-contain"
                priority
              />
            </span>
            <span className="font-heading text-base font-bold text-primary">
              {siteName}
            </span>
          </div>
          <ThemeToggle />
        </div>
      </header>

      {/* Main Split Content */}
      <main className="mx-auto flex w-full max-w-6xl flex-1 items-center px-4 py-12 sm:px-6">
        <div className="grid w-full grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Left Column: Maintenance Copy & Contacts */}
          <div className="space-y-5 lg:col-span-6">
            <div className="space-y-1.5">
              <p className="font-heading text-sm font-semibold tracking-widest text-on-surface-variant uppercase">
                WEBSITE
              </p>
              <h1 className="font-heading text-3xl font-bold tracking-tight text-primary sm:text-4xl lg:text-[42px] lg:leading-[1.12]">
                SEDANG MAINTENANCE!
              </h1>
            </div>

            <p className="max-w-lg text-sm leading-relaxed text-on-surface-variant sm:text-base">
              {message ||
                `Mohon maaf atas ketidaknyamanannya. Situs ${siteName} sedang dalam pemeliharaan rutin dan akan segera kembali aktif.`}
            </p>

            {primaryContactHref || email ? (
              <div className="flex flex-wrap items-center gap-3 pt-1">
                {primaryContactHref ? (
                  <a
                    href={primaryContactHref}
                    target={
                      primaryContactHref.startsWith("mailto:")
                        ? undefined
                        : "_blank"
                    }
                    rel={
                      primaryContactHref.startsWith("mailto:")
                        ? undefined
                        : "noopener noreferrer"
                    }
                    className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-on-primary transition-opacity hover:opacity-90"
                  >
                    <svg
                      className="h-4 w-4"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                    </svg>
                    <span>Hubungi Kami</span>
                  </a>
                ) : null}

                {email ? (
                  <a
                    href={`mailto:${email}`}
                    className="inline-flex items-center gap-2 rounded-full border border-outline-variant bg-surface-card px-5 py-2.5 text-sm font-semibold text-on-surface transition-colors hover:border-secondary hover:text-secondary"
                  >
                    <svg
                      className="h-4 w-4"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <rect x="2" y="4" width="20" height="16" rx="2" />
                      <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                    </svg>
                    <span>{email}</span>
                  </a>
                ) : null}
              </div>
            ) : null}

            {socialIcons.length > 0 ? (
              <div className="flex items-center gap-2.5 pt-1">
                {socialIcons.map((item) => (
                  <a
                    key={item.label}
                    href={item.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={item.label}
                    className="flex h-9 w-9 items-center justify-center rounded-full border border-outline-variant bg-surface-card text-on-surface-variant transition-colors hover:border-secondary hover:text-primary"
                  >
                    {item.svg}
                  </a>
                ))}
              </div>
            ) : null}
          </div>

          {/* Right Column: Under Maintenance Construction Illustration */}
          <div className="flex items-center justify-center lg:col-span-6">
            <svg
              viewBox="0 0 540 380"
              className="h-auto w-full max-w-lg"
              role="img"
              aria-label={`Ilustrasi ${siteName} sedang dalam pemeliharaan`}
            >
              {/* Ground Shadow */}
              <ellipse cx="275" cy="342" rx="225" ry="14" fill="#E9E7EB" />

              {/* Monitor Screen & Stand */}
              <polygon points="270,295 320,295 332,338 258,338" fill="#C5C6CF" />
              <rect x="242" y="334" width="106" height="8" rx="4" fill="#8C93A4" />
              <rect x="190" y="135" width="215" height="162" rx="16" fill="#0A1F44" />
              <rect x="200" y="145" width="195" height="132" rx="8" fill="#1B1B1E" />

              {/* Diagonal Warning Tape across Monitor */}
              <g>
                <polygon points="200,222 395,180 395,204 200,246" fill="#F59E0B" />
                <polygon points="200,250 395,236 395,258 200,272" fill="#D97706" />
                <path
                  d="M215,220 l14,22 M245,213 l14,22 M275,207 l14,22 M305,200 l14,22 M335,193 l14,22 M365,187 l14,22"
                  stroke="#1B1B1E"
                  strokeWidth="6"
                />
              </g>

              {/* Crane Arm */}
              <g
                stroke="#64748B"
                strokeWidth="6"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              >
                <line x1="505" y1="320" x2="385" y2="105" />
                <line x1="482" y1="334" x2="368" y2="122" />
                <line x1="490" y1="305" x2="466" y2="305" />
                <line x1="468" y1="265" x2="444" y2="265" />
                <line x1="446" y1="225" x2="422" y2="225" />
                <line x1="424" y1="185" x2="400" y2="185" />
                <line x1="402" y1="145" x2="380" y2="145" />
              </g>

              {/* Upper Crane Boom */}
              <polygon points="376,94 215,58 212,72 372,118" fill="#64748B" />
              <polygon points="376,94 215,58 228,74 358,108" fill="#94A3B8" />
              <circle cx="378" cy="108" r="18" fill="#475569" />
              <circle cx="214" cy="68" r="10" fill="#475569" />

              {/* Crane Hook & Cable */}
              <line x1="214" y1="78" x2="214" y2="112" stroke="#475569" strokeWidth="4" />
              <rect x="200" y="112" width="28" height="16" rx="4" fill="#64748B" />
              <path
                d="M214,128 v10 a7,7 0 1,1 -7,7"
                fill="none"
                stroke="#475569"
                strokeWidth="4"
                strokeLinecap="round"
              />

              {/* Hanging Diamond Maintenance Sign */}
              <g transform="translate(214 212) rotate(-14)">
                <rect
                  x="-54"
                  y="-54"
                  width="108"
                  height="108"
                  rx="14"
                  fill="#F59E0B"
                  stroke="#1B1B1E"
                  strokeWidth="3"
                />
                <rect
                  x="-47"
                  y="-47"
                  width="94"
                  height="94"
                  rx="10"
                  fill="none"
                  stroke="#1B1B1E"
                  strokeWidth="2"
                />
                <text
                  x="0"
                  y="-6"
                  textAnchor="middle"
                  fill="#1B1B1E"
                  fontWeight="700"
                  fontSize="16"
                >
                  UNDER
                </text>
                <text
                  x="0"
                  y="15"
                  textAnchor="middle"
                  fill="#1B1B1E"
                  fontWeight="700"
                  fontSize="12"
                >
                  MAINTENANCE
                </text>
              </g>

              {/* Road Barrier (Left) */}
              <g>
                <line x1="68" y1="262" x2="54" y2="338" stroke="#64748B" strokeWidth="9" strokeLinecap="round" />
                <line x1="68" y1="262" x2="82" y2="338" stroke="#64748B" strokeWidth="9" strokeLinecap="round" />
                <line x1="138" y1="262" x2="124" y2="338" stroke="#64748B" strokeWidth="9" strokeLinecap="round" />
                <line x1="138" y1="262" x2="152" y2="338" stroke="#64748B" strokeWidth="9" strokeLinecap="round" />
                <circle cx="68" cy="250" r="7" fill="#F59E0B" />
                <circle cx="138" cy="250" r="7" fill="#F59E0B" />
                <rect x="48" y="274" width="110" height="16" rx="3" fill="#1D63ED" />
                <rect x="48" y="302" width="110" height="16" rx="3" fill="#1D63ED" />
                <path
                  d="M62,274 l-10,16 M86,274 l-10,16 M110,274 l-10,16 M134,274 l-10,16"
                  stroke="#FFFFFF"
                  strokeWidth="7"
                />
                <path
                  d="M62,302 l-10,16 M86,302 l-10,16 M110,302 l-10,16 M134,302 l-10,16"
                  stroke="#FFFFFF"
                  strokeWidth="7"
                />
              </g>

              {/* Ladder */}
              <g stroke="#475569" strokeWidth="4" strokeLinecap="round">
                <line x1="335" y1="215" x2="358" y2="338" />
                <line x1="355" y1="215" x2="378" y2="338" />
                <line x1="338" y1="235" x2="358" y2="235" />
                <line x1="342" y1="255" x2="362" y2="255" />
                <line x1="346" y1="275" x2="366" y2="275" />
                <line x1="350" y1="295" x2="370" y2="295" />
                <line x1="354" y1="315" x2="374" y2="315" />
              </g>

              {/* Traffic Cone (Right) */}
              <g>
                <polygon points="442,275 456,275 470,336 428,336" fill="#F59E0B" />
                <polygon points="446,294 460,294 464,310 438,310" fill="#FFFFFF" />
                <rect x="420" y="335" width="58" height="7" rx="3" fill="#D97706" />
              </g>
            </svg>
          </div>
        </div>
      </main>

      {/* Minimal Footer */}
      <footer className="border-t border-outline-variant/70 bg-surface-low px-4 py-4 sm:px-6">
        <div className="mx-auto max-w-6xl text-xs text-on-surface-variant">
          © {new Date().getFullYear()} {siteName}
        </div>
      </footer>
    </div>
  );
}
