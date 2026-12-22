interface IconProps {
  name:
    | 'home'
    | 'beads'
    | 'chart'
    | 'settings'
    | 'undo'
    | 'reset'
    | 'sound'
    | 'mute'
    | 'check'
    | 'chevron'
    | 'install'
    | 'close'
    | 'sparkle'
    | 'play'
    | 'pause'
    | 'moon'
    | 'sun'
    | 'monitor'
    | 'offline'
    | 'cloud';
  size?: number;
  className?: string;
}

const paths: Record<IconProps['name'], React.ReactNode> = {
  home: <path d="M3 10.6 12 3l9 7.6V20a1 1 0 0 1-1 1h-5.5v-6.5h-5V21H4a1 1 0 0 1-1-1z" />,
  beads: (
    <>
      <circle cx="12" cy="3.6" r="1.7" />
      <circle cx="18.4" cy="6.6" r="1.7" />
      <circle cx="20.4" cy="13.2" r="1.7" />
      <circle cx="16.4" cy="19" r="1.7" />
      <circle cx="9.4" cy="20" r="1.7" />
      <circle cx="4" cy="15.6" r="1.7" />
      <circle cx="4.4" cy="8.8" r="1.7" />
      <path d="M12 3.6v3.2" />
    </>
  ),
  chart: (
    <>
      <path d="M4 20V11M10 20V4M16 20v-6M22 20H2" />
    </>
  ),
  settings: (
    <>
      <circle cx="12" cy="12" r="3.2" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-2.87 1.2V21a2 2 0 1 1-4 0v-.09A1.7 1.7 0 0 0 7.5 19.4a1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 3 15a1.7 1.7 0 0 0-1.55-1H1.3a2 2 0 1 1 0-4h.09A1.7 1.7 0 0 0 3 9a1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.7 1.7 0 0 0 7.5 4.6h.09A1.7 1.7 0 0 0 9 3V2.9a2 2 0 1 1 4 0V3a1.7 1.7 0 0 0 1.2 1.55 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.7 1.7 0 0 0 19.4 9v.09A1.7 1.7 0 0 0 21 10.7h.1a2 2 0 1 1 0 4H21a1.7 1.7 0 0 0-1.6 1.3z" />
    </>
  ),
  undo: <path d="M9 14 4 9l5-5M4 9h9.5a6 6 0 0 1 0 12H8" />,
  reset: (
    <>
      <path d="M20.5 12a8.5 8.5 0 1 1-2.6-6.1" />
      <path d="M20.5 4v5h-5" />
    </>
  ),
  sound: (
    <>
      <path d="M11 5 6.5 9H3v6h3.5L11 19z" />
      <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" />
    </>
  ),
  mute: (
    <>
      <path d="M11 5 6.5 9H3v6h3.5L11 19z" />
      <path d="m16 9.5 5 5M21 9.5l-5 5" />
    </>
  ),
  check: <path d="M20 6 9 17l-5-5" />,
  chevron: <path d="m6 9 6 6 6-6" />,
  install: <path d="M12 3v11m0 0 4-4m-4 4-4-4M4 20h16" />,
  close: <path d="M6 6l12 12M18 6 6 18" />,
  sparkle: <path d="M12 2.5 14.2 9l6.3 2.2-6.3 2.2L12 20l-2.2-6.6L3.5 11.2 9.8 9z" />,
  play: <path d="M8 5.5v13l11-6.5z" />,
  pause: (
    <>
      <rect x="7.5" y="5.5" width="3.4" height="13" rx="1.1" />
      <rect x="13.1" y="5.5" width="3.4" height="13" rx="1.1" />
    </>
  ),
  moon: <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z" />,
  sun: (
    <>
      <circle cx="12" cy="12" r="4.2" />
      <path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M19.1 4.9l-1.8 1.8M6.7 17.3l-1.8 1.8" />
    </>
  ),
  monitor: (
    <>
      <rect x="3" y="4" width="18" height="12" rx="2" />
      <path d="M8 20h8M12 16v4" />
    </>
  ),
  offline: <path d="M5 12.5a10 10 0 0 1 14 0M8 16a6 6 0 0 1 8 0M12 19.5h.01" />,
  cloud: (
    <>
      <path d="M7 16.5a3.9 3.9 0 0 1 .5-7.8 5.4 5.4 0 0 1 10.3 1.3A3.2 3.2 0 0 1 17 16.5z" />
      <path d="M9 19.5 8.3 21M12.5 19.5 11.8 21M16 19.5 15.3 21" />
    </>
  ),
};

export default function Icon({ name, size = 20, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      {paths[name]}
    </svg>
  );
}
