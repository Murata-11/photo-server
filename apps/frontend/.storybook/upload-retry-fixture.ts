import { HttpResponse, delay, http } from 'msw';
import { createPhoto, resetStore } from '../src/mocks/scenarios';

let submissions = 0;
export function resetUploadRetryFixture() {
  submissions = 0;
  resetStore();
}
export const uploadRetryFixtureHandlers = [
  http.post('*/api/photos', async (info) => {
    submissions++;
    const scenario = new URLSearchParams(window.location.search).get(
      'uploadMock',
    );
    if (submissions !== 2 || scenario === 'success') {
      await delay(425);
      return;
    }
    await delay(600);
    if (scenario === 'unconfirmed') return HttpResponse.error();
    if (scenario === 'unconfirmed-committed') {
      await createPhoto(info);
      return HttpResponse.error();
    }
    if (scenario === 'upstream-503')
      return new HttpResponse('Service unavailable', { status: 503 });
    return HttpResponse.json(
      {
        code: 'HTTP_503',
        requestId: crypto.randomUUID(),
        message: '画像を処理できませんでした。時間をおいて再試行してください',
      },
      { status: 503 },
    );
  }),
];
