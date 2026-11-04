// Sunrise over India: monuments slide past behind the running train.
// All shapes are simplified silhouettes drawn for this app.

import { memo, useState } from 'react';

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

// Vande Bharat, side on: long and low, with a continuous dark window band, a slim blue belt
// that sweeps up around the windscreen, a smooth skirt hiding most of the wheels, and a
// long pointed cab at the front. A coach is about five times as long as it is tall.
const COACH_LENGTH = 142;
const CAB_LENGTH = 128;
const REAR_LENGTH = 8;
const GANGWAY = 1.500;
const CAB_BOGIES = [14, 74];
const COACH_BOGIES = [14, 104];
const WHEEL_GAP = 13;
const VIEW_HEIGHT = 44;
const WHEEL_CENTRE = 40.500;
const WHEEL_RADIUS = 3.500;
const WIDE_SCREEN = '(min-width: 640px)';

const TrainPaint = () => (
  <defs>
    <linearGradient id="vb-body" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor="#ffffff" />
      <stop offset="0.62" stopColor="#f3f6fb" />
      <stop offset="1" stopColor="#ccd5e4" />
    </linearGradient>
    <linearGradient id="vb-glass" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor="#1b2a55" />
      <stop offset="1" stopColor="#0b1433" />
    </linearGradient>
    <linearGradient id="vb-screen" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stopColor="#3b5588" />
      <stop offset="1" stopColor="#0c1636" />
    </linearGradient>
    <linearGradient id="vb-belt" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor="#2358d6" />
      <stop offset="1" stopColor="#123a9e" />
    </linearGradient>
  </defs>
);

// The frame that carries each pair of wheels, peeking out below the skirt
const Bogie = ({ x }) => (
  <rect x={x - 4} y="37.500" width={WHEEL_GAP + 8} height="3" rx="1" fill="#1a2240" />
);

const Coach = ({ x }) => (
  <g transform={`translate(${x} 0)`}>
    <rect y="6" width={COACH_LENGTH} height="30" fill="url(#vb-body)" />
    <rect y="6" width={COACH_LENGTH} height="1.200" fill="#b9c4d6" />
    <rect x="30" y="4.700" width="30" height="1.500" rx="0.700" fill="#c4cedd" />
    <rect x="84" y="4.700" width="30" height="1.500" rx="0.700" fill="#c4cedd" />
    <rect y="12" width={COACH_LENGTH} height="9" fill="url(#vb-glass)" />
    {[20, 34, 48, 62, 76, 90, 104, 118].map((w) => (
      <rect key={w} x={w} y="13.300" width="11.500" height="6.400" rx="0.800" fill="#4d6a9f" />
    ))}
    <rect y="25" width={COACH_LENGTH} height="4" fill="url(#vb-belt)" />
    <path d="M6 21.500V34.500M14 21.500V34.500M128 21.500V34.500M136 21.500V34.500" stroke="#a9b5c9" strokeWidth="0.500" />
    <rect y="35" width={COACH_LENGTH} height="3" fill="#27304d" />
    {COACH_BOGIES.map((bogie) => <Bogie key={bogie} x={bogie} />)}
    <rect x={COACH_LENGTH} y="9" width={GANGWAY} height="28" fill="#10183a" />
  </g>
);

// The plain rounded end of the last coach
const Rear = () => (
  <g>
    <path d="M8 6H5C2 6 0 8 0 11V33C0 36 1.500 38 4 38H8z" fill="url(#vb-body)" />
    <path d="M8 12H0.300V21H8z" fill="url(#vb-glass)" />
    <path d="M8 25H0V29H8z" fill="url(#vb-belt)" />
    <path d="M8 35H0.600C1.300 37 2.500 38 4 38H8z" fill="#27304d" />
    <rect x="0.700" y="31" width="2" height="2.400" rx="0.600" fill="#ff5a4f" />
  </g>
);

// Drawn facing right
const Cab = ({ transform }) => (
  <g transform={transform}>
    <path d="M0 6H46C72 6 96 15 118 28C124 31.500 128 33.500 128 36C128 37.500 126 38 123 38H0z" fill="url(#vb-body)" />
    <path d="M0 6H46C60 6 72 8.500 84 13L83 14C71 9.600 59 7.200 46 7.200H0z" fill="#b9c4d6" />
    <rect y="12" width="46" height="9" fill="url(#vb-glass)" />
    {[20, 34].map((w) => (
      <rect key={w} x={w} y="13.300" width="11.500" height="6.400" rx="0.800" fill="#4d6a9f" />
    ))}
    <path d="M6 21.500V34.500M14 21.500V34.500" stroke="#a9b5c9" strokeWidth="0.500" />
    <path d="M58 12C72 12 85 16 97 24C99 25.500 98 26.500 96 26.500H62C58.500 26.500 56 24 56 21V14C56 12.800 56.800 12 58 12z" fill="url(#vb-screen)" />
    <path d="M62 14.500C72 15 80 17.500 88 22.500" fill="none" stroke="#9db4dd" strokeWidth="0.700" opacity="0.7" />
    <path d="M0 25H46C50 25 52 26 54 28C56 29.500 59 30 63 30H104C110 30 118 31.500 126 35L127 36.500C118 34.500 108 33.500 100 33.500H60C52 33.500 48 29 44 29H0z" fill="url(#vb-belt)" />
    <path d="M46 7.200C50 7.200 52 9 52 12V24C52 26 53 27.500 55 28.500L50 27C47.500 26 46 24 46 21z" fill="url(#vb-belt)" />
    <path d="M0 35H119C124 35.400 127 36 128 36C128 37.500 126 38 123 38H0z" fill="#27304d" />
    <ellipse cx="111" cy="30.800" rx="3.200" ry="1.300" fill="#fff7c2" transform="rotate(24 111 30.800)" />
    {CAB_BOGIES.map((bogie) => <Bogie key={bogie} x={bogie} />)}
  </g>
);

const layoutTrain = (coaches) => {
  const firstCoach = REAR_LENGTH;
  const frontCab = firstCoach + coaches * (COACH_LENGTH + GANGWAY);
  return { firstCoach, frontCab, length: frontCab + CAB_LENGTH + 1 };
};

const Train = ({ coaches, layout }) => (
  <svg className="scene-train-body" viewBox={`0 0 ${layout.length} ${VIEW_HEIGHT}`}>
    <TrainPaint />
    <Rear />
    {Array.from({ length: coaches }, (_, i) => (
      <Coach key={i} x={layout.firstCoach + i * (COACH_LENGTH + GANGWAY)} />
    ))}
    <Cab transform={`translate(${layout.frontCab} 0)`} />
  </svg>
);

const Wheel = ({ cx }) => (
  <g className="scene-wheel">
    <circle cx={cx} cy={WHEEL_CENTRE} r={WHEEL_RADIUS} fill="#0d1635" />
    <circle cx={cx} cy={WHEEL_CENTRE} r="2.300" fill="#39435f" />
    <rect x={cx - 0.400} y={WHEEL_CENTRE - 2.300} width="0.800" height="4.600" fill="#8e9ab8" />
    <rect x={cx - 2.300} y={WHEEL_CENTRE - 0.400} width="4.600" height="0.800" fill="#8e9ab8" />
  </g>
);

// A separate strip, so only these few pixels redraw while the wheels turn. It sits
// behind the body, so the skirt hides the top of each wheel like on the real train.
const Wheels = ({ coaches, layout }) => {
  const bogies = [
    ...Array.from({ length: coaches }, (_, i) => COACH_BOGIES.map((bogie) => layout.firstCoach + i * (COACH_LENGTH + GANGWAY) + bogie)).flat(),
    ...CAB_BOGIES.map((bogie) => layout.frontCab + bogie),
  ];
  return (
    <svg className="scene-wheels" viewBox={`0 36 ${layout.length} 8`}>
      {bogies.flatMap((x) => [<Wheel key={x} cx={x} />, <Wheel key={x + WHEEL_GAP} cx={x + WHEEL_GAP} />])}
    </svg>
  );
};

const coachesForScreen = () => (window.matchMedia(WIDE_SCREEN).matches ? 3 : 2);

// The camera rides along with the train: it stays in view while the world rushes past.
// Never needs to redraw for the app's state, so it is memoized.
function TrainScene() {
  const [coaches] = useState(coachesForScreen);
  const layout = layoutTrain(coaches);
  const percent = (units) => `${(units / layout.length) * 100}%`;
  const sheenStart = 1;

  return (
    <div className="scene" aria-hidden="true">
      <div className="scene-sun"><Rays /></div>
      <Birds />
      <div className="scene-city scene-city--far"><Skyline /><Skyline /></div>
      <div className="scene-city scene-city--near"><Skyline /><Skyline /></div>
      <div className="scene-rail"><span className="scene-sleepers" /></div>
      <div className="scene-train" style={{ '--units': layout.length }}>
        <div className="scene-train-cruise">
          <div className="scene-train-bob">
            <Wheels coaches={coaches} layout={layout} />
            <Train coaches={coaches} layout={layout} />
            <span className="scene-sheen" style={{ left: percent(sheenStart), width: percent(layout.frontCab + 46 - sheenStart) }}><i /></span>
          </div>
          <span className="scene-beam" />
        </div>
      </div>
    </div>
  );
}

export default memo(TrainScene);
