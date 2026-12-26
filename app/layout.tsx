import Link from "next/link";
import "./globals.css";
import type { ReactNode } from "react";
export const metadata = {title:"Twiggy Genie", description:"Order food with your dietary preferences."};
export default function Layout({children}:{children:ReactNode}) {
  return <html lang="en"><body><nav><Link href="/">Twiggy Genie</Link><Link href="/orders">Orders</Link><Link href="/settings">Settings</Link></nav>{children}</body></html>;
}
