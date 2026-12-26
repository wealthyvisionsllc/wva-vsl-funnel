const prices = [
  278, 248, 216, 227, 201, 194, 212, 172, 183, 168, 134, 151, 163, 186, 214, 208, 241, 258, 245, 224, 190,
  196, 151, 118, 138, 117, 94, 72, 83, 99, 81, 57, 64, 39,
];

function Candles({
  values,
  spacing = 16,
  active = values.length,
}: {
  values: number[];
  spacing?: number;
  active?: number;
}) {
  return values.slice(1).map((close, i) => {
    const open = values[i];
    const x = 22 + i * spacing;
    const color = close < open ? "currentColor" : "var(--down,#879e96)";
    const high = Math.min(close, open);
    const low = Math.max(close, open);
    return (
      <g
        key={i}
        opacity={i < active ? 1 : 0.08}
        style={{ transition: `opacity .35s ${Math.max(0, i - active + 8) * 40}ms` }}
      >
        <path
          d={`M${x} ${high - 6 - ((i * 5) % 14)}V${low + 6 + ((i * 7) % 13)}`}
          stroke={color}
          strokeWidth="1.45"
        />
        <rect
          x={x - spacing * 0.28}
          y={high}
          width={spacing * 0.56}
          height={Math.max(low - high, 2)}
          rx="1"
          fill={color}
        />
      </g>
    );
  });
}

const tape = [
  350, 329, 307, 322, 299, 267, 242, 255, 207, 183, 200, 217, 192, 140, 156, 115, 92, 104, 68, 75, 41, 55, 79,
  110, 91, 61, 66, 28, 42,
];
export function MarketBackdrop() {
  return (
    <div className="market" aria-hidden>
      <div className="market-grid" />
      {[tape.slice(4).reverse(), tape].map((line, i) => (
        <svg key={i} className={i ? "market-right" : "market-left"} viewBox="0 0 600 415" fill="none">
          <Candles values={line} spacing={21} />
          <path
            d={i ? "M0 403Q115 272 188 260T322 154T475 100T600 35" : "M0 125Q82 78 154 169T296 240T565 396"}
            stroke="currentColor"
            strokeWidth="1.5"
            opacity=".65"
          />
          <path
            d={i ? "M0 365Q152 345 279 230T480 152T600 118" : "M0 166Q91 112 197 220T492 340"}
            stroke="currentColor"
            opacity=".38"
          />
        </svg>
      ))}
    </div>
  );
}

export function PriceChart({ stage = 2 }: { stage?: number }) {
  const levels = [
    { y: 233, text: "PRIOR LOW", x: 70 },
    { y: 122, text: "SHIFT", x: 165 },
    { y: 138, text: "ENTRY AREA", x: 374 },
  ];
  return (
    <svg viewBox="0 0 568 320" aria-hidden className="price-chart">
      {Array.from({ length: 11 }, (_, i) => (
        <path key={i} d={`M${i * 56} 0v320 M0 ${i * 46}h568`} stroke="#ffffff0d" />
      ))}
      {stage === 2 && (
        <>
          <rect x="380" y="138" width="188" height="120" fill="#e89e8c12" />
          <rect x="380" y="24" width="188" height="114" fill="currentColor" opacity=".09" />
          <path d="M380 258H568" stroke="#ecafa6" strokeDasharray="5 5" />
          <text x="404" y="280" fill="#ecafa6" fontSize="15">
            Invalidation
          </text>
        </>
      )}
      <Candles values={prices} active={[18, 23, 33][stage]} />
      {levels.slice(0, stage + 1).map(({ x, y, text }) => (
        <g key={text} className="level">
          <path d={`M${x} ${y}H568`} stroke="currentColor" strokeDasharray="5 5" />
          <rect x={x - 5} y={y - 26} width={text.length * 10 + 10} height="23" rx="5" fill="#0e3023" />
          <text x={x} y={y - 9} fontSize="15" fontFamily="monospace" fill="currentColor">
            {text}
          </text>
        </g>
      ))}
      <circle
        cx={[278, 358, 390][stage]}
        cy={[258, 118, 138][stage]}
        r="19"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        className="focus-ring"
      />
    </svg>
  );
}

export function Artwork({ index }: { index: number }) {
  return (
    <svg className="artwork" viewBox="0 0 320 164" aria-hidden fill="none">
      {index === 0 && (
        <g transform="translate(9 4) scale(.54 .51)">
          <Candles values={prices} />
          <path d="M0 260H561M0 124H561" stroke="currentColor" strokeDasharray="7 6" />
          <path d="M27 298L548 124" stroke="currentColor" strokeWidth="2" />
        </g>
      )}
      {index === 1 && (
        <>
          {Array.from({ length: 15 }, (_, i) => (
            <ellipse
              key={i}
              cx="160"
              cy="82"
              rx={93 - i * 4}
              ry="42"
              transform={`rotate(${i * 10 - 70} 160 82)`}
              stroke="currentColor"
              opacity={0.21 + i * 0.052}
            />
          ))}
          <path d="M15 82h109l9-8 9 16 13-42 12 63 10-37 6 8h121" stroke="currentColor" strokeWidth="2" />
        </>
      )}
      {index === 2 && (
        <>
          {Array.from({ length: 35 }, (_, i) => (
            <path
              key={i}
              d="M160 12v22"
              transform={`rotate(${i * 7 - 119} 160 108)`}
              stroke={i < 21 ? "currentColor" : "#34463f"}
              strokeWidth="5"
            />
          ))}
          <path d="M105 132a60 60 0 1 1 110 0" stroke="currentColor" opacity=".45" />
          <path d="M155 106l38-56-29 62Z" fill="currentColor" />
          <circle cx="160" cy="108" r="10" fill="#14392c" stroke="currentColor" strokeWidth="2" />
        </>
      )}
    </svg>
  );
}
