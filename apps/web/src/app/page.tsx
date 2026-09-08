import Link from "next/link";

export default function HomePage() {
  return (
    <div className="flex flex-col items-start gap-8 py-16">
      <div className="max-w-2xl">
        <p className="mb-3 font-mono text-xs uppercase tracking-widest text-cyan">
          orbit init · orbit commit · orbit push
        </p>
        <h1 className="text-4xl font-semibold leading-tight text-ink sm:text-5xl">
          Version control,
          <br />
          built from first principles.
        </h1>
        <p className="mt-4 max-w-xl text-ink-muted">
          CodeOrbit is a Git-inspired version control engine and collaboration platform,
          implemented from scratch — content-addressed objects, a real three-way merge, and a
          custom remote protocol — so every layer can be explained, not just used.
        </p>
        <div className="mt-8 flex gap-3">
          <Link href="/register" className="btn-primary no-underline">
            Create an account
          </Link>
          <Link href="/login" className="btn-secondary no-underline">
            Log in
          </Link>
        </div>
      </div>

      <div className="orbit-track w-full max-w-2xl border-t border-border pt-8">
        <div className="orbit-node pb-6">
          <p className="font-mono text-xs text-ink-muted">01</p>
          <p className="text-ink">
            <code className="text-amber">orbit init &amp;&amp; orbit add . &amp;&amp; orbit commit</code>{" "}
            — hash, store, and snapshot your project locally.
          </p>
        </div>
        <div className="orbit-node pb-6">
          <p className="font-mono text-xs text-ink-muted">02</p>
          <p className="text-ink">
            <code className="text-amber">orbit push origin main</code> — only the objects the
            server is missing are ever sent over the wire.
          </p>
        </div>
        <div className="orbit-node">
          <p className="font-mono text-xs text-ink-muted">03</p>
          <p className="text-ink">Open a pull request, review, merge, and watch CI run.</p>
        </div>
      </div>
    </div>
  );
}
