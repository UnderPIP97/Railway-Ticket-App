// Sunrise over India: monuments slide past behind the running train.
// All shapes are simplified silhouettes drawn for this app.

const dome = (x, y, w, h) => `M${x} ${y}c0-${h * 0.55} ${w * 0.35}-${h * 0.75} ${w / 2}-${h} ${w * 0.15} ${h * 0.25} ${w / 2} ${h * 0.45} ${w / 2} ${h}z`;
const arch = (x, base, w, h) => `M${x} ${base}v-${h - w / 2}c0-${w * 0.32} ${w * 0.24}-${w * 0.42} ${w / 2}-${w / 2} ${w * 0.26} ${w * 0.08} ${w / 2} ${w * 0.18} ${w / 2} ${w / 2}v${h - w / 2}z`;

const TajMahal = () => (
  <g transform="translate(20 0)">
    <rect y="136" width="230" height="14" />
    {[6, 215].map((x) => (
      <g key={x}>
        <rect x={x} y="52" width="9" height="84" />
        <rect x={x - 2} y="50" width="13" height="3" />
        <path d={dome(x - 1, 50, 11, 15)} />
      </g>
    ))}
    <rect x="55" y="82" width="120" height="54" />
    <path d={dome(58, 82, 16, 18)} />
    <path d={dome(156, 82, 16, 18)} />
    <path d="M82 82c-8-22 12-30 33-58 21 28 41 36 33 58z" />
    <rect x="114" y="10" width="2" height="16" />
    <path className="m-cut" d={arch(100, 136, 30, 40)} />
    <path className="m-cut" d={arch(66, 136, 14, 24)} />
    <path className="m-cut" d={arch(150, 136, 14, 24)} />
  </g>
);

const Parliament = () => (
  <g transform="translate(290 0)">
    <rect y="112" width="270" height="38" />
    <rect x="14" y="96" width="242" height="16" />
    <rect x="10" y="93" width="250" height="4" />
    <rect x="112" y="87" width="46" height="7" />
    <path d="M105 88c0-16 14-26 30-26s30 10 30 26z" />
    <rect x="134" y="38" width="2" height="26" />
    <path className="m-flag" d="M136 38l15 4-15 5z" />
    {Array.from({ length: 22 }, (_, i) => (
      <rect key={i} className="m-cut" x={6 + i * 12} y="118" width="5" height="26" />
    ))}
    {Array.from({ length: 19 }, (_, i) => (
      <rect key={i} className="m-cut" x={20 + i * 12} y="100" width="4" height="9" />
    ))}
  </g>
);

const RedFort = () => (
  <g transform="translate(600 0)">
    <rect y="100" width="270" height="50" />
    {Array.from({ length: 19 }, (_, i) => (
      <rect key={i} x={2 + i * 14} y="93" width="8" height="8" />
    ))}
    <rect x="95" y="70" width="80" height="80" />
    {[0, 1, 2, 3, 4].map((i) => (
      <path key={i} d={dome(98 + i * 15, 70, 14, 13)} />
    ))}
    <rect x="82" y="56" width="16" height="94" />
    <rect x="172" y="56" width="16" height="94" />
    <path d={dome(79, 56, 22, 18)} />
    <path d={dome(169, 56, 22, 18)} />
    <rect x="-2" y="80" width="16" height="70" />
    <rect x="256" y="80" width="16" height="70" />
    <path d={dome(-5, 80, 22, 16)} />
    <path d={dome(253, 80, 22, 16)} />
    <rect x="134" y="26" width="2" height="44" />
    <path className="m-flag" d="M136 26l15 4-15 5z" />
    <path className="m-cut" d={arch(120, 150, 30, 48)} />
    {[28, 50, 214, 236].map((x) => (
      <path key={x} className="m-cut" d={arch(x, 136, 9, 20)} />
    ))}
  </g>
);

const IndiaGate = () => (
  <g transform="translate(905 0)">
    <rect y="60" width="90" height="90" />
    <rect x="-4" y="56" width="98" height="5" />
    <rect x="10" y="40" width="70" height="16" />
    <rect x="22" y="30" width="46" height="10" />
    <path d="M33 30c0-6 5-8 12-8s12 2 12 8z" />
    <path className="m-cut" d={arch(28, 150, 34, 72)} />
  </g>
);

const Csmt = () => (
  <g transform="translate(1030 0)">
    <rect y="92" width="280" height="58" />
    {[6, 38, 70, 188, 220, 252].map((x) => (
      <path key={x} d={`M${x} 92l11-16 11 16z`} />
    ))}
    <rect x="105" y="62" width="70" height="88" />
    <path d="M108 62c0-24 14-36 32-44 18 8 32 20 32 44z" />
    <rect x="139" y="5" width="3" height="15" />
    <circle cx="140.500" cy="4" r="2.500" />
    {[100, 171].map((x) => (
      <g key={x}>
        <rect x={x} y="46" width="9" height="40" />
        <path d={`M${x - 1} 46l5.500-16 5.500 16z`} />
      </g>
    ))}
    <circle className="m-cut" cx="140" cy="82" r="9" />
    <path className="m-cut" d={arch(128, 150, 24, 36)} />
    {[8, 30, 52, 74, 188, 210, 232, 254].map((x) => (
      <path key={x} className="m-cut" d={arch(x, 136, 11, 26)} />
    ))}
  </g>
);

const GatewayOfIndia = () => (
  <g transform="translate(1350 0)">
    <rect y="70" width="120" height="80" />
    <rect x="-3" y="66" width="126" height="5" />
    {[2, 26, 84, 108].map((x) => (
      <g key={x}>
        <rect x={x} y="48" width="10" height="20" />
        <path d={dome(x - 1, 48, 12, 14)} />
      </g>
    ))}
    <path className="m-cut" d={arch(38, 150, 44, 66)} />
    <path className="m-cut" d={arch(10, 150, 18, 44)} />
    <path className="m-cut" d={arch(92, 150, 18, 44)} />
  </g>
);

const QutubMinar = () => (
  <g transform="translate(1495 0)">
    <path d="M4 150L11 20h12l7 130z" />
    <rect x="14" y="8" width="6" height="12" />
    {[48, 84, 116].map((y) => (
      <rect key={y} x={8 - y / 40} y={y} width={18 + y / 20} height="3" />
    ))}
  </g>
);

const Charminar = () => (
  <g transform="translate(1550 0)">
    {[4, 106].map((x) => (
      <g key={x}>
        <rect x={x} y="22" width="10" height="128" />
        <rect x={x - 2} y="58" width="14" height="3" />
        <path d={dome(x - 1, 22, 12, 16)} />
      </g>
    ))}
    <rect x="10" y="62" width="100" height="88" />
    <rect x="10" y="48" width="100" height="14" />
    <path className="m-cut" d={arch(32, 150, 56, 76)} />
    {[20, 34, 48, 62, 76, 90].map((x) => (
      <path key={x} className="m-cut" d={arch(x, 60, 7, 9)} />
    ))}
  </g>
);

const Skyline = () => (
  <svg viewBox="0 0 1700 150" preserveAspectRatio="xMidYMax meet" fill="currentColor">
    <rect y="146" width="1700" height="4" />
    <TajMahal />
    <Parliament />
    <RedFort />
    <IndiaGate />
    <Csmt />
    <GatewayOfIndia />
    <QutubMinar />
    <Charminar />
  </svg>
);

const Rays = () => (
  <svg className="scene-rays" viewBox="-100 -100 200 200">
    {Array.from({ length: 24 }, (_, i) => (
      <rect key={i} x="-1.500" y="-98" width="3" height={i % 2 ? 22 : 34} rx="1.500" transform={`rotate(${i * 15})`} />
    ))}
  </svg>
);

const Birds = () => (
  <svg className="scene-birds" viewBox="0 0 90 40" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <path d="M2 18c4-5 7-5 10 0 3-5 6-5 10 0" />
    <path d="M34 8c3-4 6-4 8 0 2-4 5-4 8 0" />
    <path d="M58 26c3-4 5-4 7 0 2-4 4-4 7 0" />
  </svg>
);

// Vande Bharat: white body, dark window band end to end, deep blue belt with the
// name on it, skirted underframe, and a long sloping nose with a wraparound windscreen
const Wheels = ({ x }) => (
  <g fill="var(--train-wheel)">
    <rect x={x} y="39" width="20" height="3" rx="1" />
    <circle cx={x + 5} cy="42.500" r="2.500" />
    <circle cx={x + 15} cy="42.500" r="2.500" />
  </g>
);

const Coach = ({ x, label, hindi, pantograph }) => (
  <g transform={`translate(${x} 0)`}>
    <rect x="16" y="3" width="26" height="3" rx="1.500" fill="var(--train-door)" />
    <rect x="58" y="3" width="26" height="3" rx="1.500" fill="var(--train-door)" />
    {pantograph && (
      <path d="M38 3l10-3 10 3M43 0h10" fill="none" stroke="var(--train-wheel)" strokeWidth="1" />
    )}
    <rect y="5" width="100" height="34" rx="3" fill="var(--train-body)" />
    <rect y="11" width="100" height="11" fill="var(--train-window)" />
    {[14, 26, 38, 50, 62, 74].map((w) => (
      <rect key={w} x={w} y="13" width="10" height="7" rx="1" fill="var(--train-glass)" />
    ))}
    <rect x="3" y="9" width="7" height="24" rx="1" fill="var(--train-door)" />
    <rect x="90" y="9" width="7" height="24" rx="1" fill="var(--train-door)" />
    <rect y="25" width="100" height="10" fill="var(--train-stripe)" />
    <rect x="3" y="25" width="7" height="8" fill="var(--train-door)" />
    <rect x="90" y="25" width="7" height="8" fill="var(--train-door)" />
    <rect y="36" width="100" height="3" fill="var(--train-skirt)" />
    {label && (
      <text x="50" y="32.500" textAnchor="middle" fontSize={hindi ? 8 : 6.800} fontWeight="700" letterSpacing={hindi ? 0 : 0.5} fill="#ffffff">
        {label}
      </text>
    )}
    <Wheels x={8} />
    <Wheels x={72} />
    <rect x="100" y="10" width="3" height="26" fill="var(--train-wheel)" />
  </g>
);

const Train = () => (
  <svg viewBox="0 0 330 46">
    <Coach x={0} label="वन्दे भारत" hindi />
    <Coach x={103} label="VANDE BHARAT" pantograph />
    <g transform="translate(206 0)">
      <rect x="16" y="3" width="26" height="3" rx="1.500" fill="var(--train-door)" />
      <path d="M0 5H58C82 5 100 16 114 31l8 5c2 1.500 1 3-1 3H0z" fill="var(--train-body)" />
      <rect y="11" width="58" height="11" fill="var(--train-window)" />
      {[14, 26, 38].map((w) => (
        <rect key={w} x={w} y="13" width="10" height="7" rx="1" fill="var(--train-glass)" />
      ))}
      <path d="M58 11H60C74 11 87 17 98 28H66C60 28 58 25 58 22z" fill="var(--train-window)" />
      <path d="M63 14C74 14.500 83 19 90 25.500H67C64.500 25.500 63 24 63 22z" fill="var(--train-glass)" />
      <path d="M0 25H62C65 29 70 30 76 30H104L116 35H0z" fill="var(--train-stripe)" />
      <rect x="3" y="9" width="7" height="24" rx="1" fill="var(--train-door)" />
      <path d="M0 36H119L122 39H0z" fill="var(--train-skirt)" />
      <circle cx="108" cy="29.500" r="2" fill="#fff7c2" />
      <Wheels x={8} />
      <Wheels x={66} />
    </g>
  </svg>
);

export default function TrainScene() {
  return (
    <div className="scene" aria-hidden="true">
      <div className="scene-sun"><Rays /></div>
      <Birds />
      <div className="scene-city scene-city--far"><Skyline /><Skyline /></div>
      <div className="scene-city scene-city--near"><Skyline /><Skyline /></div>
      <div className="scene-rail" />
      <div className="scene-train">
        <div className="scene-train-bob"><Train /></div>
        <span className="scene-beam" />
      </div>
    </div>
  );
}
