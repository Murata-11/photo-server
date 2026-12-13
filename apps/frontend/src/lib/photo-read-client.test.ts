import { expect, it, vi } from 'vitest';
import type { operations } from './api.generated';
import { HttpResponseError } from './http-response-error';
import { createPhotoReadClient } from './photo-read-client';

type CurrentUser =
  operations['getCurrentUser']['responses'][200]['content']['application/json'];
type Photo =
  operations['listPhotos']['responses'][200]['content']['application/json'][number];

const user = { displayName: '利用者（試験）' } satisfies CurrentUser;
const photo = {
  id: 'fixture-1',
  src: '/api/photos/fixture-1/thumbnail',
  originalUrl: '/api/photos/fixture-1/original',
  name: 'sample.jpg',
  date: '',
  location: '',
  favorite: false,
  deleted: false,
  albums: [],
  createdAt: '2026-01-01T00:00:00.000Z',
} satisfies Photo;

it('loads the generated GET routes at the injected origin', async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(Response.json(user))
    .mockResolvedValueOnce(Response.json([photo]));
  const client = createPhotoReadClient({
    origin: 'http://127.0.0.1:33586',
    fetch,
  });
  expect(await client.getCurrentUser()).toEqual(user);
  expect(await client.listPhotos()).toEqual([photo]);
  const init = { method: 'GET', headers: { 'X-Photo-Request': '1' } };
  expect(fetch.mock.calls).toEqual([
    ['http://127.0.0.1:33586/api/me', init],
    ['http://127.0.0.1:33586/api/photos', init],
  ]);
});

it('keeps relative paths for the existing Web adapter and supports an empty list', async () => {
  const fetch = vi.fn().mockResolvedValue(Response.json([]));
  const client = createPhotoReadClient({ origin: null, fetch });
  expect(await client.listPhotos()).toEqual([]);
  expect(fetch.mock.calls[0]?.[0]).toBe('/api/photos');
  expect(client.resolvePhotoUrl(photo.src)).toBe(photo.src);
});

it('keeps Web HTTP errors, non-JSON responses and transport failure distinct', async () => {
  const unavailable = new TypeError('offline');
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json({ message: '未許可' }, { status: 403 }),
    )
    .mockResolvedValueOnce(new Response('upstream error', { status: 503 }))
    .mockRejectedValueOnce(unavailable);
  const client = createPhotoReadClient({ origin: null, fetch });
  await expect(client.getCurrentUser()).rejects.toBeInstanceOf(
    HttpResponseError,
  );
  await expect(client.getCurrentUser()).rejects.toMatchObject({
    status: 503,
    body: null,
  });
  await expect(client.listPhotos()).rejects.toBe(unavailable);
  expect(fetch).toHaveBeenCalledTimes(3);
});

it('retains the current empty-response and malformed-JSON behavior', async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(new Response(null, { status: 204 }))
    .mockResolvedValueOnce(new Response('not json'));
  const client = createPhotoReadClient({ origin: null, fetch });
  await expect(client.listPhotos()).resolves.toBeUndefined();
  await expect(client.getCurrentUser()).rejects.toBeInstanceOf(SyntaxError);
});

it('accepts only an explicit origin and generated media routes', () => {
  const fetch = vi.fn();
  const origin = 'https://example.test';
  const client = createPhotoReadClient({ origin, fetch });
  expect(client.resolvePhotoUrl(photo.src)).toBe(origin + photo.src);
  expect(
    client.resolvePhotoUrl(photo.originalUrl + '?disposition=inline'),
  ).toBe(origin + photo.originalUrl + '?disposition=inline');
  for (const path of [
    'https://example.test/media',
    '/outside',
    photo.src + '?unexpected=1',
  ]) {
    expect(() => client.resolvePhotoUrl(path)).toThrow(TypeError);
  }
  for (const invalid of [
    '',
    'https://example.test/path',
    'http://example.test',
    'https://example.test/?q=1',
  ]) {
    expect(() => createPhotoReadClient({ origin: invalid, fetch })).toThrow(
      TypeError,
    );
  }
  expect(fetch).not.toHaveBeenCalled();
});
