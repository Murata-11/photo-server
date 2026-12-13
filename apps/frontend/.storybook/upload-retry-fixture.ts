import { HttpResponse, delay, http } from 'msw';
import { resetStore } from '../src/mocks/scenarios';
import { mockUploadRejection } from '../src/UploadRetryProposal';

let submissions = 0;
export function resetUploadRetryFixture() {
  submissions = 0;
  resetStore();
}
export const uploadRetryFixtureHandlers = [
  http.post('*/api/photos', async () => {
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
    return HttpResponse.json({ message: mockUploadRejection }, { status: 503 });
  }),
];
