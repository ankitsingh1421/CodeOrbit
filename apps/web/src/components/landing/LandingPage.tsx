import { LandingFeatures } from "./LandingFeatures";
import { LandingFooter } from "./LandingFooter";
import { LandingHero } from "./LandingHero";
import { LandingShowcase } from "./LandingShowcase";

export function LandingPage() {
  return (
    <div className="landing-page">
      <LandingHero />
      <LandingShowcase />
      <LandingFeatures />
      <LandingFooter />
    </div>
  );
}
