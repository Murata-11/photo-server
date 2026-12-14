import { expect, it, vi } from 'vitest';
import { loadPreview, localReadClient } from './read-preview';

const origin = 'http://127.0.0.1:33589';

it('does not connect by default or accept a remote origin', () => {
  const fetcher = vi.fn();
  expect(localReadClient(undefined, fetcher)).toBeNull();
  expect(localReadClient('https://example.test', fetcher)).toBeNull();
  expect(localReadClient('http://127.0.0.1:70000', fetcher)).toBeNull();
  expect(fetcher).not.toHaveBeenCalled();
});

it('loads the fixture identity and empty list from the same reader', async () => {
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ displayName: '試験' }))
    .mockResolvedValueOnce(Response.json([]));
  const client = localReadClient(origin, fetcher);
  expect(client).not.toBeNull();
  if (!client) throw new Error('Missing test client');
  await expect(loadPreview(client)).resolves.toEqual({ status: 'empty' });
});

it('derives the thumbnail URL from the shared contract', async () => {
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ displayName: '試験' }))
    .mockResolvedValueOnce(
      Response.json([{ name: 'fixture.jpg', src: '/api/photos/a/thumbnail' }]),
    );
  const client = localReadClient(origin, fetcher);
  if (!client) throw new Error('Missing test client');
  await expect(loadPreview(client)).resolves.toEqual({
    status: 'ready',
    name: 'fixture.jpg',
    count: 1,
    thumbnailUrl: origin + '/api/photos/a/thumbnail',
  });
});

it('fails closed for a network error or incomplete identity response', async () => {
  const unavailable = localReadClient(
    origin,
    vi.fn().mockRejectedValue(new Error('offline')),
  );
  if (!unavailable) throw new Error('Missing test client');
  await expect(loadPreview(unavailable)).resolves.toEqual({ status: 'failed' });
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ displayName: '' }))
    .mockResolvedValueOnce(Response.json([]));
  const client = localReadClient(origin, fetcher);
  if (!client) throw new Error('Missing test client');
  await expect(loadPreview(client)).resolves.toEqual({ status: 'failed' });
});
