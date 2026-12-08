import Image from "next/image";
import Link from "next/link";

export function LandingFooter() {
  return (
    <footer className="landing-footer">
      <Link href="/" className="landing-wordmark">
        <Image src="/logo.svg" alt="" width={30} height={30} />
        <span>CodeOrbit</span>
      </Link>
      <span>Build with care. Move together.</span>
      <nav aria-label="Footer navigation">
        <Link href="#features">Features</Link>
        <Link href="/login">Sign in</Link>
        <Link href="/signup">Create an account</Link>
      </nav>
      <small>© 2026 CodeOrbit</small>
    </footer>
  );
}
