import { api } from './api';
import type { components } from './api.generated';
import { HttpResponseError } from './http-response-error';

type Photo = components['schemas']['Photo'];
type Result =
  | { kind: 'album-added'; photo: Photo }
  | { kind: 'album-failed' | 'album-unconfirmed'; photo?: Photo }
  | { kind: 'album-missing' };

export async function addUploadedPhotoToAlbum(
  photo: Photo,
  album: string,
): Promise<Result> {
  try {
    const result: unknown = await api.addAlbum(photo.id, album);
    if (result !== undefined) throw new Error('Expected a 204 response');
    return {
      kind: 'album-added',
      photo: {
        ...photo,
        albums: [...new Set([...photo.albums, album])].sort(),
      },
    };
  } catch (error) {
    // An interrupted response is not evidence that membership failed.
    // Read existing state by ID; never repeat the upload or the write here.
    const [photos, albums] = await Promise.allSettled([
      api.list(),
      api.albums(),
    ]);
    if (
      albums.status === 'fulfilled' &&
      Array.isArray(albums.value) &&
      !albums.value.includes(album)
    )
      return { kind: 'album-missing' };
    const confirmed =
      photos.status === 'fulfilled' && Array.isArray(photos.value)
        ? photos.value.find(({ id }) => id === photo.id)
        : undefined;
    if (confirmed && Array.isArray(confirmed.albums)) {
      return {
        kind:
          !confirmed.deleted && confirmed.albums.includes(album)
            ? 'album-added'
            : 'album-failed',
        photo: confirmed,
      };
    }
    return {
      kind:
        error instanceof HttpResponseError &&
        error.isApplicationResponse &&
        [400, 401, 403, 404].includes(error.status)
          ? 'album-failed'
          : 'album-unconfirmed',
    };
  }
}
