import { createPhotoReadClient } from '../../frontend/src/lib/photo-read-client';

type Fetcher = Parameters<typeof createPhotoReadClient>[0]['fetch'];
type ReadClient = ReturnType<typeof createPhotoReadClient>;
export type Preview =
  | { status: 'unconfigured' }
  | { status: 'loading' }
  | { status: 'empty' }
  | { status: 'failed' }
  | { status: 'ready'; count: number; name: string; thumbnailUrl: string };

export function localReadClient(
  rawOrigin: string | undefined,
  fetcher: Fetcher,
): ReadClient | null {
  if (
    !rawOrigin ||
    !/^http:\/\/127\.0\.0\.1:[1-9][0-9]{0,4}$/.test(rawOrigin)
  ) {
    return null;
  }
  try {
    return createPhotoReadClient({ origin: rawOrigin, fetch: fetcher });
  } catch {
    return null;
  }
}

export async function loadPreview(client: ReadClient): Promise<Preview> {
  try {
    const [identity, photos] = await Promise.all([
      client.getCurrentUser(),
      client.listPhotos(),
    ]);
    if (!identity.displayName || !Array.isArray(photos))
      return { status: 'failed' };
    const photo = photos[0];
    if (!photo) return { status: 'empty' };
    return {
      status: 'ready',
      count: photos.length,
      name: photo.name,
      thumbnailUrl: client.resolvePhotoUrl(photo.src),
    };
  } catch {
    return { status: 'failed' };
  }
}
