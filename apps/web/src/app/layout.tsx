import type { Metadata } from "next";
import "./globals.css";
import { SiteHeader } from "@/components/SiteHeader";
import { AuthProvider } from "@/lib/auth";

export const metadata: Metadata = {
  title: {
    default: "CodeOrbit — Build together",
    template: "%s · CodeOrbit",
  },
  description:
    "CodeOrbit brings your repositories, ideas, conversations, and workflows together in one home for developers.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <AuthProvider>
          <SiteHeader />
          <main className="main-wrap">{children}</main>
        </AuthProvider>
      </body>
    </html>
  );
}
