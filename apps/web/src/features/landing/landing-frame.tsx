import { useEffect, useState, useRef, type ReactNode } from "react";
import { Link, useLocation } from "@tanstack/react-router";
import { buttonVariants } from "@newfront/ui/components/button";
import {
  CloseIcon,
  ListIcon,
  MoonIcon,
  SunIcon,
} from "@newfront/ui/components/icons";

import { themeColorScheme } from "@newfront/domain";
import { cn } from "@newfront/ui/lib/utils";
import { PlanarMark } from "@/components/planar-mark";
import { chooseTheme, useTheme } from "@/lib/theme";
import { Clock, Heading, Letter, useHands, Word } from "./letter";
import { footerColumns, publicNav } from "./public-data";
import "./landing.css";
import "./concept.css";
import "./letters-page.css";
import "./public-pages.css";

function Brand() {
  return (
    <Link to="/" className="landing-brand">
      <PlanarMark size={24} />
      Planar
    </Link>
  );
}

/** The page's one main action: into the app, or towards an account. */
export function Enter({ signedIn, size }: { signedIn: boolean; size?: "lg" }) {
  const className = buttonVariants({ size });
  return signedIn ? (
    <Link to="/dashboard" className={className}>
      Open app
    </Link>
  ) : (
    <Link to="/login" search={{ mode: "signup" }} className={className}>
      Create account
    </Link>
  );
}

function ThemeToggle() {
  const theme = useTheme();
  const dark = themeColorScheme(theme) === "dark";
  const next = dark ? "light" : "dark";
  return (
    <button
      type="button"
      className={buttonVariants({ variant: "ghost", size: "icon" })}
      aria-label={`Switch to ${next} theme`}
      title={`Switch to ${next} theme`}
      onClick={() => chooseTheme(next)}
    >
      {dark ? <SunIcon size={15} /> : <MoonIcon size={15} />}
    </button>
  );
}

/** The header, the footer and the edges every public page shares. */
export function LandingFrame({
  signedIn,
  className,
  links,
  children,
}: {
  signedIn: boolean;
  className?: string;
  /** Optional in-page jump links. When omitted, displays the site-wide public navigation. */
  links?: { id: string; label: string }[];
  children: ReactNode;
}) {
  const pathname = useLocation({ select: (location) => location.pathname });
  const menuToggle = useRef<HTMLButtonElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
        menuToggle.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [menuOpen]);

  return (
    <div className={cn("landing", className)}>
      <a href="#landing-content" className="skip-link">
        Skip to content
      </a>
      <header className="landing-header">
        <Brand />
        {links && links.length > 0 ? (
          <nav aria-label="Page" className="landing-links">
            {links.map(({ id, label }) => (
              <a
                key={id}
                href={"#" + id}
                className={buttonVariants({ variant: "ghost" })}
              >
                {label}
              </a>
            ))}
          </nav>
        ) : (
          <nav aria-label="Main" className="landing-links">
            {publicNav.map(({ to, label }) => (
              <Link
                key={to}
                to={to}
                className={buttonVariants({ variant: "ghost" })}
                data-active={pathname === to ? "true" : undefined}
              >
                {label}
              </Link>
            ))}
          </nav>
        )}
        <nav aria-label="Account" className="landing-account">
          <ThemeToggle />
          {!signedIn && (
            <Link
              to="/login"
              className={cn(
                buttonVariants({ variant: "ghost" }),
                "landing-signin-desktop",
              )}
            >
              Sign in
            </Link>
          )}
          <Enter signedIn={signedIn} />
          <button
            type="button"
            className={cn(
              buttonVariants({ variant: "ghost", size: "icon" }),
              "landing-menu-toggle",
            )}
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            ref={menuToggle}
            aria-expanded={menuOpen}
            aria-controls="public-mobile-nav"
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <CloseIcon size={16} /> : <ListIcon size={16} />}
          </button>
        </nav>
      </header>

      {menuOpen && (
        <nav
          id="public-mobile-nav"
          aria-label="Mobile"
          className="landing-mobile-nav"
        >
          <div className="landing-mobile-links">
            {publicNav.map(({ to, label }) => (
              <Link
                key={to}
                to={to}
                className="landing-mobile-link"
                data-active={pathname === to ? "true" : undefined}
                onClick={() => setMenuOpen(false)}
              >
                {label}
              </Link>
            ))}
            <Link
              to="/changelog"
              className="landing-mobile-link"
              data-active={pathname === "/changelog" ? "true" : undefined}
              onClick={() => setMenuOpen(false)}
            >
              Changelog
            </Link>
            <Link
              to="/contact"
              className="landing-mobile-link"
              data-active={pathname === "/contact" ? "true" : undefined}
              onClick={() => setMenuOpen(false)}
            >
              Contact
            </Link>
          </div>
          {!signedIn && (
            <div className="landing-mobile-actions">
              <Link
                to="/login"
                className={buttonVariants({ variant: "secondary", size: "lg" })}
                onClick={() => setMenuOpen(false)}
              >
                Sign in
              </Link>
            </div>
          )}
        </nav>
      )}

      <main id="landing-content" tabIndex={-1}>
        {children}
      </main>

      <footer className="landing-footer">
        <div className="landing-footer-top">
          <div className="landing-footer-brand">
            <Brand />
            <div className="landing-footer-meta">
              <span>Web & Android</span>
              <span aria-hidden="true">·</span>
              <Link to="/changelog">v1.0</Link>
            </div>
          </div>
          <div className="landing-footer-cols">
            {footerColumns.map((column) => (
              <div key={column.title}>
                <h3>{column.title}</h3>
                <ul>
                  {column.links.map((item) => (
                    <li key={item.label}>
                      <Link
                        to={item.to}
                        hash={"hash" in item ? item.hash : undefined}
                      >
                        {item.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
        <div className="landing-footer-bottom">
          <p>
            Sample figures shown for illustration. Biological age is an
            estimate, not a diagnosis. Food data from USDA and Open Food Facts.
          </p>
          <p className="landing-footer-copy">© 2026 Planar</p>
        </div>
      </footer>
    </div>
  );
}

export function StartToday({
  signedIn,
  children,
}: {
  signedIn: boolean;
  children?: ReactNode;
}) {
  const hands = useHands();
  return (
    <section className="letters-close">
      <Heading label="Start with today">
        Start with{" "}
        <Word>
          t
          <Letter form="o" color="yellow">
            <Clock {...hands} />
          </Letter>
          day
        </Word>
      </Heading>
      <div className="landing-actions">
        <Enter signedIn={signedIn} size="lg" />
        {children ?? (
          <p>
            Pick a habit, connect Google Health or explore with sample data.
          </p>
        )}
      </div>
    </section>
  );
}
