import Link from "next/link";

export default function NotFound() {
  return (
    <section className="empty" style={{ paddingTop: 80, paddingBottom: 80 }}>
      <p className="eyebrow">404 · Off the map</p>
      <h1 style={{ fontSize: 32, marginBottom: 8 }}>This page isn’t in orbit.</h1>
      <p>It may have moved, or the link might not be quite right.</p>
      <Link href="/dashboard" className="btn btn-primary" style={{ marginTop: 10 }}>
        Go to your workspace
      </Link>
    </section>
  );
}
