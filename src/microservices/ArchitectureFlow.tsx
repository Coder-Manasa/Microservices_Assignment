import type { MsFlowPulse, MsSnapshot } from './types';

interface Props {
  snapshot: MsSnapshot;
  activePulse: MsFlowPulse | null;
  onSelectNode: (target: 'services' | 'database' | 'events') => void;
}

function NodeIcon({ id, color }: { id: string; color: string }) {
  switch (id) {
    case 'client':
      return (
        <g stroke={color} strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <rect x="0" y="2" width="16" height="11" rx="2" />
          <line x1="5" y1="16" x2="11" y2="16" />
          <line x1="8" y1="13" x2="8" y2="16" />
        </g>
      );
    case 'gateway':
      return (
        <g stroke={color} strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M8 1 L14 4 V9 C14 12.5 11.4 14.9 8 16 C4.6 14.9 2 12.5 2 9 V4 Z" />
          <circle cx="8" cy="8.5" r="2" />
        </g>
      );
    case 'user':
      return (
        <g stroke={color} strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="8" cy="5.5" r="3" />
          <path d="M2.5 15 C2.5 11.8 5 10 8 10 C11 10 13.5 11.8 13.5 15" />
        </g>
      );
    case 'nats':
      return (
        <g stroke={color} strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <polygon points="9,1 3,9 8,9 7,15 13,7 8,7" />
        </g>
      );
    case 'notification':
      return (
        <g stroke={color} strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M8 2 C5.2 2 3.5 4 3.5 6.8 V10.5 L2 12.5 H14 L12.5 10.5 V6.8 C12.5 4 10.8 2 8 2 Z" />
          <path d="M6.5 14.5 C6.8 15.3 7.3 15.7 8 15.7 C8.7 15.7 9.2 15.3 9.5 14.5" />
        </g>
      );
    default:
      return (
        <g stroke={color} strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <ellipse cx="8" cy="4" rx="5.5" ry="2.2" />
          <path d="M2.5 4 V12 C2.5 13.2 5 14.2 8 14.2 C11 14.2 13.5 13.2 13.5 12 V4" />
          <path d="M2.5 8 C2.5 9.2 5 10.2 8 10.2 C11 10.2 13.5 9.2 13.5 8" />
        </g>
      );
  }
}

export function ArchitectureFlow({ snapshot, activePulse, onSelectNode }: Props) {
  const { services } = snapshot;

  const nodes = [
    {
      id: 'client',
      x: 20,
      y: 78,
      w: 120,
      h: 82,
      title: 'Client',
      subtitle: 'Browser · curl',
      accent: '#94A3B8',
      up: true,
      metric: 'HTTP JSON',
      target: 'overview' as const,
    },
    {
      id: 'gateway',
      x: 184,
      y: 78,
      w: 140,
      h: 82,
      title: 'API Gateway',
      subtitle: `Port :${services.apiGateway.port}`,
      accent: '#3B82F6',
      up: services.apiGateway.up,
      metric: 'Public entry',
      target: 'services' as const,
    },
    {
      id: 'user',
      x: 368,
      y: 78,
      w: 140,
      h: 82,
      title: 'User Service',
      subtitle: `Port :${services.userService.port}`,
      accent: '#3B82F6',
      up: services.userService.up,
      metric: `${snapshot.users.length} users`,
      target: 'services' as const,
    },
    {
      id: 'nats',
      x: 552,
      y: 78,
      w: 140,
      h: 82,
      title: 'NATS Broker',
      subtitle: `Port :${services.natsBroker.port}`,
      accent: '#10B981',
      up: services.natsBroker.up,
      metric:
        services.natsBroker.queuedCount > 0
          ? `${services.natsBroker.queuedCount} queued`
          : `${snapshot.events.length} events`,
      target: 'events' as const,
    },
    {
      id: 'notification',
      x: 736,
      y: 78,
      w: 152,
      h: 82,
      title: 'Notification Svc',
      subtitle: `Port :${services.notificationService.port}`,
      accent: '#10B981',
      up: services.notificationService.up,
      metric: services.notificationService.up ? 'Subscribed' : 'Paused',
      target: 'services' as const,
    },
    {
      id: 'db',
      x: 932,
      y: 78,
      w: 132,
      h: 82,
      title: 'PostgreSQL',
      subtitle: 'notifications_db',
      accent: '#10B981',
      up: services.postgres.up,
      metric: `${snapshot.notifications.length} rows`,
      target: 'database' as const,
    },
  ];

  const links = [
    {
      from: 140,
      to: 184,
      label: 'HTTP',
      color: '#3B82F6',
      async: false,
      active: activePulse?.phase === 'gateway_to_user' || activePulse?.phase === 'error_gateway',
      error: activePulse?.phase === 'error_gateway',
    },
    {
      from: 324,
      to: 368,
      label: 'REST',
      color: '#3B82F6',
      async: false,
      active: activePulse?.phase === 'gateway_to_user' || activePulse?.phase === 'error_gateway',
      error: activePulse?.phase === 'error_gateway' || !services.userService.up,
    },
    {
      from: 508,
      to: 552,
      label: 'user.created',
      color: '#10B981',
      async: true,
      active: activePulse?.phase === 'published_nats' || activePulse?.phase === 'queued',
      error: !services.natsBroker.up,
    },
    {
      from: 692,
      to: 736,
      label: 'subscribe',
      color: '#10B981',
      async: true,
      active: activePulse?.phase === 'notification_saved',
      error: !services.notificationService.up,
    },
    {
      from: 888,
      to: 932,
      label: 'Prisma',
      color: '#10B981',
      async: true,
      active: activePulse?.phase === 'notification_saved',
      error: false,
    },
  ];

  return (
    <div className="w-full overflow-x-auto">
      <svg
        viewBox="0 0 1084 242"
        className="w-full min-w-[820px] h-auto select-none"
        role="img"
        aria-label="Event-driven microservices architecture flow diagram"
      >
        <defs>
          <filter id="ms-glow-blue" x="-60%" y="-60%" width="220%" height="220%">
            <feGaussianBlur stdDeviation="3.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <filter id="ms-glow-emerald" x="-60%" y="-60%" width="220%" height="220%">
            <feGaussianBlur stdDeviation="3.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <marker id="ms-arr-slate" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
            <path d="M0,1.2 L7,4 L0,6.8 Z" fill="#475569" />
          </marker>
          <marker id="ms-arr-blue" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
            <path d="M0,1.2 L7,4 L0,6.8 Z" fill="#3B82F6" />
          </marker>
          <marker id="ms-arr-emerald" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
            <path d="M0,1.2 L7,4 L0,6.8 Z" fill="#10B981" />
          </marker>
          <marker id="ms-arr-red" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
            <path d="M0,1.2 L7,4 L0,6.8 Z" fill="#EF4444" />
          </marker>
        </defs>

        {/* Zone brackets */}
        <rect x="20" y="18" width="488" height="32" rx="6" fill="rgba(37,99,235,0.08)" stroke="rgba(59,130,246,0.22)" />
        <text x="264" y="38" textAnchor="middle" fill="#93C5FD" fontSize="11.5" fontWeight="500" fontFamily="DM Sans, sans-serif">
          Synchronous HTTP Request Path
        </text>

        <rect x="552" y="18" width="512" height="32" rx="6" fill="rgba(16,185,129,0.08)" stroke="rgba(16,185,129,0.22)" />
        <text x="808" y="38" textAnchor="middle" fill="#6EE7B7" fontSize="11.5" fontWeight="500" fontFamily="DM Sans, sans-serif">
          Asynchronous Event Choreography · NATS Pub/Sub
        </text>

        {/* Connectors */}
        {links.map((link, idx) => {
          const stroke = link.error ? '#EF4444' : link.active ? link.color : '#334155';
          const marker = link.error
            ? 'url(#ms-arr-red)'
            : link.active
              ? link.color === '#10B981'
                ? 'url(#ms-arr-emerald)'
                : 'url(#ms-arr-blue)'
              : 'url(#ms-arr-slate)';
          return (
            <g key={idx}>
              {/* Base conduit */}
              <line
                x1={link.from}
                y1={119}
                x2={link.to - 2}
                y2={119}
                stroke={stroke}
                strokeWidth={link.active ? 2.6 : 1.6}
                markerEnd={marker}
                style={{ transition: 'stroke 200ms ease, stroke-width 200ms ease' }}
              />
              {/* Ambient moving energy dashes on async NATS links */}
              {link.async && !link.error && (
                <line
                  x1={link.from}
                  y1={119}
                  x2={link.to - 4}
                  y2={119}
                  stroke={link.color}
                  strokeWidth={link.active ? 2.4 : 1.2}
                  strokeOpacity={link.active ? 0.95 : 0.42}
                  className="ms-flow-ambient"
                />
              )}
              <text
                x={(link.from + link.to) / 2}
                y={104}
                textAnchor="middle"
                fill={link.error ? '#FCA5A5' : link.active ? '#F1F5F9' : '#94A3B8'}
                fontSize="10"
                fontFamily="JetBrains Mono, monospace"
              >
                {link.label}
              </text>
              {link.active && !link.error && (
                <circle
                  r="4.5"
                  fill={link.color === '#10B981' ? '#34D399' : '#60A5FA'}
                  filter={link.color === '#10B981' ? 'url(#ms-glow-emerald)' : 'url(#ms-glow-blue)'}
                >
                  <animateMotion dur="0.52s" repeatCount="3" path={`M${link.from},119 L${link.to},119`} />
                </circle>
              )}
            </g>
          );
        })}

        {/* Lower DB anchors */}
        <line x1="438" y1="160" x2="438" y2="188" stroke="#334155" strokeWidth="1.2" strokeDasharray="3 3" />
        <rect x="378" y="188" width="120" height="36" rx="8" fill="#0B1324" stroke="#1E293B" />
        <text x="438" y="210" textAnchor="middle" fill="#94A3B8" fontSize="11" fontFamily="JetBrains Mono, monospace">
          users ({snapshot.users.length})
        </text>

        <line x1="998" y1="160" x2="998" y2="188" stroke="#334155" strokeWidth="1.2" strokeDasharray="3 3" />
        <rect x="928" y="188" width="140" height="36" rx="8" fill="#0B1324" stroke="#1E293B" />
        <text x="998" y="210" textAnchor="middle" fill="#6EE7B7" fontSize="11" fontFamily="JetBrains Mono, monospace">
          notifications ({snapshot.notifications.length})
        </text>

        {/* Nodes */}
        {nodes.map((n) => {
          const isClickable = n.target !== 'overview';
          const isHighlighted =
            (activePulse?.phase === 'gateway_to_user' && (n.id === 'gateway' || n.id === 'user')) ||
            ((activePulse?.phase === 'published_nats' || activePulse?.phase === 'queued') && n.id === 'nats') ||
            (activePulse?.phase === 'notification_saved' && (n.id === 'notification' || n.id === 'db'));

          const borderColor = !n.up
            ? '#EF4444'
            : isHighlighted
              ? n.accent
              : 'rgba(51, 65, 85, 0.9)';

          return (
            <g
              key={n.id}
              onClick={() => isClickable && onSelectNode(n.target as 'services' | 'database' | 'events')}
              style={{ cursor: isClickable ? 'pointer' : 'default' }}
            >
              <rect
                x={n.x}
                y={n.y}
                width={n.w}
                height={n.h}
                rx="12"
                fill={!n.up ? '#1E1115' : isHighlighted ? '#111C33' : '#0D1526'}
                stroke={borderColor}
                strokeWidth={isHighlighted ? 2 : 1.2}
                style={{ transition: 'stroke 200ms ease, fill 200ms ease' }}
              />
              {/* Top accent hairline on active/healthy nodes */}
              <line
                x1={n.x + 14}
                y1={n.y + 1}
                x2={n.x + n.w - 14}
                y2={n.y + 1}
                stroke={!n.up ? '#EF4444' : n.accent}
                strokeWidth="1.5"
                strokeOpacity={isHighlighted ? 0.95 : 0.45}
              />

              {/* Icon slot */}
              <g transform={`translate(${n.x + 14}, ${n.y + 16})`}>
                <NodeIcon id={n.id} color={!n.up ? '#F87171' : n.accent} />
              </g>

              {/* Live status dot */}
              <circle cx={n.x + n.w - 15} cy={n.y + 21} r="3.2" fill={n.up ? '#10B981' : '#EF4444'} />

              <text
                x={n.x + 14}
                y={n.y + 52}
                fill="#F1F5F9"
                fontSize="13"
                fontWeight="600"
                fontFamily="Outfit, sans-serif"
              >
                {n.title}
              </text>
              <text
                x={n.x + 14}
                y={n.y + 69}
                fill={!n.up ? '#FCA5A5' : '#94A3B8'}
                fontSize="10.5"
                fontFamily="JetBrains Mono, monospace"
              >
                {!n.up ? 'Paused (503)' : n.metric}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
