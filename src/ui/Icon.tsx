const paths = {
  play: (
    <>
      <path fill="currentColor" d="M6 3L21 12L6 21Z" />
    </>
  ),
  pause: (
    <>
      <path strokeWidth="4" d="M8 4V20M16 4V20" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 6v6l4 2.5" />
    </>
  ),
  clockPaused: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M10 8v8m4-8v8" strokeWidth="2" />
    </>
  ),
  chevron: <path d="m5 9 7 7 7-7" strokeWidth="2" />,
  frame: <path d="M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5M8 12h8" />,
  search: (
    <>
      <circle cx="10" cy="10" r="6.75" />
      <path d="m15 15 6 6" />
    </>
  ),
  ruler: (
    <>
      <path d="M3 15L15 3L21 9L9 21Z M6 12L8 14M9 9L12 12M12 6L14 8" />
    </>
  ),
  hyp: (
    <>
      <ellipse cx="12" cy="12" rx="11" ry="4" transform="rotate(-40 12 12)" />
      <circle cx="12" cy="12" r="7.5" strokeDasharray="19 5" />
    </>
  ),
  sound: (
    <>
      <path d="M9 17V5L20 3V15 M9 9L20 7" />
      <ellipse cx="6" cy="17.5" rx="3" ry="2.5" />
      <ellipse cx="17" cy="15.5" rx="3" ry="2.5" />
    </>
  ),
  cinema: (
    <>
      <path d="M3 9V4H9M15 4H21V9M21 15V20H15M9 20H3V15" />
    </>
  ),
  about: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11V16M12 7.5V8" />
    </>
  ),
  arrow: (
    <>
      <path d="M5 19L19 5M6 5H19V18" />
    </>
  ),
  close: (
    <>
      <path d="M5 5L19 19M5 19L19 5" />
    </>
  ),
  back: (
    <>
      <path d="M20 12H4L11 5M4 12L11 19" />
    </>
  ),
  home: (
    <>
      <circle cx="12" cy="12" r="7" />
      <path d="M12 1V6M12 18V23M1 12H6M18 12H23" />
    </>
  ),
  url: (
    <>
      <path d="M10 13A5 5 0 0 0 17 13L21 9A5 5 0 0 0 14 2L11 5 M14 11A5 5 0 0 0 7 11L3 15A5 5 0 0 0 10 22L13 19" />
    </>
  ),
  swipe: (
    <>
      <path d="M12 16V3m-5 5 5-5 5 5" />
      <circle cx="12" cy="19" r="2.5" />
    </>
  ),
  mouse: (
    <>
      <rect x="5" y="1" width="14" height="22" rx="7" />
      <path className="wheel" d="M12 6V9" />
    </>
  ),
}
export type SymbolName = keyof typeof paths
export function Icon({ name }: { name: SymbolName }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  )
}
