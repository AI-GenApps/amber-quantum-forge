export function Ember({ medal }: { readonly medal: boolean }) {
  return (
    <svg class="df-ember" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      {medal && (
        <g>
          <path fill="#ff7952" d="M17 37 8 61l12-5 5 7 8-20 8 20 5-7 11 5-9-24Z" />
          <path fill="#ffbb50" d="M17 48 9 39 5 25l9-15 18-9 18 9 9 15-4 14-8 9-15 6Z" />
          <path fill="#ffed99" d="m5 25 9-15 18-9 18 9 9 15-8-5-12-9-11-2-12 8Z" />
          <circle cx="32" cy="28" r="21" fill="#471c3b" stroke="#fff1aa" stroke-width="2" />
        </g>
      )}
      <g transform={medal ? "translate(11 6) scale(.66)" : undefined}>
        <path
          fill="#ff5937"
          d="M31 2c4 13-15 19-9 33-5-2-7-8-7-13C-1 48 18 62 32 62c18 0 33-21 17-44 1 7-1 11-5 14C48 17 37 7 31 2Z"
        />
        <path
          fill="#ffa12b"
          d="M34 14c2 15-15 20-10 33-5-1-8-7-8-11-5 14 5 25 17 25 12 0 21-12 17-27-2 5-5 8-10 9 5-12 0-23-6-29Z"
        />
        <path fill="#fff49a" d="m32 33 11 14-3 10-8 4-9-5-1-9Z" />
        <path fill="#fff" d="m32 39 4 11-4 7-5-7Z" />
      </g>
    </svg>
  );
}

export function Flare({ link }: { readonly link: number }) {
  return (
    <svg viewBox="0 0 100 100" class="df-flare" aria-hidden="true">
      <path fill="#ffb132" d="M18 28 2 13l9 1-1-12 13 22Zm57 44 14 8-2 4 10 13-16-9Z" />
      <path fill="#fff0a1" d="m10 78 4-12 5 5Zm69-52 3-13 6 6Zm-40-7L34 5l7 3Z" />
      {link >= 3 && (
        <path
          fill="#ff803d"
          d="M67 28 74 5l2 11L96 1 85 19l11 1Zm-34 45-9 24-1-11L3 99l11-18-11-1Z"
        />
      )}
    </svg>
  );
}
