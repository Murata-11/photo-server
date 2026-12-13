import { HttpResponse, delay, http } from 'msw';
import {
  addPhotoAlbum,
  createPhoto,
  deleteAlbum,
  resetStore,
  seedEmptyAlbum,
} from '../src/mocks/scenarios';

export const albumTarget = '週末の小旅行';
const scenario = () =>
  new URLSearchParams(window.location.search).get('albumAddMock');
let attachments = 0;
let uploads = 0;
let unreadable = false;
export function resetAlbumAddFixture() {
  resetStore('normal', []);
  if (scenario() !== 'created') seedEmptyAlbum(albumTarget);
  attachments = 0;
  uploads = 0;
  unreadable = false;
}
export const albumAddFixtureHandlers = [
  http.get('*/api/photos', () => {
    if (unreadable && scenario() === 'unconfirmed') return HttpResponse.error();
  }),
  http.post('*/api/photos', async (info) => {
    uploads++;
    await delay(200);
    if (uploads !== 2 || scenario() !== 'retry') return createPhoto(info);
    return HttpResponse.json(
      {
        code: 'HTTP_503',
        requestId: crypto.randomUUID(),
        message: '画像を処理できませんでした',
      },
      { status: 503 },
    );
  }),
  http.put('*/api/photos/:id/albums', async (info) => {
    attachments++;
    const mode = scenario();
    if (attachments === 1 && mode === 'missing') {
      await deleteAlbum({
        ...info,
        request: new Request(new URL('/api/albums', info.request.url), {
          method: 'DELETE',
          body: JSON.stringify({ name: albumTarget }),
        }),
      });
      return addPhotoAlbum(info);
    }
    if (attachments !== 2) return addPhotoAlbum(info);
    if (mode === 'partial') {
      await delay(220);
      return HttpResponse.json(
        { message: '所属を保存できませんでした' },
        { status: 500 },
      );
    }
    if (mode === 'unconfirmed' || mode === 'committed') {
      await addPhotoAlbum(info);
      unreadable = true;
      return HttpResponse.error();
    }
    return addPhotoAlbum(info);
  }),
];
