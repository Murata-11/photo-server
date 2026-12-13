import { http, HttpResponse } from 'msw';
import { type Photo } from '../src/mocks/data';
import { resetStore } from '../src/mocks/scenarios';

const travel = '旅行のアルバム';
const walk = '季節の散歩';
const colors = [
  ['#acccdf', '#557d9c', '#294660'],
  ['#b1d1b7', '#5c8767', '#355943'],
  ['#e1b1b7', '#ba6c83', '#6d4256'],
  ['#c8bbdf', '#7a69b2', '#514477'],
  ['#eed5a9', '#bc8957', '#724737'],
  ['#b7cfdf', '#768dbc', '#46618e'],
];
function fixture(id: number): Photo {
  const number = String(id).padStart(3, '0');
  const createdAt = new Date(Date.UTC(2026, 11, 12, 21 - id)).toISOString();
  const asset = new URL('./__issue65_preview/' + id, window.location.href).href;
  return {
    id: '00000000-0000-4000-8000-' + String(id).padStart(12, '0'),
    name: 'サンプル写真 ' + number,
    src: asset + '/thumbnail',
    originalUrl: asset + '/original',
    createdAt,
    date: createdAt.slice(0, 10),
    location: '撮影地なし',
    albums: [id === 1 || id === 3 || id === 6 ? travel : walk],
    favorite: id === 1 || id === 4 || id === 6,
    deleted: false,
  };
}

export function resetViewerScopeFixture() {
  // Deliberately do not return the API fixture in the display order.
  resetStore('normal', [4, 1, 6, 2, 3, 5].map(fixture));
}

export const viewerScopeFixtureHandlers = [
  http.get('*/__issue65_preview/:id/:kind', ({ params }) => {
    const id = Number(params.id);
    const palette = colors[id - 1];
    if (!Number.isInteger(id) || !palette)
      return new HttpResponse(null, { status: 404 });
    const [sky, hills, water] = palette;
    const image =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 560 440">' +
      '<rect width="560" height="440" fill="' +
      sky +
      '"/>' +
      '<circle cx="' +
      (80 + id * 55) +
      '" cy="120" r="42" fill="#fff3bf"/>' +
      '<path d="M0 270L140 132l94 121 110-73 216 87v173H0z" fill="' +
      hills +
      '"/>' +
      '<path d="M0 299q175-50 275 2t285-16v155H0z" fill="' +
      water +
      '"/>' +
      '<text x="280" y="389" text-anchor="middle" fill="white" font-size="50" font-family="sans-serif">' +
      String(id).padStart(3, '0') +
      '</text></svg>';
    return new HttpResponse(image, {
      headers: { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'no-store' },
    });
  }),
];
