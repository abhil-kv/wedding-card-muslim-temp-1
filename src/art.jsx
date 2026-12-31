import React from 'react';

/* Wind: rotate a part around the point where it is attached. */
export function Sway({ x, y, d = 5, delay = 0, a = 2, children }) {
  return (
    <g className="sway" style={{ transformOrigin: `${x}px ${y}px`, '--d': `${d}s`, '--a': `${a}deg`, animationDelay: `${-delay}s` }}>
      {children}
    </g>
  );
}

const Leaf = ({ x, y, r, s = 1, c = '#7f9468' }) => (
  <g transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`}>
    <path d="M0 0C8-10 24-10 34 0C24 10 8 10 0 0Z" fill={c} />
    <path d="M2 0H28" stroke="#56694a" strokeWidth=".8" fill="none" />
  </g>
);

const Stem = ({ d, w = 2.5, c = '#6f7f52' }) => <path d={d} stroke={c} strokeWidth={w} fill="none" strokeLinecap="round" />;

const around = (n, fn) => Array.from({ length: n }, (_, i) => fn((360 / n) * i, i));

/* 1. Cherry blossom */
const Cherry = ({ x, y, s = 1, i = 0 }) => (
  <g transform={`translate(${x} ${y})`}>
    <Sway x={0} y={0} d={3 + (i % 4) * 0.5} delay={i * 0.7} a={7}>
      <g transform={`scale(${s}) rotate(${i * 29})`}>
        {around(5, (a) => (
          <path key={a} transform={`rotate(${a})`} d="M0 0C-12-5-13-19-5-20L0-16L5-20C13-19 12-5 0 0Z" fill={i % 3 ? '#efb3bd' : '#f7d3d6'} stroke="#cf7f8e" strokeWidth=".7" />
        ))}
        <circle r="3.4" fill="#b4515f" />
        {around(7, (a) => <circle key={a} cx="0" cy="-7" r="1" fill="#a8792a" transform={`rotate(${a})`} />)}
      </g>
    </Sway>
  </g>
);

export function CherryBranch() {
  const blooms = [[70,62,1.15],[104,92,.9],[46,104,.95],[152,120,1.1],[124,150,.85],[190,168,.95],[84,146,1.2],[36,170,1],[118,206,1.05],[60,214,.9],[168,216,.8],[210,212,.75],[28,56,.7]];
  return (
    <svg viewBox="0 0 240 300">
      <Sway x={0} y={300} d={6} a={2.2}>
        <Stem w={7} c="#7a5648" d="M-6 300C30 240 40 190 58 150S70 90 70 62" />
        <Stem w={4} c="#7a5648" d="M34 214C80 190 110 130 154 120" />
        <Stem w={3.5} c="#7a5648" d="M20 250C80 236 130 180 192 168" />
        <Stem w={2.5} c="#7a5648" d="M52 165C40 140 44 120 46 104M70 100C52 92 36 74 28 56M100 208C130 214 180 222 210 212" />
        <Leaf x={58} y={130} r={-20} /><Leaf x={112} y={146} r={30} /><Leaf x={140} y={200} r={-35} /><Leaf x={60} y={230} r={15} />
        {blooms.map(([x, y, s], i) => <Cherry key={i} x={x} y={y} s={s} i={i} />)}
        {[[90,40],[174,104],[214,156],[20,140]].map(([x, y]) => <ellipse key={x} cx={x} cy={y} rx="5" ry="7" fill="#d77f8f" />)}
      </Sway>
    </svg>
  );
}

/* 2. Mughal carnation: scalloped fan petals */
const Carnation = ({ x, y, s = 1 }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    {[-64,-32,0,32,64].map((a) => (
      <path key={a} transform={`rotate(${a})`} d="M0 6L-13-24Q-11-33-6-28Q0-38 6-28Q11-33 13-24Z" fill={a % 64 ? '#d9776f' : '#c65d5c'} stroke="#8f3b40" strokeWidth=".8" />
    ))}
    {[-30,0,30].map((a) => <path key={a} transform={`rotate(${a})`} d="M0 4L-6-15Q0-22 6-15Z" fill="#f0b6a6" />)}
    <path d="M-10 4Q0 0 10 4L5 18H-5Z" fill="#7f9468" />
  </g>
);

export function CarnationClump() {
  return (
    <svg viewBox="0 0 200 240">
      {[['M100 240C96 190 60 150 52 96',52,90,1.25,5,0],['M100 240C104 180 108 110 104 48',104,44,1.4,6,1.5],['M100 240C112 200 144 170 156 124',156,118,1.05,4.4,.8]].map(([d, x, y, s, dur, dl]) => (
        <Sway key={x} x={100} y={240} d={dur} delay={dl} a={3}>
          <Stem d={d} />
          <Leaf x={(x + 100) / 2} y={(y + 240) / 2} r={-145} /><Leaf x={(x + 100) / 2 + 2} y={(y + 240) / 2 - 16} r={-35} />
          <Carnation x={x} y={y} s={s} />
        </Sway>
      ))}
      <Leaf x={100} y={238} r={-160} s={2} c="#9a6a52" /><Leaf x={100} y={238} r={-20} s={2} c="#8aa072" />
    </svg>
  );
}

/* 3. Garden rose, hanging from the top corner */
const Rose = ({ x, y, s = 1, i = 0 }) => (
  <g transform={`translate(${x} ${y})`}>
    <Sway x={0} y={-20} d={4 + i * 0.6} delay={i} a={6}>
      <g transform={`scale(${s})`}>
        {around(6, (a) => <circle key={a} cx="0" cy="-13" r="12" transform={`rotate(${a})`} fill="#e89a9b" stroke="#b9646c" strokeWidth=".8" />)}
        {around(5, (a) => <circle key={a} cx="0" cy="-7" r="8.5" transform={`rotate(${a + 30})`} fill="#dd8188" stroke="#a84e59" strokeWidth=".7" />)}
        <circle r="8" fill="#c96571" />
        <path d="M-4 1C-4-5 5-5 4 1S-2 5-1 0" stroke="#8c3743" strokeWidth="1.2" fill="none" />
      </g>
    </Sway>
  </g>
);

export function RoseVine() {
  return (
    <svg viewBox="0 0 240 220">
      <Sway x={240} y={0} d={7} a={1.8}>
        <Stem w={3.5} d="M250 4C190 30 130 14 56 46M238 0C226 60 196 90 196 160M170 28C150 60 130 74 116 96" />
        {[[210,30,110],[168,20,200],[136,34,130],[100,30,215],[76,48,120],[214,84,160],[190,110,40],[210,140,120],[146,70,190],[126,92,60],[180,50,75]].map(([x, y, r], i) => <Leaf key={i} x={x} y={y} r={r} c={i % 2 ? '#8aa072' : '#667d58'} />)}
        <Rose x={196} y={40} s={1.3} i={0} /><Rose x={128} y={32} s={0.9} i={1} /><Rose x={204} y={116} s={0.85} i={2} />
        <Rose x={60} y={50} s={0.65} i={3} /><Rose x={118} y={98} s={0.6} i={1} /><Rose x={196} y={164} s={0.55} i={2} />
      </Sway>
    </svg>
  );
}

/* 4. Coral lily, reaching in from the middle of the right side */
const Lily = ({ x, y, s = 1, r = 0 }) => (
  <g transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`}>
    {around(6, (a, i) => (
      <g key={a} transform={`rotate(${a})`}>
        <path d="M0 0C-14-12-10-34 0-44C10-34 14-12 0 0Z" fill={i % 2 ? '#e9925f' : '#f2ad77'} stroke="#a8502f" strokeWidth=".8" />
        <path d="M0-4V-32" stroke="#b85a35" strokeWidth=".9" />
      </g>
    ))}
    {[-40,0,40].map((a) => <g key={a} transform={`rotate(${a})`}><path d="M0 0V-22" stroke="#7a4a20" strokeWidth="1" /><ellipse cy="-23" rx="2" ry="3.5" fill="#7a3a1f" /></g>)}
  </g>
);

export function LilySpray() {
  return (
    <svg viewBox="0 0 200 220">
      <Sway x={200} y={180} d={5.5} delay={2} a={3.5}>
        <Stem d="M204 186C170 180 130 150 88 108M160 164C144 120 146 80 132 48M140 150C110 176 84 176 58 166" />
        <Leaf x={172} y={176} r={160} s={1.7} /><Leaf x={154} y={140} r={-120} s={1.4} c="#667d58" /><Leaf x={116} y={134} r={195} s={1.2} />
        <Sway x={88} y={108} d={3.6} a={5}><Lily x={82} y={100} s={1.15} r={-20} /></Sway>
        <Sway x={132} y={48} d={4.2} delay={1} a={6}><Lily x={132} y={46} s={0.8} r={15} /></Sway>
        <ellipse cx="54" cy="164" rx="14" ry="7" transform="rotate(20 54 164)" fill="#e9925f" />
      </Sway>
    </svg>
  );
}

/* Right bottom: chhatri pavilion, two deer, cypress, lavender and daisies */
const Deer = ({ x, y, s = 1, flip }) => (
  <g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`}>
    <g stroke="#8a5a32" strokeWidth="3.4" strokeLinecap="round" fill="none">
      <path d="M-18 8L-21 38M-9 10L-8 38M14 8L13 38M22 6L25 38" />
    </g>
    <path d="M-26-4C-20-15 10-12 20-13L25-34C27-42 38-42 40-34L50-29Q50-24 43-25L35-24L30-4C30 10 16 14 0 13C-20 14-30 8-26-4Z" fill="#c4834a" stroke="#8a5a32" strokeWidth="1" />
    <path d="M-20 8Q0 17 22 7L28-6L35-23Q28-6 14 2Q-4 8-20 8Z" fill="#f3dfbf" />
    <path d="M27-39Q16-52 17-40Q19-35 27-35ZM34-41Q36-56 41-48Q42-42 37-37Z" fill="#c4834a" stroke="#8a5a32" />
    <path d="M-26-4L-33-9L-28 4Z" fill="#f3dfbf" />
    <circle cx="36" cy="-32" r="1.8" fill="#2e1c10" /><circle cx="49" cy="-27.5" r="2" fill="#2e1c10" />
    {[[-14,-6],[-5,-8],[4,-5],[-9,0],[11,-8],[0,1]].map(([cx, cy]) => <circle key={cx + ':' + cy} cx={cx} cy={cy} r="1.6" fill="#fbeed6" />)}
  </g>
);

export function Pavilion() {
  return (
    <svg viewBox="0 0 260 320">
      {/* cypress */}
      <Sway x={236} y={300} d={6.5} a={2.5}>
        <path d="M236 70C256 130 262 220 246 296H226C210 220 216 130 236 70Z" fill="#5f7454" />
        <path d="M236 92V292M236 150l-10-16M236 190l12-18M236 232l-13-20" stroke="#45583c" fill="none" />
      </Sway>
      {/* pavilion */}
      <g stroke="#8d6440" strokeWidth="1.3">
        <path d="M58 122C58 78 92 66 130 44C168 66 202 78 202 122Z" fill="#ead9b8" />
        <path d="M130 46C112 70 92 88 92 122M130 46C148 70 168 88 168 122M130 46V122" fill="none" />
        <path d="M130 44V22" /><circle cx="130" cy="32" r="5" fill="#c79a45" /><circle cx="130" cy="20" r="3" fill="#c79a45" />
        <path d="M46 122H214L206 138H54Z" fill="#c99b77" />
        <path fillRule="evenodd" fill="#dcb795" d="M60 138H200V198H60ZM70 198C70 178 84 180 88 168C96 156 108 166 130 144C152 166 164 156 172 168C176 180 190 178 190 198Z" />
        <path d="M60 196H72V292H60ZM188 196H200V292H188Z" fill="#d4a985" />
        <path d="M54 190H78V200H54ZM182 190H206V200H182ZM54 282H78V294H54ZM182 282H206V294H182Z" fill="#b98562" />
        <path d="M42 294H218V306H42Z" fill="#c99b77" />
      </g>
      <Deer x={138} y={253} s={1.15} />
      <Deer x={90} y={272} s={0.68} />
      {/* bushes */}
      {[[36,302,22],[70,310,18],[104,312,15],[150,312,17],[186,306,21],[222,302,26],[250,308,20]].map(([x, y, r], i) => <circle key={x} cx={x} cy={y} r={r} fill={i % 2 ? '#8aa072' : '#6f8660'} />)}
      {/* lavender */}
      {[[198,206],[214,184],[228,226],[182,246]].map(([x, y], i) => (
        <Sway key={x} x={214} y={306} d={3.4 + i * 0.5} delay={i} a={4}>
          <Stem w={1.6} d={`M214 306Q${x} ${y + 50} ${x} ${y}`} />
          {[0,1,2,3,4,5,6].map((k) => <ellipse key={k} cx={x + (k % 2 ? 4 : -4)} cy={y + k * 6} rx="3.4" ry="5" fill={k % 3 ? '#9a7fae' : '#7d6397'} />)}
        </Sway>
      ))}
      {/* white daisies */}
      {[[26,268],[48,246],[66,284],[166,296],[244,272]].map(([x, y], i) => (
        <Sway key={x} x={x} y={310} d={3 + i * 0.4} delay={i * 0.6} a={5}>
          <Stem w={1.5} d={`M${x} 310Q${x - 8} ${(y + 310) / 2} ${x} ${y}`} />
          <g transform={`translate(${x} ${y})`}>
            {around(9, (a) => <ellipse key={a} cy="-7" rx="2.8" ry="6.5" transform={`rotate(${a})`} fill="#fffaf0" stroke="#c9a9a0" strokeWidth=".6" />)}
            <circle r="3.6" fill="#d6a12f" />
          </g>
        </Sway>
      ))}
    </svg>
  );
}

export function ButterflyShape({ color, edge }) {
  const wing = (
    <>
      <path d="M0 0C6-22 30-28 30-14C30-4 16 2 0 0Z" fill={color} stroke={edge} strokeWidth="1.6" />
      <path d="M0 1C16 0 27 8 20 18C13 26 2 14 0 1Z" fill={color} stroke={edge} strokeWidth="1.6" />
      <circle cx="20" cy="-13" r="3" fill="#fff6e6" /><circle cx="14" cy="11" r="2.2" fill="#fff6e6" />
    </>
  );
  return (
    <svg viewBox="-34 -30 68 60">
      <g className="wing">{wing}</g>
      <g transform="scale(-1 1)"><g className="wing">{wing}</g></g>
      <ellipse rx="2.4" ry="12" fill="#4a2f24" />
      <path d="M-1-11Q-4-20-9-22M1-11Q4-20 9-22" stroke="#4a2f24" strokeWidth="1" fill="none" />
    </svg>
  );
}
