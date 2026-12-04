import type {ReactNode} from 'react';
const paths: Record<string, ReactNode> = {
  overview: (
    <>
      <rect x="3" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="3" width="7" height="7" rx="1" />
      <rect x="3" y="14" width="7" height="7" rx="1" />
      <rect x="14" y="14" width="7" height="7" rx="1" />
    </>
  ),
  customers: (
    <>
      <circle cx="9" cy="8" r="3" />
      <path d="M3 20v-2a6 6 0 0 1 12 0v2M16 5a3 3 0 0 1 0 6m2 3a5 5 0 0 1 3 5v1" />
    </>
  ),
  trips: (
    <>
      <path d="m22 2-7 20-4-9-9-4 20-7ZM11 13 22 2" />
    </>
  ),
  bookings: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="M3 10h18m-14 5h4" />
    </>
  ),
  portal: (
    <>
      <rect x="7" y="2" width="10" height="20" rx="2" />
      <path d="M10 18h4" />
    </>
  ),
  suppliers: (
    <>
      <rect x="3" y="7" width="18" height="14" rx="2" />
      <path d="M8 7V3h8v4M3 12h18m-9 0v3" />
    </>
  ),
  documents: (
    <>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8ZM14 2v6h6M8 13h8m-8 4h6" />
    </>
  ),
  pricing: (
    <>
      <path d="M18 5a7 7 0 1 0 0 14M3 10h11M3 14h10" />
    </>
  ),
  commercial: (
    <>
      <path d="M3 7h17m-4-4 4 4-4 4M21 17H4m4-4-4 4 4 4" />
    </>
  ),
  proposals: (
    <>
      <rect x="4" y="3" width="16" height="18" rx="2" />
      <path d="M8 8h8m-8 4h8m-8 4h5" />
    </>
  ),
  copilot: (
    <>
      <path d="m12 2 2.8 7.2L22 12l-7.2 2.8L12 22l-2.8-7.2L2 12l7.2-2.8L12 2ZM20 2v4m-2-2h4" />
    </>
  ),
  rules: (
    <>
      <path d="M5 6h14M5 12h14M5 18h14" />
      <circle cx="9" cy="6" r="2" fill="currentColor" />
      <circle cx="15" cy="12" r="2" fill="currentColor" />
      <circle cx="10" cy="18" r="2" fill="currentColor" />
    </>
  ),
  automation: (
    <>
      <path d="M20 7v5h-5M4 17v-5h5M5 8a8 8 0 0 1 13-3l2 2M4 17l2 2a8 8 0 0 0 13-3" />
    </>
  ),
  reminders: (
    <>
      <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9m-8 12a2 2 0 0 0 4 0" />
    </>
  ),
  search: (
    <>
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="m16 16 5 5" />
    </>
  ),
  menu: (
    <>
      <path d="M4 6h16M4 12h16M4 18h16" />
    </>
  ),
  chevron: <path d="m9 6 6 6-6 6" />,
  sidebar: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M9 4v16" />
    </>
  ),
  sales: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M9 4v16m6-16v16M5 8h2m4 0h2m4 0h2m-14 4h2" />
    </>
  ),
  communications: <path d="M21 5H3v12h4v4l5-4h9ZM7 9h10M7 13h7" />,
  inquiries: <path d="M4 4h16l2 11v5H2v-5ZM2 15h6l2 2h4l2-2h6" />,
  archive: <path d="M3 4h18v5H3ZM5 9v11h14V9M10 13h4" />,
  tasks: <path d="M6 4h13v17H6ZM9 10l2 2 4-4M9 16h6" />,
  alerts: <path d="M12 3 2 21h20ZM12 9v5m0 3v1" />,
  calendar: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M3 10h18M8 3v4m8-4v4M7 14h3m4 0h3m-10 3h3" />
    </>
  ),
  campaigns: <path d="M3 9h5l11-5v15L8 14H3ZM7 14l2 6h4l-3-5m12-7v7" />,
  'agency-automation': <path d="m13 2-8 12h6l-1 8 9-12h-7Z" />,
  analytics: <path d="M4 4v16h16M8 16v-5m5 5V8m5 8v-8" />,
  'commission-ledger': (
    <path d="M6 3h14v18H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3ZM3 17h17M8 7h8m-8 4h8" />
  ),
  arrow: (
    <>
      <path d="M5 12h14m-5-5 5 5-5 5" />
    </>
  ),
  close: (
    <>
      <path d="m6 6 12 12M18 6 6 18" />
    </>
  ),
  check: (
    <>
      <path d="m5 12 4 4L19 6" />
    </>
  ),
  globe: (
    <>
      <circle cx="12" cy="12" r="9" />
      <ellipse cx="12" cy="12" rx="4" ry="9" />
      <path d="M3 12h18" />
    </>
  ),
};
export function Icon({name, size = 18}: {name: string; size?: number}) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[name] ?? paths.globe}
    </svg>
  );
}
export function AtlasMark() {
  return (
    <svg aria-hidden="true" width="35" height="35" viewBox="0 0 40 40" fill="none">
      <path
        d="M7 31 18 8a2 2 0 0 1 4 0l11 23M12 23h16"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M5 27c8 2 18-2 29-11" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
