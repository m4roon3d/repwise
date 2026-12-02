import React from 'react';

const baseProps = {
  width: 22,
  height: 22,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.85,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': 'true',
};

export function CoachIcon({ size = 22 }) {
  return (
    <svg {...baseProps} width={size} height={size}>
      <path d="M4 6h16" />
      <circle cx="9" cy="6" r="2.2" fill="var(--bg)" />
      <path d="M4 12h16" />
      <circle cx="15" cy="12" r="2.2" fill="var(--bg)" />
      <path d="M4 18h16" />
      <circle cx="11" cy="18" r="2.2" fill="var(--bg)" />
    </svg>
  );
}

export function WorkoutIcon({ size = 22 }) {
  return (
    <svg {...baseProps} width={size} height={size}>
      <path d="M6.5 6.5v11" />
      <path d="M17.5 6.5v11" />
      <path d="M3.5 9v6" />
      <path d="M20.5 9v6" />
      <path d="M6.5 12h11" />
    </svg>
  );
}

export function ExercisesIcon({ size = 22 }) {
  return (
    <svg {...baseProps} width={size} height={size}>
      <rect x="3.5" y="3.5" width="7" height="7" rx="1.8" />
      <rect x="13.5" y="3.5" width="7" height="7" rx="1.8" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="1.8" />
      <rect x="13.5" y="13.5" width="7" height="7" rx="1.8" />
    </svg>
  );
}

export function KeyIcon({ size = 16 }) {
  return (
    <svg {...baseProps} width={size} height={size}>
      <circle cx="8" cy="12" r="3.5" />
      <path d="M11.5 12H20" />
      <path d="M17 12v3" />
      <path d="M20 12v2.2" />
    </svg>
  );
}

export function ChatIcon({ size = 18 }) {
  return (
    <svg {...baseProps} width={size} height={size}>
      <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
    </svg>
  );
}




export function ProgressIcon({ size = 22 }) {
  return (
    <svg {...baseProps} width={size} height={size}>
      <path d="M4 19h16" />
      <path d="M5 15l4.5-4.5 3.5 3L19 7" />
      <path d="M15 7h4v4" />
    </svg>
  );
}

export function HealthIcon({ size = 22 }) {
  return (
    <svg {...baseProps} width={size} height={size}>
      <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />
      <path d="M7.5 12h2.5l1.2-2.2 1.8 4.4 1.2-2.2h2.3" />
    </svg>
  );
}

export function TodayIcon({ size = 22 }) {
  return (
    <svg {...baseProps} width={size} height={size}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </svg>
  );
}

export function FuelIcon({ size = 22 }) {
  return (
    <svg {...baseProps} width={size} height={size}>
      <path d="M4 12h16a8 8 0 0 1-16 0z" />
      <path d="M9 8c0-2 1.5-3 3-3s3 1 3 3" />
    </svg>
  );
}

export function YouIcon({ size = 22 }) {
  return (
    <svg {...baseProps} width={size} height={size}>
      <circle cx="12" cy="8" r="3.5" />
      <path d="M5 20c1-4 4-6 7-6s6 2 7 6" />
    </svg>
  );
}

export function SparkIcon({ size = 22 }) {
  return (
    <svg {...baseProps} width={size} height={size}>
      <path d="M12 3l1.8 4.7 4.7 1.8-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z" />
      <path d="M18 15l.8 2.2L21 18l-2.2.8L18 21l-.8-2.2L15 18l2.2-.8z" />
    </svg>
  );
}

export function BackIcon({ size = 18 }) {
  return (
    <svg {...baseProps} width={size} height={size}>
      <path d="M15 5l-7 7 7 7" />
    </svg>
  );
}

export function SettingsIcon({ size = 22 }) {
  return (
    <svg {...baseProps} width={size} height={size}>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1" />
    </svg>
  );
}
