import { PALETTE as ink } from "../theme/tokens";

export function Quayside() {
  return (
    <svg viewBox="0 0 360 112" class="lp-quay" aria-hidden="true">
      <rect width="360" height="112" fill={ink.tealLight} />
      <circle cx="264" cy="48" r="36" fill={ink.mustardLight} />
      <g fill={ink.cream}>
        <path d="M37 24q0-9 12-8q11-19 27-1q12-2 14 9zM156 33q4-9 12-7q13-19 26 0q11 0 12 7zM290 18q3-8 12-6q10-15 23-1q8-1 13 7z" />
      </g>
      <path d="M0 49Q57 25 105 53Q151 30 215 54Q301 33 360 45V85H0" fill={ink.teal} />
      <g stroke={ink.ink} stroke-width="1.6" stroke-linejoin="round">
        {[8, 41, 74, 107, 282, 315, 348].map((x, i) => (
          <g key={x} transform={`translate(${x} ${[49, 39, 48, 44, 52, 47, 38][i]})`}>
            <path d="M18 0v-10h5V1" fill={ink.brick} />
            <path d="M0 0h31v39H0z" fill={i % 2 ? ink.cream : ink.mustardLight} />
            <path d="M-3 1L4-8h22l8 9Z" fill={i % 2 ? ink.brick : ink.tealDeep} />
            <path d="M6 6h6v8H6zM19 6h6v8h-6zM6 22h7v10H6zM19 21h7v17h-7z" fill={ink.tealDeep} />
          </g>
        ))}
        <path d="M0 75H360V112H0z" fill={ink.teal} />
        <path d="M126 64h114v14H126z" fill={ink.cream2} />
        <path d="M225 74q27-16 56 0" fill="none" stroke-width="4" />
        <path d="M246 52l4-22h11l4 24v19h-19z" fill={ink.cream} />
        <path d="M245 51l19-9 1 11-19 8zM246 24l9-10 10 10z" fill={ink.brick} />
        <path d="M247 24h16v7h-16z" fill={ink.mustard} />
        <path d="M255 73v-8m-9-33h19M134 21q6-4 9 2q2-6 10-6M111 12q4-2 8 3q2-5 8-4" fill="none" />
        <path d="M0 65H145V89H0z" fill={ink.cream} />
        <path d="M0 75H145M10 58v33m32-33v33m32-33v33m32-33v33m32-33v33" stroke-width="3" />
        <path d="M0 84h360v28H0z" fill={ink.cream2} />
        <path d="M0 97h360" stroke={ink.line} stroke-dasharray="14 5" />
        <ellipse cx="176" cy="99" rx="72" ry="3" fill={ink.line} stroke="none" />
        <g transform="translate(113 40)" stroke-width="2.4">
          <path d="M0 51V6q0-6 7-6h82q7 0 12 9l8 15 13 4q6 2 6 8v15Z" fill={ink.brick} />
          <path d="M6 6h59v39H6ZM72 5v40H107V28l-8-16Q96 5 90 5Z" fill="none" stroke-width="1.4" />
          <path d="M78 11h15l8 13H78z" fill={ink.tealLight} />
          <path d="M80 12l8 11M87 12l8 11M0 39h128" stroke={ink.mustardLight} />
          <path d="M80 29h5" />
          <path d="M119 34h9v6h-9zM-3 46h13v6H-3zM117 46h14v6h-14z" fill={ink.mustardLight} />
          <path d="M19 16h33v20H19zM19 16l17 12 16-12" fill={ink.cream} stroke-width="1.9" />
          {[24, 100].map((x) => (
            <g key={x}>
              <circle cx={x} cy="50" r="10" fill={ink.ink} />
              <circle cx={x} cy="50" r="5" fill={ink.cream} />
            </g>
          ))}
        </g>
        <path d="M293 90V52q10-16 20 0v38z" fill={ink.brick} />
        <path d="M290 52h26M292 87h22m-18-28h14" stroke-width="4" />
        <path d="M298 65h10v12h-10z" fill={ink.cream} />
      </g>
    </svg>
  );
}
