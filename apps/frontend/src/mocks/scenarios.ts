import { HttpResponse, delay, type HttpResponseResolver } from 'msw';
import { seed, type Photo } from './data';
import { resetWishes } from './wish-scenarios';

export {
  createWish,
  listWishMemos,
  listWishes,
  updateWish,
} from './wish-scenarios';
let photos = structuredClone(seed);
let albums: string[] = [...new Set(seed.flatMap((p) => p.albums))];
let mode: 'normal' | 'empty' | 'error' | 'loading' = 'normal';
export function resetStore(
  next: typeof mode = 'normal',
  initialPhotos: Photo[] = seed,
) {
  resetWishes();
  photos = next === 'empty' ? [] : structuredClone(initialPhotos);
  mode = next;
  membershipMode = 'normal';
  bulkMode = 'normal';
  trashMode = 'normal';
  trashCommitted = false;
  uploadMode = 'normal';
  albumDeletionMode = 'normal';
  albumDeletionCommitted = false;
  bulkCommitted = false;
  albums =
    next === 'empty'
      ? []
      : [...new Set(initialPhotos.flatMap((p) => p.albums))];
}
export function seedEmptyAlbum(name: string) {
  albums.push(name);
}
export const listPhotos: HttpResponseResolver = async () => {
  if (albumDeletionMode === 'refresh' && albumDeletionCommitted) {
    albumDeletionMode = 'normal';
    return HttpResponse.json(
      { message: '一覧を更新できませんでした' },
      { status: 500 },
    );
  }
  if (trashMode === 'refresh' && trashCommitted) {
    trashMode = 'normal';
    return HttpResponse.json(
      { message: '写真を読み込めませんでした' },
      { status: 500 },
    );
  }
  await delay(mode === 'loading' ? 60000 : 180);
  return mode === 'error' || (bulkMode === 'refresh' && bulkCommitted)
    ? HttpResponse.json(
        { message: '写真を読み込めませんでした' },
        { status: 500 },
      )
    : HttpResponse.json(photos);
};
export const createPhoto: HttpResponseResolver = async ({ request }) => {
  const form = await request.formData().catch(() => null);
  const file = form?.get('file');
  if (!(file instanceof File)) return new HttpResponse(null, { status: 400 });
  if (uploadMode === 'saving') await delay('infinite');
  const uploadError = {
    pixels: [422, '6,000万画素以下の画像を選んでください'],
    corrupt: [422, '画像を読み込めません。破損していない画像を選んでください'],
    mismatch: [422, '画像の形式と内容が一致しません'],
    multiple: [422, '複数画像・アニメーション・動画には対応していません'],
    unsupported: [415, 'JPEG・PNG・WebPの静止画像を選んでください'],
    busy: [503, '画像を処理できませんでした。時間をおいて再試行してください'],
  } as const;
  if (uploadMode !== 'normal' && uploadMode !== 'saving') {
    const [status, message] = uploadError[uploadMode];
    return HttpResponse.json(
      { code: 'HTTP_' + status, requestId: crypto.randomUUID(), message },
      { status },
    );
  }
  const src = URL.createObjectURL(file);
  const p: Photo = {
    id: crypto.randomUUID(),
    src,
    originalUrl: src,
    createdAt: new Date().toISOString(),
    name: file.name,
    date: '2026-11-10',
    location: '追加した写真',
    favorite: false,
    deleted: false,
    albums: [],
  };
  photos.unshift(p);
  return HttpResponse.json(p);
};
export const updatePhoto: HttpResponseResolver = async ({
  request,
  params,
}) => {
  const photo = photos.find((p) => p.id === params.id);
  if (!photo) return new HttpResponse(null, { status: 404 });
  const body = (await request.json()) as Record<string, unknown>;
  if (
    Object.keys(body).some((k) => !['favorite', 'deleted'].includes(k)) ||
    ('favorite' in body && typeof body.favorite !== 'boolean') ||
    ('deleted' in body && typeof body.deleted !== 'boolean')
  )
    return new HttpResponse(null, { status: 400 });
  Object.assign(photo, body);
  return HttpResponse.json(photo);
};

export const listAlbums: HttpResponseResolver = () =>
  HttpResponse.json([
    ...new Set([...albums, ...photos.flatMap((p) => p.albums)]),
  ]);
export const createAlbum: HttpResponseResolver = async ({ request }) => {
  const { name } = (await request.json()) as { name: string };
  albums.push(name);
  return HttpResponse.json(name);
};
export const getCurrentUser: HttpResponseResolver = () =>
  HttpResponse.json({ displayName: 'Storybook利用者' });
export const originalPhoto: HttpResponseResolver = () =>
  new HttpResponse(null, { status: 404 });
export const thumbnailPhoto: HttpResponseResolver = () =>
  new HttpResponse(null, { status: 404 });

// Review fixtures only. The production API and DB migration are a later PR.
let membershipMode: 'normal' | 'saving' | 'error' | 'partial' = 'normal';
const changeMembership: HttpResponseResolver = async ({ request, params }) => {
  await delay(membershipMode === 'saving' ? 60000 : 180);
  if (
    membershipMode === 'error' ||
    (membershipMode === 'partial' && request.method === 'DELETE')
  )
    return HttpResponse.json(
      { message: '所属を保存できませんでした' },
      { status: 500 },
    );
  const photo = photos.find((p) => p.id === params.id);
  const body = (await request.json().catch(() => null)) as {
    name?: unknown;
  } | null;
  if (
    !body ||
    Object.keys(body).join() !== 'name' ||
    typeof body.name !== 'string' ||
    !body.name.length ||
    body.name.length > 100
  )
    return new HttpResponse(null, { status: 400 });
  const known = new Set([...albums, ...photos.flatMap((p) => p.albums)]);
  if (!photo || !known.has(body.name))
    return new HttpResponse(null, { status: 404 });
  photo.albums =
    request.method === 'PUT'
      ? [...new Set([...photo.albums, body.name])].sort()
      : photo.albums.filter((n) => n !== body.name);
  return new HttpResponse(null, { status: 204 });
};
export const addPhotoAlbum = changeMembership;
export const removePhotoAlbum = changeMembership;

let bulkMode: 'normal' | 'saving' | 'error' | 'unknown' | 'refresh' = 'normal';
let bulkCommitted = false;
export function bulkFixture(next: typeof bulkMode = 'normal', empty = false) {
  resetStore();
  bulkMode = next;
  bulkCommitted = false;
  // UUID fixtures comply with the production contract.
  photos = photos.map((p, i) => ({
    ...p,
    id: `00000000-0000-4000-8000-${String(i + 1).padStart(12, '0')}`,
    albums: empty ? [] : p.albums,
  }));
  if (empty) albums = [];
}
export const addPhotosAlbum: HttpResponseResolver = async ({ request }) => {
  await delay(bulkMode === 'saving' ? 60000 : 180);
  const body = (await request.json().catch(() => null)) as {
    photoIds?: unknown;
    name?: unknown;
  } | null;
  const ids = body?.photoIds;
  if (
    !body ||
    Object.keys(body).some((k) => !['photoIds', 'name'].includes(k)) ||
    !Array.isArray(ids) ||
    ids.length < 1 ||
    ids.length > 100 ||
    new Set(ids).size !== ids.length ||
    ids.some(
      (id) =>
        typeof id !== 'string' ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
          id,
        ),
    ) ||
    typeof body.name !== 'string' ||
    !body.name.length ||
    Array.from(body.name).length > 100
  )
    return HttpResponse.json({ message: '入力が不正です' }, { status: 400 });
  const name = body.name;
  const targets = photos.filter((p) => ids.includes(p.id));
  if (targets.length !== ids.length || !albums.includes(name))
    return HttpResponse.json(
      { message: '写真またはアルバムが見つかりません' },
      { status: 404 },
    );
  if (targets.some((p) => p.deleted))
    return HttpResponse.json(
      { message: 'ゴミ箱内の写真が含まれています。選択を見直してください' },
      { status: 409 },
    );
  if (bulkMode === 'error')
    return HttpResponse.json(
      { message: '追加できませんでした（変更なし）' },
      { status: 500 },
    );
  for (const p of targets) p.albums = [...new Set([...p.albums, name])].sort();
  bulkCommitted = true;
  if (bulkMode === 'unknown') return HttpResponse.error();
  return new HttpResponse(null, { status: 204 });
};

// Issue #20の画面仕様専用。実デコード・寸法・破損の検証ではない。
let uploadMode:
  | 'normal'
  | 'saving'
  | 'pixels'
  | 'corrupt'
  | 'mismatch'
  | 'multiple'
  | 'unsupported'
  | 'busy' = 'normal';
// Issue #26仕様レビュー用。実DBのトランザクション・ロック検証の代替ではない。
let trashMode:
  'normal' | 'saving' | 'error' | 'unknown' | 'refresh' | 'missing' = 'normal';
let trashCommitted = false;
export function trashFixture(next: typeof trashMode = 'normal') {
  bulkFixture();
  trashMode = next;
}
export const trashPhotos: HttpResponseResolver = async ({ request }) => {
  await delay(trashMode === 'saving' ? 'infinite' : 180);
  const body = (await request.json().catch(() => null)) as {
    photoIds?: unknown;
  } | null;
  const ids = body?.photoIds;
  if (
    !body ||
    Object.keys(body).some((key) => key !== 'photoIds') ||
    !Array.isArray(ids) ||
    !ids.length ||
    ids.length > 100 ||
    new Set(ids).size !== ids.length ||
    ids.some(
      (id) =>
        typeof id !== 'string' ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
          id,
        ),
    )
  )
    return HttpResponse.json({ message: '入力が不正です' }, { status: 400 });
  const targets = photos.filter((photo) => ids.includes(photo.id));
  if (targets.length !== ids.length || trashMode === 'missing')
    return HttpResponse.json(
      { message: '写真が存在しません。再取得して選び直してください' },
      { status: 404 },
    );
  if (trashMode === 'error')
    return HttpResponse.json(
      { message: '移動できませんでした' },
      { status: 500 },
    );
  for (const photo of targets) photo.deleted = true;
  trashCommitted = true;
  if (trashMode === 'unknown') {
    trashMode = 'normal';
    return HttpResponse.error();
  }
  return new HttpResponse(null, { status: 204 });
};

// Issue #51の仕様レビュー用。実DBの整合性・認証を検証するものではない。
let albumDeletionMode: 'normal' | 'saving' | 'error' | 'unknown' | 'refresh' =
  'normal';
let albumDeletionCommitted = false;
export function albumDeletionFixture(value: string | null) {
  if (
    value === 'saving' ||
    value === 'error' ||
    value === 'unknown' ||
    value === 'refresh'
  )
    albumDeletionMode = value;
}
export const deleteAlbum: HttpResponseResolver = async ({ request }) => {
  await delay(albumDeletionMode === 'saving' ? 'infinite' : 180);
  const body = (await request.json().catch(() => null)) as {
    name?: unknown;
  } | null;
  if (
    !body ||
    Object.keys(body).join() !== 'name' ||
    typeof body.name !== 'string' ||
    !body.name.length ||
    Array.from(body.name).length > 100
  )
    return HttpResponse.json({ message: '入力が不正です' }, { status: 400 });
  if (albumDeletionMode === 'error') {
    albumDeletionMode = 'normal';
    return HttpResponse.json(
      { message: 'アルバムを削除できませんでした' },
      { status: 500 },
    );
  }
  const name = body.name;
  albums = albums.filter((album) => album !== name);
  for (const photo of photos)
    photo.albums = photo.albums.filter((album) => album !== name);
  albumDeletionCommitted = true;
  if (albumDeletionMode === 'unknown') {
    albumDeletionMode = 'normal';
    return HttpResponse.error();
  }
  return new HttpResponse(null, { status: 204 });
};
