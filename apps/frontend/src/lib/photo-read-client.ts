import type { operations } from './api.generated';
import { HttpResponseError } from './http-response-error';
import { readPaths } from './read-paths.generated';

type JsonResponse = {
  readonly ok: boolean;
  readonly status: number;
  json(): Promise<unknown>;
};
type GetFetch = (
  url: string,
  init: { method: 'GET'; headers: Record<string, string> },
) => Promise<JsonResponse>;
type ReadOperation = 'getCurrentUser' | 'listPhotos';
type ReadResult<K extends ReadOperation> =
  operations[K]['responses'][200]['content']['application/json'];

export async function jsonResponse<T>(response: JsonResponse): Promise<T> {
  if (!response.ok) {
    const body: unknown = await response.json().catch(() => null);
    throw new HttpResponseError(response.status, body);
  }
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

function explicitOrigin(value: string | null) {
  if (value === null) return ''; // The Web adapter explicitly uses same-origin paths.
  const url = new URL(value);
  const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  if (
    (url.protocol !== 'https:' && !(url.protocol === 'http:' && loopback)) ||
    url.username ||
    url.password ||
    url.pathname !== '/' ||
    url.search ||
    url.hash
  ) {
    throw new TypeError('Provide an HTTPS origin or a local HTTP origin');
  }
  return url.origin;
}

function matchesResource(path: string, template: string) {
  const [prefix, suffix] = template.split('{id}');
  return (
    prefix !== undefined &&
    suffix !== undefined &&
    path.startsWith(prefix) &&
    path.endsWith(suffix) &&
    /^[\w-]+$/.test(path.slice(prefix.length, path.length - suffix.length))
  );
}

export function createPhotoReadClient(options: {
  origin: string | null;
  fetch: GetFetch;
}) {
  const origin = explicitOrigin(options.origin);
  async function get<K extends ReadOperation>(operation: K) {
    const response = await options.fetch(origin + readPaths[operation], {
      method: 'GET',
      headers: { 'X-Photo-Request': '1' },
    });
    return jsonResponse<ReadResult<K>>(response);
  }

  return {
    getCurrentUser: () => get('getCurrentUser'),
    listPhotos: () => get('listPhotos'),
    resolvePhotoUrl(value: string) {
      const [path = '', query, ...extra] = value.split('?');
      const valid =
        extra.length === 0 &&
        ((matchesResource(path, readPaths.thumbnailPhoto) &&
          query === undefined) ||
          (matchesResource(path, readPaths.originalPhoto) &&
            (query === undefined ||
              query === 'disposition=inline' ||
              query === 'disposition=attachment')));
      if (!valid) throw new TypeError('Unexpected photo URL');
      return origin + value;
    },
  };
}
