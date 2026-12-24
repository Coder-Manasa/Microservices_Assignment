import { Route, ShieldCheck, FileScan, ArrowRight, CarFront } from 'lucide-react';
import { HERO_IMAGE, ROUTE_TEMPLATES } from '../lib/templates';
import { SafeImage } from './SafeImage';
import { MovingAmbientBackdrop, CompassOrbitGraphic } from './CockpitGraphics';

interface LandingViewProps {
  onSignIn: () => void;
  signingIn: boolean;
  error: string | null;
}

export function LandingView({ onSignIn, signingIn, error }: LandingViewProps) {
  return (
    <div className="min-h-screen text-[#C1FAE6] flex flex-col relative">
      <MovingAmbientBackdrop />
      <header className="sticky top-0 z-20 bg-cyber-header border-b">
        <div className="w-full max-w-[1360px] mx-auto px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <span className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
            <span className="w-9 h-9 rounded-full bg-mint-btn flex items-center justify-center shadow-[0_0_20px_-4px_rgba(0,254,180,0.5)]">
              <CarFront className="w-4 h-4 text-[#003825]" strokeWidth={2.2} />
            </span>
            <span className="font-display text-lg font-bold tracking-tight text-[#E6FFF4]">
              AutoCompanion
            </span>
          </span>
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#7FB6A4]">
            <a href="#features" className="hover:text-[#00FEB4] transition-colors whitespace-nowrap shrink-0">
              Features
            </a>
            <a href="#routes" className="hover:text-[#00FEB4] transition-colors whitespace-nowrap shrink-0">
              Sample Routes
            </a>
            <a href="#documents" className="hover:text-[#00FEB4] transition-colors whitespace-nowrap shrink-0">
              Document Vault
            </a>
          </nav>
          <button
            type="button"
            onClick={onSignIn}
            disabled={signingIn}
            className="px-5 py-2 text-xs font-semibold bg-mint-btn rounded-full disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 shadow-[0_6px_18px_-6px_rgba(0,254,180,0.45)]"
          >
            {signingIn ? 'Signing in...' : 'Sign In'}
          </button>
        </div>
      </header>

      <main className="relative z-10 flex-1 w-full max-w-[1360px] mx-auto px-6 lg:px-8 py-12 lg:py-16 space-y-16">
        {/* Cockpit Split Hero */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          <div className="lg:col-span-5 flex flex-col justify-center space-y-6 animate-card-enter">
            <h1 className="font-display text-4xl lg:text-5xl font-bold tracking-tight text-[#E6FFF4] leading-[1.08] [text-wrap:balance]">
              Every route planned,{' '}
              <span className="bg-gradient-to-r from-[#00FEB4] via-[#6CD3F7] to-[#00E29F] bg-clip-text text-transparent">
                every document ready.
              </span>
            </h1>
            <p className="text-base text-[#9bd1be] leading-relaxed max-w-[52ch]">
              AutoCompanion pairs AI-generated day-by-day road trip itineraries with a private vehicle and travel document vault that extracts dates and flags upcoming expiries.
            </p>
            <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-1">
              <button
                type="button"
                onClick={onSignIn}
                disabled={signingIn}
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 text-sm font-semibold bg-mint-btn rounded-full disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 shadow-[0_10px_28px_-8px_rgba(0,254,180,0.45)]"
              >
                <span>{signingIn ? 'Connecting account...' : 'Continue with Google'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
            {error && (
              <p className="text-sm text-[#FFEFEF] bg-grad-rose border border-[#FF8890]/40 rounded-xl px-4 py-2.5">
                {error}
              </p>
            )}
          </div>

          <div className="lg:col-span-7 relative rounded-2xl overflow-hidden border border-[#185142] min-h-[300px] lg:min-h-[420px] card-3d animate-card-enter stagger-2">
            <SafeImage
              src={HERO_IMAGE}
              alt="Modern electric SUV driving along a scenic mountain highway at golden hour"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#00110C] via-[#00110C]/35 to-transparent" />
            {/* Animated cockpit SVG route graph overlay */}
            <svg
              aria-hidden="true"
              viewBox="0 0 320 120"
              className="absolute top-6 right-6 w-56 h-24 animate-float-slow pointer-events-none"
              fill="none"
            >
              <defs>
                <linearGradient id="landingRouteGrad" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#00FEB4" />
                  <stop offset="55%" stopColor="#6CD3F7" />
                  <stop offset="100%" stopColor="#FF8890" />
                </linearGradient>
              </defs>
              <path
                d="M18 96 C 90 18, 195 102, 302 24"
                stroke="url(#landingRouteGrad)"
                strokeWidth="7"
                strokeLinecap="round"
                opacity="0.3"
              />
              <path
                id="landingRoutePath"
                d="M18 96 C 90 18, 195 102, 302 24"
                stroke="#00FEB4"
                strokeWidth="3"
                strokeLinecap="round"
                className="animate-route-flow"
              />
              {/* Traveling beacon dot along the curve */}
              <circle r="5" fill="#E6FFF4">
                <animateMotion dur="3.8s" repeatCount="indefinite" rotate="auto">
                  <mpath href="#landingRoutePath" />
                </animateMotion>
              </circle>
              <circle cx="18" cy="96" r="10" stroke="#00FEB4" strokeWidth="1.5" className="animate-ripple-expand" />
              <circle cx="18" cy="96" r="6" fill="#00FEB4" stroke="#00110C" strokeWidth="2.5" />
              <circle cx="158" cy="60" r="5" fill="#FF8890" stroke="#00110C" strokeWidth="2.5" />
              <circle cx="302" cy="24" r="10" stroke="#6CD3F7" strokeWidth="1.5" className="animate-ripple-expand" style={{ animationDelay: '-1.3s' }} />
              <circle cx="302" cy="24" r="6" fill="#6CD3F7" stroke="#00110C" strokeWidth="2.5" />
            </svg>
            <CompassOrbitGraphic className="absolute top-6 left-6 w-20 h-20 opacity-85 animate-float-gentle pointer-events-none hidden sm:block" />
            <div className="absolute bottom-6 left-6 right-6">
              <p className="text-xs font-medium text-[#00FEB4] tracking-wide">
                EV, Hybrid & Multi-Day Road Trips
              </p>
              <p className="font-display text-xl font-semibold text-[#E6FFF4] mt-1">
                Built around charging legs, budget tracking, and compliance checklists
              </p>
            </div>
          </div>
        </section>

        {/* Signature Gradient Bento Features */}
        <section id="features" className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-grad-emerald cockpit-shimmer rounded-2xl p-6 space-y-3 card-3d border border-[#00E29F]/25">
            <span className="w-11 h-11 rounded-full bg-mint-btn text-[#003825] flex items-center justify-center">
              <Route className="w-5 h-5" />
            </span>
            <h2 className="font-display text-lg font-semibold text-[#E6FFF4]">AI Itinerary Generator</h2>
            <p className="text-sm text-[#C8FFE1]/90 leading-relaxed">
              Generate day-by-day driving legs, EV charging or fuel stops, realistic budget splits, and tailored packing checklists in seconds.
            </p>
          </div>
          <div id="documents" className="bg-grad-cyan cockpit-shimmer rounded-2xl p-6 space-y-3 card-3d border border-[#6CD3F7]/25">
            <span className="w-11 h-11 rounded-full bg-[#6CD3F7] text-[#002430] flex items-center justify-center">
              <FileScan className="w-5 h-5" />
            </span>
            <h2 className="font-display text-lg font-semibold text-[#E6FFF4]">Smart Document Scanning</h2>
            <p className="text-sm text-[#E2F6FF]/90 leading-relaxed">
              Upload photos or PDFs of registrations, licenses, insurance policies, or bookings to extract key fields and expiry dates automatically.
            </p>
          </div>
          <div className="bg-grad-rose cockpit-shimmer rounded-2xl p-6 space-y-3 card-3d border border-[#FF8890]/25">
            <span className="w-11 h-11 rounded-full bg-[#FFEFEF] text-[#920028] flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </span>
            <h2 className="font-display text-lg font-semibold text-[#FFEFEF]">Private Cloud Vault</h2>
            <p className="text-sm text-[#FFEFEF]/90 leading-relaxed">
              Sign in securely with Google to save your itineraries and document metadata privately across desktop, tablet, and mobile devices.
            </p>
          </div>
        </section>

        {/* Sample Routes Gallery */}
        <section id="routes" className="space-y-5">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#E6FFF4]">
              Sample routes to launch from
            </h2>
            <p className="text-sm text-[#7FB6A4] mt-1">
              Sign in to customize any template with your own vehicle mode, dates, and budget.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {ROUTE_TEMPLATES.map((tpl) => (
              <div
                key={tpl.id}
                className="group bg-cyber-card border border-[#185142] rounded-2xl overflow-hidden flex flex-col card-3d"
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#001711]">
                  <SafeImage
                    src={tpl.image}
                    alt={tpl.title}
                    className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-300"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#00110C]/85 via-transparent to-transparent" />
                  <div className="absolute bottom-3 left-4 right-4 text-xs font-mono tabular-nums text-[#E6FFF4] flex items-center justify-between">
                    <span>{tpl.distance}</span>
                    <span>{tpl.daysLabel}</span>
                  </div>
                </div>
                <div className="p-5 flex-1 flex flex-col justify-between gap-2">
                  <div>
                    <h3 className="font-display text-base font-semibold text-[#E6FFF4]">{tpl.title}</h3>
                    <p className="text-sm text-[#7FB6A4] mt-1 leading-relaxed">{tpl.subtitle}</p>
                  </div>
                  <p className="text-xs font-semibold text-[#00E29F]">{tpl.draft.vehicleMode}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="w-full max-w-[1360px] mx-auto px-6 lg:px-8 py-6 border-t border-[#185142] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#7FB6A4]">
        <span className="font-semibold text-[#E6FFF4]">AutoCompanion</span>
        <span>Private trip planner & document manager</span>
      </footer>
    </div>
  );
}
