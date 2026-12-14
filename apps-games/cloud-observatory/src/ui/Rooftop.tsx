const stars = [
  [39, 93, 4],
  [85, 68, 3],
  [138, 91, 5],
  [187, 56, 4],
  [188, 118, 2],
  [355, 93, 4],
  [382, 58, 2],
  [398, 123, 6],
  [426, 90, 3],
  [456, 114, 3],
  [151, 165, 4],
  [83, 163, 2],
  [42, 234, 3],
  [438, 232, 4],
  [294, 45, 2],
] as const;

export function Rooftop() {
  return (
    <svg
      aria-hidden="true"
      class="co-rooftop"
      viewBox="0 0 480 366"
      preserveAspectRatio="xMidYMax meet"
    >
      <defs>
        <linearGradient id="copper">
          <stop stop-color="#ffe2a5" />
          <stop offset=".18" stop-color="#da9c5d" />
          <stop offset=".47" stop-color="#b47557" />
          <stop offset=".7" stop-color="#82526a" />
          <stop offset="1" stop-color="#343559" />
        </linearGradient>
        <linearGradient id="barrel" x2="0" y2="1">
          <stop stop-color="#92604a" />
          <stop offset=".23" stop-color="#ffdc8d" />
          <stop offset=".46" stop-color="#efae5c" />
          <stop offset="1" stop-color="#633b4c" />
        </linearGradient>
        <radialGradient id="warmth">
          <stop stop-color="#ffe5ab" stop-opacity=".85" />
          <stop offset=".38" stop-color="#ffba58" stop-opacity=".28" />
          <stop offset="1" stop-color="#ffad52" stop-opacity="0" />
        </radialGradient>
        <linearGradient id="wall" x2="0" y2="1">
          <stop stop-color="#35456b" />
          <stop offset="1" stop-color="#101a33" />
        </linearGradient>
        <linearGradient id="edges">
          <stop stop-color="white" stop-opacity="0" />
          <stop offset=".09" stop-color="white" />
          <stop offset=".91" stop-color="white" />
          <stop offset="1" stop-color="white" stop-opacity="0" />
        </linearGradient>
        <mask id="horizon">
          <rect width="480" height="366" fill="url(#edges)" />
        </mask>
      </defs>
      <g mask="url(#horizon)">
        <g fill="#ffe6aa">
          <path d="M259 24a28 28 0 1 0 26 39 27 27 0 0 1-26-39" />
          <path
            d="M39 93L85 68 138 91 187 56M355 93L398 123 426 90 456 114"
            fill="none"
            stroke="#fddaa2"
            stroke-opacity=".42"
          />
          {stars.map(([x, y, r]) => (
            <path
              key={x}
              transform={`translate(${x} ${y}) scale(${r / 5})`}
              d="M0-8Q.5-.5 6 0Q.5.5 0 8Q-.5.5-6 0Q-.5-.5 0-8"
            />
          ))}
        </g>
        <path d="M0 279L95 203 174 267 291 234 351 264 420 184 480 229V366H0" fill="#30456b" />
        <path
          d="M0 279L95 203 113 223 97 215 82 232 84 219M372 237L420 184 480 229 434 203 447 226 421 205 402 219 407 207"
          fill="#8397b3"
        />
        <path d="M0 239Q88 253 177 325L347 294 480 240V366H0" fill="#1e3253" />
        <g stroke="#101c37" stroke-width="3" stroke-linejoin="round">
          <path d="M213 228H367V364H213Z" fill="url(#wall)" />
          <path d="M307 235L359 235V352H307Z" stroke="none" fill="#1c2a4a" />
          <path d="M214 225A76 76 0 0 1 366 225Z" fill="url(#copper)" />
          <path d="M290 149Q249 160 246 225H281Q277 180 290 149" fill="#131e38" />
          <path
            d="M290 149Q335 162 339 225M290 149Q305 172 306 225M290 149Q232 162 228 225"
            fill="none"
            stroke="#633f4f"
            stroke-width="2"
          />
          <path d="M210 222H370V233H210Z" fill="url(#barrel)" />
          <g transform="translate(269 190) rotate(34)">
            <path d="M-91-13L3-8V8L-91 13Z" fill="url(#barrel)" />
            <rect x="-99" y="-17" width="17" height="34" rx="3" fill="url(#barrel)" />
            <path d="M-61-12V12M-52-12V12M-12-10V10" />
            <circle r="9" fill="#e2aa5a" />
          </g>
          <path d="M119 263V199H142V263M115 197H146V207H115Z" fill="#586180" />
          <path d="M114 274L182 209 249 274V366H114Z" fill="url(#wall)" />
          <path d="M93 275L182 193 270 275H247L182 216 116 275Z" fill="#526788" />
          <path d="M97 271L182 193 266 271" fill="none" stroke="#a9c5d6" />
          <path d="M155 297V269A27 27 0 1 1 209 269V297Z" fill="#14223e" />
          <circle cx="182" cy="275" r="67" fill="url(#warmth)" stroke="none" />
          <path d="M162 294V269A20 20 0 1 1 202 269V294Z" fill="#ffdb85" />
          <path d="M182 248V294M162 270H202M152 295H212" stroke="#6e4140" />
          {[277, 311, 344].map((x) => (
            <g key={x} transform={`translate(${x} 263)`}>
              <circle r="25" fill="url(#warmth)" stroke="none" />
              <rect x="-5" y="-12" width="10" height="24" rx="4" fill="#ffcb77" />
            </g>
          ))}
          <path d="M255 287H380M255 302H380M266 287V302M291 287V302M316 287V302M341 287V302M366 287V302" />
        </g>
        <g fill="#101a33">
          <path d="M0 284Q119 338 243 326T480 270V366H0" />
          {[17, 38, 86, 111, 131, 375, 401, 418, 463].map((x) => (
            <path
              key={x}
              transform={`translate(${x} ${345 - Math.abs(x - 240) * 0.17}) scale(${0.55 + (x % 7) * 0.1})`}
              d="M0-87L-15-44-8-47-24-20-13-24-30 9H30L13-24 24-20 8-47 15-44Z"
            />
          ))}
        </g>
      </g>
    </svg>
  );
}
