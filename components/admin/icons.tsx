const paths = {
  dashboard: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
  products: "M4 7l8-4 8 4v10l-8 4-8-4z M4 7l8 4 8-4 M12 11v10 M8 5l8 4",
  inventory: "M4 4h16v16H4z M4 9h16 M9 14h6",
  orders: "M6 3h12v18l-3-2-3 2-3-2-3 2z M9 8h6 M9 12h6",
  shipping: "M3 5h12v12H3z M15 9h4l3 4v4h-7 M7 17a2 2 0 1 0 4 0 M16 17a2 2 0 1 0 4 0",
  settings: "M4 7h16 M4 17h16 M8 4v6 M16 14v6",
  account: "M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0z M4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2",
  revenue: "M6 5h12 M6 9h12 M8 5c10 0 10 9 0 9H6l10 6",
  clock: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z M12 7v5l3 2",
  alert: "M12 4l9 16H3z M12 10v4 M12 17h.01",
  arrow: "M5 12h14 M13 6l6 6-6 6",
  external: "M13 5h6v6 M19 5l-8 8 M19 13v6H5V5h6",
  menu: "M4 6h16 M4 12h16 M4 18h16",
  close: "M6 6l12 12 M18 6L6 18",
  eye: "M2 12s4-6 10-6 10 6 10 6-4 6-10 6-10-6-10-6z M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0z",
  eyeOff: "M3 3l18 18 M10 6a11 11 0 0 1 2 0c6 0 10 6 10 6a19 19 0 0 1-3 3 M6 7a19 19 0 0 0-4 5s4 6 10 6a10 10 0 0 0 4-1",
  lock: "M6 10h12v11H6z M8 10V7a4 4 0 1 1 8 0v3 M12 14v3",
  info: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z M12 11v5 M12 8h.01",
} as const;

export type IconName = keyof typeof paths;

export function Icon({ name, className = "size-5" }: { name: IconName; className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d={paths[name]} />
    </svg>
  );
}
