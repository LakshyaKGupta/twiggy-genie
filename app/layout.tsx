import Link from "next/link";
import "./globals.css";
import type { ReactNode } from "react";

export const metadata = {
  title: "Twiggy Genie · Your craving, understood",
  description: "Tell Genie what you're craving. Find dishes across six cities and review your order before confirming.",
};

export default function Layout({children}: {children: ReactNode}) {
  return <html lang="en"><body>
    <a className="skip-link" href="#main">Skip to content</a>
    <header className="site-header">
      <nav className="shell site-nav" aria-label="Main navigation">
        <Link className="wordmark" href="/" aria-label="Twiggy Genie homepage">
          <span aria-hidden="true" className="brand-mark">✦</span> twiggy<span className="wordmark-accent">genie.</span>
        </Link>
        <div className="nav-links">
          <Link href="/#how">How it works</Link>
          <Link href="/#cities">Cities</Link>
          <Link href="/orders">Orders</Link>
          <Link href="/settings">Settings</Link>
        </div>
        <Link className="pill nav-cta" href="/genie">Open Genie <span aria-hidden="true">↗</span></Link>
      </nav>
    </header>
    <div id="main">{children}</div>
  </body></html>;
}
