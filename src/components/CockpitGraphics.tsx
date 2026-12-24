/**
 * Reusable animated SVG cockpit graphics using compositor-only transforms/opacity
 * and synchronized emerald/cyan/rose palette tokens.
 */

export function MovingAmbientBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none overflow-hidden z-0 no-print"
    >
      {/* Drifting emerald glow */}
      <div
        className="animate-aurora-drift absolute -top-28 -left-24 w-[440px] h-[440px] rounded-full opacity-25 blur-3xl"
        style={{
          background: 'radial-gradient(circle, rgba(0, 254, 180, 0.42) 0%, transparent 70%)',
        }}
      />
      {/* Drifting cyan glow */}
      <div
        className="animate-aurora-drift-alt absolute top-1/4 -right-28 w-[480px] h-[480px] rounded-full opacity-22 blur-3xl"
        style={{
          background: 'radial-gradient(circle, rgba(108, 211, 247, 0.36) 0%, transparent 70%)',
        }}
      />
      {/* Drifting rose glow */}
      <div
        className="animate-aurora-drift absolute -bottom-32 left-1/3 w-[420px] h-[420px] rounded-full opacity-18 blur-3xl"
        style={{
          background: 'radial-gradient(circle, rgba(185, 0, 53, 0.42) 0%, transparent 70%)',
          animationDelay: '-6s',
        }}
      />
      {/* Subtle drifting horizon streaks */}
      <div
        className="animate-streak-slide absolute top-[28%] left-0 w-72 h-px"
        style={{
          background: 'linear-gradient(90deg, transparent, rgba(0, 254, 180, 0.55), transparent)',
        }}
      />
      <div
        className="animate-streak-slide absolute top-[68%] left-0 w-64 h-px"
        style={{
          background: 'linear-gradient(90deg, transparent, rgba(108, 211, 247, 0.48), transparent)',
          animationDelay: '-4.8s',
        }}
      />
    </div>
  );
}

export function CompassOrbitGraphic({ className = 'w-28 h-28' }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 120" className={className} aria-hidden="true" fill="none">
      <circle cx="60" cy="60" r="52" stroke="#185142" strokeWidth="1.2" />
      <circle
        cx="60"
        cy="60"
        r="46"
        stroke="#00E29F"
        strokeWidth="1.5"
        strokeDasharray="6 8"
        className="animate-orbit-slow"
        opacity="0.8"
      />
      <circle
        cx="60"
        cy="60"
        r="34"
        stroke="#6CD3F7"
        strokeWidth="1.2"
        strokeDasharray="4 6"
        className="animate-orbit-reverse"
        opacity="0.7"
      />
      <circle
        cx="60"
        cy="60"
        r="20"
        stroke="#00FEB4"
        strokeWidth="1.2"
        className="animate-ripple-expand"
      />
      {/* Compass ticks */}
      <line x1="60" y1="6" x2="60" y2="15" stroke="#00FEB4" strokeWidth="2" strokeLinecap="round" />
      <line x1="60" y1="105" x2="60" y2="114" stroke="#7FB6A4" strokeWidth="1.5" strokeLinecap="round" />
      <line x1="6" y1="60" x2="15" y2="60" stroke="#7FB6A4" strokeWidth="1.5" strokeLinecap="round" />
      <line x1="105" y1="60" x2="114" y2="60" stroke="#7FB6A4" strokeWidth="1.5" strokeLinecap="round" />
      {/* Drifting compass needle */}
      <g className="animate-needle-swing">
        <polygon points="60,24 66,60 54,60" fill="#00FEB4" />
        <polygon points="60,96 66,60 54,60" fill="#FF8890" opacity="0.9" />
      </g>
      <circle cx="60" cy="60" r="5" fill="#001711" stroke="#E6FFF4" strokeWidth="2" />
    </svg>
  );
}

export function DocScannerLaserGraphic({
  className = 'w-24 h-20',
  active = false,
}: {
  className?: string;
  active?: boolean;
}) {
  return (
    <svg viewBox="0 0 96 76" className={className} aria-hidden="true" fill="none">
      {/* Subtle tilted back page */}
      <rect
        x="28"
        y="6"
        width="44"
        height="58"
        rx="6"
        fill="#00251C"
        stroke="#6CD3F7"
        strokeWidth="1.2"
        opacity="0.45"
        transform="rotate(6 50 35)"
      />
      {/* Main document card */}
      <rect
        x="22"
        y="8"
        width="46"
        height="58"
        rx="6"
        fill="#001711"
        stroke="#00FEB4"
        strokeWidth="1.5"
      />
      {/* Text wireframe lines */}
      <rect x="30" y="18" width="18" height="4" rx="2" fill="#00FEB4" opacity="0.7" />
      <rect x="30" y="28" width="30" height="3" rx="1.5" fill="#6CD3F7" opacity="0.55" />
      <rect x="30" y="36" width="26" height="3" rx="1.5" fill="#C1FAE6" opacity="0.4" />
      <rect x="30" y="44" width="30" height="3" rx="1.5" fill="#C1FAE6" opacity="0.4" />
      <rect x="30" y="52" width="16" height="4" rx="2" fill="#FF8890" opacity="0.75" />
      {/* Scanning corner brackets */}
      <path d="M12 18 V10 H20" stroke="#E6FFF4" strokeWidth="1.8" strokeLinecap="round" opacity="0.8" />
      <path d="M78 18 V10 H70" stroke="#E6FFF4" strokeWidth="1.8" strokeLinecap="round" opacity="0.8" />
      <path d="M12 56 V64 H20" stroke="#E6FFF4" strokeWidth="1.8" strokeLinecap="round" opacity="0.8" />
      <path d="M78 56 V64 H70" stroke="#E6FFF4" strokeWidth="1.8" strokeLinecap="round" opacity="0.8" />
      {/* Animated vertical laser beam */}
      <g
        className="animate-scan-laser"
        style={active ? { animationDuration: '1.25s' } : undefined}
      >
        <rect x="14" y="10" width="62" height="10" rx="2" fill="url(#docLaserGlow)" />
        <line
          x1="12"
          y1="14"
          x2="78"
          y2="14"
          stroke="#00FEB4"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      </g>
      <defs>
        <linearGradient id="docLaserGlow" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#00FEB4" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#00FEB4" stopOpacity="0" />
        </linearGradient>
      </defs>
    </svg>
  );
}

export function MaintenanceGearGraphic({ className = 'w-24 h-20' }: { className?: string }) {
  const largeTeeth = Array.from({ length: 8 }, (_, i) => i * 45);
  const smallTeeth = Array.from({ length: 6 }, (_, i) => i * 60);

  return (
    <svg viewBox="0 0 110 80" className={className} aria-hidden="true" fill="none">
      {/* Large emerald gear */}
      <g className="animate-gear-spin">
        {largeTeeth.map((deg) => (
          <rect
            key={deg}
            x="38"
            y="14"
            width="6"
            height="10"
            rx="1.5"
            fill="#00FEB4"
            transform={`rotate(${deg} 41 42)`}
          />
        ))}
        <circle cx="41" cy="42" r="21" stroke="#00FEB4" strokeWidth="4" fill="#001711" />
        <circle cx="41" cy="42" r="11" stroke="#6CD3F7" strokeWidth="1.5" strokeDasharray="3 4" />
        <circle cx="41" cy="42" r="5" fill="#00E29F" />
      </g>
      {/* Interlocking cyan/rose gear */}
      <g className="animate-gear-spin-reverse">
        {smallTeeth.map((deg) => (
          <rect
            key={deg}
            x="76"
            y="13"
            width="5"
            height="8"
            rx="1.5"
            fill="#6CD3F7"
            transform={`rotate(${deg} 78.5 31)`}
          />
        ))}
        <circle cx="78.5" cy="31" r="13" stroke="#6CD3F7" strokeWidth="3.5" fill="#001E17" />
        <circle cx="78.5" cy="31" r="4.5" fill="#FF8890" />
      </g>
      {/* Floating accent spark dot */}
      <circle cx="76" cy="60" r="3" fill="#FF8890" className="animate-ripple-expand" />
      <circle cx="76" cy="60" r="2.2" fill="#FFEFEF" />
    </svg>
  );
}

export function HighwayScannerGraphic({ className = 'w-28 h-20' }: { className?: string }) {
  return (
    <svg viewBox="0 0 112 80" className={className} aria-hidden="true" fill="none">
      <defs>
        <linearGradient id="radarCone" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#00FEB4" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#00FEB4" stopOpacity="0" />
        </linearGradient>
      </defs>
      <circle cx="56" cy="40" r="34" stroke="#E2F6FF" strokeWidth="0.9" opacity="0.28" />
      <circle cx="56" cy="40" r="24" stroke="#00FEB4" strokeWidth="0.9" strokeDasharray="3 5" opacity="0.48" />
      <circle cx="56" cy="40" r="13" stroke="#6CD3F7" strokeWidth="1" opacity="0.55" />
      <line x1="22" y1="40" x2="90" y2="40" stroke="#E2F6FF" strokeWidth="0.6" opacity="0.22" />
      <line x1="56" y1="6" x2="56" y2="74" stroke="#E2F6FF" strokeWidth="0.6" opacity="0.22" />
      {/* Rotating radar sweep */}
      <g className="animate-radar-sweep">
        <path d="M56 40 L56 6 A34 34 0 0 1 85 23 Z" fill="url(#radarCone)" />
        <line x1="56" y1="40" x2="56" y2="6" stroke="#00FEB4" strokeWidth="1.8" strokeLinecap="round" />
      </g>
      {/* Blip nodes */}
      <circle cx="42" cy="28" r="2.8" fill="#00FEB4" />
      <circle cx="72" cy="30" r="2.5" fill="#FF8890" />
      <circle cx="67" cy="54" r="2.8" fill="#E6FFF4" />
      <circle cx="56" cy="40" r="3.2" fill="#00FEB4" stroke="#001711" strokeWidth="1.5" />
    </svg>
  );
}

export function AlertRadarGraphic({ className = 'w-24 h-20' }: { className?: string }) {
  return (
    <svg viewBox="0 0 96 80" className={className} aria-hidden="true" fill="none">
      {/* Expanding sonar rings */}
      <circle cx="48" cy="40" r="16" stroke="#FFEFEF" strokeWidth="1.6" className="animate-ripple-expand" />
      <circle
        cx="48"
        cy="40"
        r="16"
        stroke="#FF8890"
        strokeWidth="1.4"
        className="animate-ripple-expand"
        style={{ animationDelay: '-1.3s' }}
      />
      <circle cx="48" cy="40" r="28" stroke="#FFEFEF" strokeWidth="0.8" strokeDasharray="4 6" opacity="0.35" className="animate-orbit-slow" />
      {/* Gentle swinging bell emblem */}
      <g className="animate-bell-swing">
        <path
          d="M48 22 C40 22 36 28 36 36 V44 L31 50 H65 L60 44 V36 C60 28 56 22 48 22 Z"
          fill="#FFEFEF"
        />
        <circle cx="48" cy="20" r="2.5" fill="#00FEB4" />
        <path d="M43 52 A5 5 0 0 0 53 52" fill="#00FEB4" />
      </g>
    </svg>
  );
}

export function TripsOrbitGraphic({ className = 'w-24 h-20' }: { className?: string }) {
  return (
    <svg viewBox="0 0 112 80" className={className} aria-hidden="true" fill="none">
      <circle cx="56" cy="40" r="26" stroke="#00E29F" strokeWidth="1.2" opacity="0.45" />
      <ellipse cx="56" cy="40" rx="44" ry="15" stroke="#6CD3F7" strokeWidth="1.4" strokeDasharray="5 6" className="animate-dash-travel" opacity="0.7" />
      <ellipse
        cx="56"
        cy="40"
        rx="40"
        ry="18"
        stroke="#00FEB4"
        strokeWidth="1.6"
        className="animate-orbit-slow"
        opacity="0.6"
      />
      <circle cx="56" cy="40" r="5" fill="#00FEB4" stroke="#001711" strokeWidth="2" />
      <circle cx="26" cy="30" r="3.5" fill="#FF8890" />
      <circle cx="88" cy="48" r="3.5" fill="#6CD3F7" />
    </svg>
  );
}

export function AssistantPulseRings({ className = 'w-20 h-20' }: { className?: string }) {
  return (
    <svg viewBox="0 0 80 80" className={className} aria-hidden="true" fill="none">
      <circle
        cx="40"
        cy="40"
        r="34"
        stroke="#00FEB4"
        strokeWidth="1.3"
        strokeDasharray="6 8"
        className="animate-orbit-slow"
        opacity="0.7"
      />
      <circle
        cx="40"
        cy="40"
        r="26"
        stroke="#6CD3F7"
        strokeWidth="1.4"
        strokeDasharray="10 6"
        className="animate-orbit-reverse"
        opacity="0.8"
      />
      <circle cx="40" cy="40" r="18" stroke="#FF8890" strokeWidth="1" className="animate-ripple-expand" />
      <rect x="27" y="34" width="4" height="12" rx="2" fill="#00E29F" className="wave-bar" style={{ animationDelay: '0s' }} />
      <rect x="34" y="27" width="4" height="26" rx="2" fill="#00FEB4" className="wave-bar" style={{ animationDelay: '0.2s' }} />
      <rect x="41" y="31" width="4" height="18" rx="2" fill="#6CD3F7" className="wave-bar" style={{ animationDelay: '0.4s' }} />
      <rect x="48" y="25" width="4" height="30" rx="2" fill="#FF8890" className="wave-bar" style={{ animationDelay: '0.15s' }} />
    </svg>
  );
}
