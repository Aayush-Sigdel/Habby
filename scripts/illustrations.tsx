// Draw Flow’s original vector artwork once. Static landscape paths and petals
// would otherwise dispatch a separate native SVG layout event per shape.
// Mango's waving hand and blinking eyes stay on separate animated layers.
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import React from 'react';
const {
  renderToStaticMarkup,
}: { renderToStaticMarkup: (node: React.ReactElement) => string } = require('react-dom/server');
const ink = '#142F40';
function mango(mood: 'hello' | 'happy' | 'cheer' | 'quiet') {
  const cheer = mood === 'cheer',
    quiet = mood === 'quiet',
    hello = mood === 'hello',
    paint = 'mango';
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <defs>
        <linearGradient id={paint} x1="0%" y1="0%" x2="20%" y2="100%">
          <stop offset="0" stopColor="#FFF4AB" />
          <stop offset="0.65" stopColor="#FFD268" />
          <stop offset="1" stopColor="#FFA354" />
        </linearGradient>
      </defs>
      <path
        d="M59 43Q55 28 72 17"
        fill="none"
        stroke="#167656"
        strokeWidth="4.5"
        strokeLinecap="round"
      />
      <path d="M60 31Q58 7 87 7Q86 30 60 31" fill="#00835F" />
      <path d="M60 31Q57 11 34 15Q37 33 60 31" fill="#3ABA72" />
      <path
        d="M60 32Q54 23 45 21M62 28L77 15"
        stroke="#1D7953"
        strokeWidth="1.8"
        strokeLinecap="round"
        fill="none"
      />
      <g fill="#FFA354" stroke="#D17536" strokeWidth="1.8">
        <path d="M33 88C28 100 26 110 34 112Q43 115 50 100M85 88C92 102 95 110 86 112Q77 115 69 100" />
        <path
          d={
            cheer
              ? 'M24 62Q17 64 11 51C4 41 -4 51 3 61Q12 75 23 77M96 62Q103 64 109 51C116 41 124 51 117 61Q108 75 97 77'
              : 'M24 63C-2 65 2 91 14 82L24 76Z'
          }
        />
        {!cheer && !hello && <path d="M96 63C122 65 118 91 106 82L96 76Z" />}
      </g>
      <path
        d="M15 75C15 50 34 30 60 30S105 50 105 75Q105 103 60 103T15 75Z"
        fill={'url(#' + paint + ')'}
        stroke="#D17536"
        strokeWidth="1.8"
      />
      <path
        d="M27 56Q34 41 50 39"
        stroke="#FFF"
        opacity="0.8"
        strokeWidth="5"
        strokeLinecap="round"
        fill="none"
      />
      {(cheer || quiet) && (
        <path
          d={
            cheer ? 'M36 66Q43 51 50 66M70 66Q77 51 84 66' : 'M36 61Q43 72 50 61M70 61Q77 72 84 61'
          }
          stroke={ink}
          strokeWidth="4"
          strokeLinecap="round"
          fill="none"
        />
      )}
      <g fill="#FF825C">
        <ellipse cx="32" cy="77" rx="7" ry="4" />
        <ellipse cx="88" cy="77" rx="7" ry="4" />
      </g>
      {cheer ? (
        <>
          <path d="M50 73Q60 71 70 73C70 89 50 89 50 73Z" fill={ink} />
          <path d="M54 82Q60 76 66 82Q60 88 54 82Z" fill="#FF997C" />
        </>
      ) : (
        <path
          d="M54 75Q60 83 66 75"
          fill="none"
          stroke={ink}
          strokeLinecap="round"
          strokeWidth="3.3"
        />
      )}
      {quiet && (
        <path
          d="M29 83Q39 96 50 87M91 83Q81 96 70 87"
          stroke="#F29B47"
          strokeWidth="9"
          strokeLinecap="round"
          fill="none"
        />
      )}
    </svg>
  );
}
const arm = (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="94 39 26 40">
    <path
      d="M94 63Q105 60 106 47C107 36 120 39 119 51Q116 73 96 78Z"
      fill="#FFA354"
      stroke="#D17536"
      strokeWidth="1.8"
    />
  </svg>
);
const eyes = (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 44 20">
    <g fill={ink}>
      <rect width="10" height="20" rx="5" />
      <rect x="34" width="10" height="20" rx="5" />
    </g>
    <g fill="#FFF">
      <ellipse cx="3.5" cy="4.5" rx="1.5" ry="2.1" />
      <ellipse cx="37.5" cy="4.5" rx="1.5" ry="2.1" />
    </g>
  </svg>
);
function Bloom({ x, y, k = 1, c = '#FFAB5E' }: { x: number; y: number; k?: number; c?: string }) {
  return (
    <g transform={`translate(${x},${y}) scale(${k})`}>
      <path d="M0 1 Q-2 12 2 18M1 15Q4 8 8 10" stroke="#378E67" fill="none" strokeWidth="2" />
      {[0, 72, 144, 216, 288].map((a) => (
        <ellipse key={a} cy={-4} rx={3.4} ry={4.7} fill={c} transform={`rotate(${a})`} />
      ))}
      <circle r={3.2} fill="#FFCE5D" />
    </g>
  );
}
function Pine({ x, y, k, c }: { x: number; y: number; k: number; c: string }) {
  return (
    <path
      transform={`translate(${x},${y}) scale(${k})`}
      d="M0 0L-10 22H-5L-14 36H-8L-17 53H17L8 36H14L5 22H10Z"
      fill={c}
    />
  );
}

function garden(mini = false, focus = false, evening = false) {
  const air = 'sky',
    blend = 'trees';
  const sky = evening ? '#253F66' : focus ? '#1A6391' : '#BCECE6';
  const hill = evening ? '#2F5676' : '#97D9B5';
  const grass = evening ? '#204261' : '#5EBD93';
  const base = evening ? '#152F4F' : '#239579';

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={mini ? '0 0 360 155' : '0 0 360 335'}
      preserveAspectRatio={mini ? 'none' : 'xMidYMid slice'}
    >
      <defs>
        <linearGradient id={air} x1="0%" x2="0%" y1="0%" y2="100%">
          <stop offset="0" stopColor={sky} />
          <stop offset="1" stopColor={evening ? '#BC9CA4' : focus ? '#75EACC' : '#FFF5C9'} />
        </linearGradient>
      </defs>
      <rect width={360} height={340} fill={mini ? '#D5F3E8' : 'url(#' + air + ')'} />
      <g transform={mini ? 'translate(111,-58) scale(0.65)' : 'translate(0,0)'}>
        <circle cx="268" cy="116" r="46" fill="#FFF4BE" opacity="0.55" />
        <circle cx="268" cy="116" r="36" fill="#FFD27D" />
        {evening && <circle cx="253" cy="103" r="34" fill={sky} />}
        <g fill={evening ? '#FDD2D5' : '#FFFEF5'} opacity={focus ? 0.36 : 0.9}>
          <path d="M-13 115H100C99 105 93 100 80 100C72 73 39 72 32 94Q16 90 13 105Q-2 104 -13 115" />
          <path d="M260 150H371V116Q351 107 341 122C329 103 296 115 295 132Q270 128 260 150" />
          <path d="M132 67H197Q191 58 179 59C169 42 151 49 148 59Q137 58 132 67" />
        </g>
        {!mini && !focus && (
          <path
            d="M187 108Q192 106 197 112Q200 105 206 105M111 141Q116 139 119 145Q122 139 127 140"
            stroke={ink}
            strokeWidth="2"
            fill="none"
            strokeLinecap="round"
          />
        )}
        <path d="M0 206Q66 133 171 201Q280 132 360 174V340H0" fill={hill} />
        <path d="M0 197Q88 192 230 244Q293 181 360 186V340H0" fill={grass} />
        <Pine x={47} y={145} c={base} k={1.3} />
        <Pine x={17} y={133} c={base} k={1.85} />
        <Pine x={322} y={148} c={base} k={1.5} />
        <Pine x={345} y={181} c={base} k={1.1} />
        <path d="M0 239Q147 200 360 255V340H0" fill={evening ? '#1E4364' : '#B6DE8B'} />
        <path
          d="M0 287Q109 239 160 277Q234 241 360 211V340H0"
          fill={evening ? '#173255' : '#80CC91'}
        />
        <path
          d="M205 242Q58 255 178 286Q214 302 121 335H232Q303 303 210 280Q116 260 205 242"
          fill={evening ? '#536383' : '#FFF1C0'}
        />
        <path
          d="M-20 253Q15 234 34 257Q61 235 85 266Q108 263 123 297L158 315L106 350H-20M371 245Q329 225 310 264Q279 252 265 286L234 339H380"
          fill={base}
        />
        <g fill={evening ? '#152B47' : '#0D775F'}>
          <path d="M0 335V260Q40 268 49 315Q65 283 98 285Q99 309 82 327Q121 299 142 331L154 351M258 335Q243 312 269 296Q270 317 289 322Q277 290 313 284Q315 299 309 313Q326 262 361 265V337" />
        </g>
        <Bloom x={61} y={269} c="#FFFDF2" />
        <Bloom x={95} y={285} k={0.8} />
        <Bloom x={29} y={300} k={1.5} />
        <Bloom x={297} y={264} k={1.2} />
        <Bloom x={330} y={288} k={1.35} c="#FFFDF2" />
        <Bloom x={278} y={309} c="#FFFDF2" k={0.7} />
      </g>
      {mini && (
        <>
          <defs>
            <linearGradient id={blend} x1="0%" x2="100%" y1="0%" y2="0%">
              <stop offset="0.48" stopColor="#D5F3E8" />
              <stop offset="0.74" stopColor="#D5F3E8" stopOpacity={0} />
            </linearGradient>
          </defs>
          <rect width={360} height={155} fill={'url(#' + blend + ')'} />
        </>
      )}
    </svg>
  );
}

const folder = 'assets/illustrations';
mkdirSync(folder, { recursive: true });
function write(
  name: string,
  art: React.ReactElement,
  width: number,
  height: number,
  transparent = false,
) {
  const svg = renderToStaticMarkup(art);
  const png = execFileSync('rsvg-convert', ['-w', String(width), '-h', String(height)], {
    input: svg,
    maxBuffer: 8 * 1024 * 1024,
  });
  execFileSync(
    'magick',
    [
      'png:-',
      '-strip',
      '-depth',
      '8',
      '-define',
      'png:compression-level=9',
      (transparent ? 'png32:' : 'png24:') + folder + '/' + name + '.png',
    ],
    { input: png },
  );
}

write('meadow', garden(), 1440, 1340);
write('mini', garden(true), 1080, 465);
write('focus', garden(false, true), 1440, 1340);
write('evening', garden(false, true, true), 1440, 1340);
for (const pose of ['hello', 'happy', 'cheer', 'quiet'] as const) {
  const size = pose === 'hello' ? 720 : 360;
  write(pose, mango(pose), size, size, true);
}
write('arm', arm, 156, 240, true);
write('eyes', eyes, 264, 120, true);

// A small complete pose travels inside the JS bundle. A broken connection in
// Expo Go cannot turn Mango into an empty space or a face without eyes.
const fallback = execFileSync('rsvg-convert', ['-w', '180', '-h', '180'], {
  input: renderToStaticMarkup(mango('quiet')),
});
writeFileSync(
  folder + '/fallback.json',
  JSON.stringify({ uri: 'data:image/png;base64,' + fallback.toString('base64') }) + '\n',
);
