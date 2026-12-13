import { delay, http, HttpResponse } from 'msw';
import { seed, type Photo as MockPhoto } from '../src/mocks/data';

const count = 120;
const photos = Array.from({ length: count }, (_, i) => ({
  id: i + 1,
  createdAt: new Date(Date.UTC(2026, 11, 11 - Math.floor(i / 8))).toISOString(),
}));
const palettes = [
  ['#b5d6e3', '#fcddac', '#527f92', '#335b6a', '#90b3a7'],
  ['#91a6ce', '#f8cfc2', '#5d6f9c', '#354967', '#d9a9a1'],
  ['#bdd0be', '#f3e3ba', '#729281', '#395e57', '#acb894'],
  ['#557895', '#eaa889', '#516382', '#303955', '#b67f79'],
  ['#98c5db', '#eee2c3', '#5e8f9c', '#295a72', '#88aebd'],
  ['#d6bbb4', '#ffe0b3', '#9c7680', '#5a546c', '#c18b78'],
] as const;

function sampleImage(id: number) {
  const [sky, light, ridge, front, water] =
    palettes[id % palettes.length] ?? palettes[0];
  const p = (id * 37) % 100;
  const bend = (id * 19) % 105;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
  <defs>
    <linearGradient id="sky" x2="0" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="${sky}"/><stop offset="1" stop-color="${light}"/></linearGradient>
    <linearGradient id="water" x2="0" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="${water}"/><stop offset="1" stop-color="${front}"/></linearGradient>
  </defs>
  <path fill="url(#sky)" d="M0 0h400v400H0z"/>
  <circle cx="${80 + ((id * 71) % 235)}" cy="${86 + p / 2}" r="${24 + (id % 10)}" fill="${light}" opacity=".9"/>
  <path fill="${light}" opacity=".21" d="M0 146Q90 126 200 160T400 149v11Q295 186 200 175T0 163z"/>
  <path fill="${ridge}" opacity=".54" d="M0 232 51 166 ${125 + bend} ${125 + p / 2} 246 207 343 136 400 201V400H0z"/>
  <path fill="${ridge}" d="M0 249 73 210 ${156 + bend} ${173 - p / 2} 278 230 357 185 400 212V400H0z"/>
  <path fill="url(#water)" d="M0 261Q104 252 205 266T400 259v141H0z"/>
  <path d="M108 287h170M50 304h126m98 11h84m-198 18h104m-63 24h148" stroke="${light}" stroke-width="3" stroke-linecap="round" opacity=".22"/>
  <path fill="${front}" d="M0 306Q82 341 142 340l-20 10Q60 367 0 382zm400 24q-57 26-82 18l-21 12q44 4 103 31z"/>
  </svg>`;
}

export function photoLoadingBenchmarkFixture(): MockPhoto[] {
  const template = seed[0];
  if (!template) throw new Error('Missing photo seed');
  return photos.map(({ id, createdAt }) => ({
    ...template,
    id: `00000000-0000-4000-8000-${String(id).padStart(12, '0')}`,
    name: `計測用画像 ${String(id).padStart(3, '0')}`,
    createdAt,
    date: createdAt.slice(0, 10),
    src: new URL(`./__issue63_preview/thumb/${id}`, window.location.href).href,
    originalUrl: new URL(
      `./__issue63_preview/original/${id}`,
      window.location.href,
    ).href,
    albums: ['検証用アルバム'],
    favorite: id === 1,
    deleted: false,
  }));
}

export const photoLoadingFixtureHandlers = [
  http.get(
    '*/__issue63_preview/original/:tile',
    ({ params }) =>
      new HttpResponse(sampleImage(Number(params.tile)), {
        headers: {
          'Content-Type': 'image/svg+xml',
          'Cache-Control': 'no-store',
        },
      }),
  ),
  http.get('*/__issue63_preview/thumb/:tile', async ({ params }) => {
    const id = Number(params.tile);
    if (!Number.isSafeInteger(id) || id < 1 || id > count) {
      return new HttpResponse(null, { status: 404 });
    }
    // Storybook-only latency and failure. No calls reach the application's API.
    await delay(id === 2 ? 2150 : id === 5 ? 980 : 430 + (id % 4) * 150);
    if (id === 5) return new HttpResponse(null, { status: 503 });
    return new HttpResponse(sampleImage(id), {
      headers: { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'no-store' },
    });
  }),
];
