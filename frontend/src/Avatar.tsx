import { useId } from 'react'

/** 프로젝트가 생기면 노트북이 열리고 진행 중에는 별, 완료 후에는 꽃이 나타난다. */
export function Avatar({
  started = false,
  active = false,
  done = false,
}: {
  started?: boolean
  active?: boolean
  done?: boolean
}) {
  const uid = useId()
  return (
    <svg
      className="avatar"
      viewBox="0 0 240 222"
      role="img"
      aria-label={'새싹 개발자' + (done ? ' · 증빙 연결' : '') + (active ? ' · 활동 진행 중' : '')}
    >
      <defs>
        <linearGradient id={uid + 'shell'} x2=".3" y2="1">
          <stop stopColor="#fff" />
          <stop offset=".64" stopColor="#e6f6ff" />
          <stop offset="1" stopColor="#96a8eb" />
        </linearGradient>
        <linearGradient id={uid + 'leaf'} x2=".3" y2="1">
          <stop stopColor="#d6ff9f" />
          <stop offset="1" stopColor="#39e9ae" />
        </linearGradient>
        <linearGradient id={uid + 'screen'} x2=".6" y2="1">
          <stop stopColor="#283d72" />
          <stop offset="1" stopColor="#0b152e" />
        </linearGradient>
      </defs>
      <ellipse cx="120" cy="190" rx="105" ry="27" fill="#5655da" opacity=".45" />
      <ellipse cx="120" cy="184" rx="94" ry="23" fill="#28296e" stroke="#968bff" strokeWidth="2" />
      <ellipse cx="120" cy="179" rx="84" ry="20" fill="#776aec" stroke="#b9b3ff" strokeWidth="3" />
      <ellipse cx="120" cy="180" rx="58" ry="12" fill="#302976" />
      <g stroke="#15234a" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round">
        <path d="M121 60Q123 33 113 26" stroke="#71f6b5" strokeWidth="6" fill="none" />
        <path
          d="M120 35Q93 45 82 12Q116 6 120 35M122 37Q122 6 161 6Q157 39 122 37"
          fill={'url(#' + uid + 'leaf)'}
        />
        {done && (
          <g transform="translate(151 19)">
            {[0, 72, 144, 216, 288].map((a) => (
              <ellipse
                key={a}
                transform={'rotate(' + a + ')'}
                cy="-9"
                rx="8"
                ry="11"
                stroke="none"
                fill="#ff9fc3"
              />
            ))}
            <circle r="7" fill="#ffe292" stroke="none" />
          </g>
        )}
        <g fill={'url(#' + uid + 'shell)'}>
          <rect x="81" y="148" width="31" height="37" rx="13" />
          <rect x="128" y="148" width="31" height="37" rx="13" />
          <rect x="77" y="110" width="86" height="59" rx="24" />
          <path d="M80 124Q52 122 57 155Q66 175 84 157M158 127Q174 111 176 106Q197 99 194 124Q190 151 161 154" />
          <rect x="40" y="73" width="160" height="37" rx="14" fill="#a998ff" />
          <rect x="51" y="43" width="138" height="88" rx="38" />
        </g>
        <path fill="#ffac48" d="M77 122Q113 134 162 122L161 139Q118 155 77 137L56 143L44 130L76 124Z" />
        <rect x="64" y="60" width="112" height="56" rx="26" fill={'url(#' + uid + 'screen)'} />
        <path d="M77 81Q83 67 98 68" stroke="#556f9c" fill="none" />
        <g className="eyes" fill="#88ffe1" stroke="none">
          <rect x="91" y="78" width="10" height="19" rx="5" />
          <rect x="139" y="78" width="10" height="19" rx="5" />
        </g>
        <path d="M113 96Q120 104 127 96" stroke="#8affe4" strokeWidth="3" fill="none" />
        <path d="M81 98h5m68 0h5" stroke="#fa97b1" />
        {started && (
          <>
            <path d="M77 141H163L155 180H85Z" fill="#aba8ff" />
            <path d="M114 155l-6 5 6 5m12-10 6 5-6 5" stroke="white" strokeWidth="3" fill="none" />
          </>
        )}
      </g>
      {active && <path d="M201 20L207 37L225 42L207 48L201 66L195 48L178 42L195 37Z" fill="#ffcf54" />}
    </svg>
  )
}

export function Sky() {
  return (
    <svg className="sky" viewBox="0 0 1200 430" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id="dusk" x1="0" x2="0" y1="0" y2="1">
          <stop stopColor="#141e42" />
          <stop offset=".54" stopColor="#383d87" />
          <stop offset=".82" stopColor="#9b80e8" />
          <stop offset="1" stopColor="#ffbead" />
        </linearGradient>
      </defs>
      <path d="M0 0H1200V430H0Z" fill="url(#dusk)" />
      {Array.from({ length: 110 }, (_, i) => (
        <circle
          key={i}
          cx={(i * 419) % 1200}
          cy={(i * i * 37) % 340}
          r={i % 5 === 0 ? 1.6 : 0.8}
          fill="#fff"
          opacity={0.25 + (i % 7) * 0.1}
        />
      ))}
      <path fill="#a5a6ff" opacity=".32" d="M810 127l66-30-57 30zM1091 206l77-39-63 37z" />
      <path
        d="M0 230L160 311L250 263L315 306L620 175L735 301L811 259L904 330L1100 203L1200 246V430H0"
        fill="#5759b2"
      />
      <path d="M0 301L204 210L514 310L594 254L706 329L819 305L966 366L1200 224V430H0" fill="#3d438e" />
      <path d="M0 300Q480 207 785 385Q1000 406 1200 302V430H0" fill="#2d336c" />
      {Array.from({ length: 65 }, (_, i) => {
        const x = i * 19,
          h = Math.abs(885 - x) * 0.24 + 15,
          y = 417 - Math.min(100, Math.abs(885 - x) * 0.22)
        return (
          <path
            key={i}
            transform={`translate(${x} ${y}) scale(${((0.4 + ((i * 7) % 9) * 0.09) * h) / 100})`}
            d="M0 -100L-17 -61H-9L-24 -32H-13L-32 0H32L13 -32H24L9 -61H17Z"
            fill="#1b2451"
          />
        )
      })}
      <path d="M0 227L700 360L870 402L1200 338V430H0" fill="#1b2451" />
    </svg>
  )
}
