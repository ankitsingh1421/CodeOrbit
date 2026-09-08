import type { Config } from "tailwindcss";

/**
 * CodeOrbit design tokens.
 *
 * Deliberately not the "near-black + one neon accent" default: a warm
 * amber (the orbit's "sun" — primary actions, active states) paired with a
 * cool cyan (CI success, secondary emphasis) against a navy-not-black
 * background, so the palette has two anchors instead of one, and reads as
 * "mission control" rather than a generic dark-mode SaaS template.
 */
const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        bg: "#0B0E14",
        surface: "#131826",
        surface2: "#1B2233",
        border: "#2A3348",
        ink: "#E7EAF0",
        "ink-muted": "#8B93A7",
        amber: "#F5A623",
        cyan: "#4FD1C5",
        coral: "#F4645F",
      },
      fontFamily: {
        // NOTE: next/font/google (Space Grotesk / Inter / IBM Plex Mono)
        // requires fetching font files from fonts.googleapis.com, which
        // isn't reachable from this build sandbox. These stacks approximate
        // the intended geometric-display / clean-body / mono-for-code
        // pairing using fonts already present on most systems. Swapping
        // back to next/font/google (see the commented import in
        // layout.tsx's git history) works unchanged in a normal dev/deploy
        // environment with internet access — only this file's values
        // would need to point at the font's CSS variable instead.
        display: ["Century Gothic", "Futura", "system-ui", "sans-serif"],
        body: ["-apple-system", "Segoe UI", "system-ui", "sans-serif"],
        mono: ["ui-monospace", "SFMono-Regular", "Menlo", "Consolas", "monospace"],
      },
    },
  },
  plugins: [],
};
export default config;
