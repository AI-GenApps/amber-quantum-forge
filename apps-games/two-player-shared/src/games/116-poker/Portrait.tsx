export function Portrait({ rank }: { rank: number }) {
  return (
    <svg viewBox="0 0 42 36" class="mh-portrait" aria-hidden="true">
      <path fill="currentColor" d="M1 36Q2 26 15 24L27 24Q40 26 41 36Z" />
      <path fill="#d79c39" d="M6 36L12 26L21 33L30 26L36 36Z" />
      <path fill="#312e42" d="M9 10Q21 0 33 10L35 26L27 30H15L7 26Z" />
      <path fill="#ffdab1" d="M13 11H29V20Q21 34 13 20Z" />
      <path fill="currentColor" d="M14 15L19 16L18 18H15ZM28 15L23 16L24 18H27Z" />
      {rank === 13 ? (
        <path fill="#76503c" d="M12 19L21 23L30 19L28 27L21 31L14 27Z" />
      ) : (
        <path fill="#bd4644" d="M18 22H24L21 24Z" />
      )}
      {rank === 11 ? (
        <path fill="#d69936" d="M7 14L10 6Q22 -2 32 7L38 4L32 14Z" />
      ) : (
        <path fill="#ecb34b" stroke="#975421" d="M11 13L7 3L16 8L21 1L26 8L35 3L31 13Z" />
      )}
      <path fill="currentColor" d="M21 6L24 10L21 13L18 10Z" />
    </svg>
  );
}
