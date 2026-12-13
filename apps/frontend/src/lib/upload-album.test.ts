import { afterEach, describe, expect, it, vi } from 'vitest';
import { api } from './api';
import { HttpResponseError } from './http-response-error';
import { addUploadedPhotoToAlbum } from './upload-album';
import type { components } from './api.generated';

const photo: components['schemas']['Photo'] = {
  id: 'test-id',
  createdAt: '2026-01-01T00:00:00Z',
  src: '/thumbnail',
  originalUrl: '/original',
  name: 'fixture.png',
  date: '2026-01-01',
  location: '追加した写真',
  favorite: false,
  deleted: false,
  albums: ['既存のアルバム'],
};
const album = '週末の小旅行';
afterEach(() => vi.restoreAllMocks());

describe('保存済み写真を開いていたアルバムに追加', () => {
  it('204を確認して、以前の所属を保ったまま追加する', async () => {
    const add = vi.spyOn(api, 'addAlbum').mockResolvedValue(undefined);
    const list = vi.spyOn(api, 'list');
    const result = await addUploadedPhotoToAlbum(photo, album);
    expect(result).toEqual({
      kind: 'album-added',
      photo: { ...photo, albums: ['既存のアルバム', album] },
    });
    expect(add).toHaveBeenCalledExactlyOnceWith(photo.id, album);
    expect(list).not.toHaveBeenCalled();
    expect(photo.albums).toEqual(['既存のアルバム']);
  });
  it('通信断後の再取得で、同じファイル名ではなく同じIDの所属だけを確認する', async () => {
    const add = vi
      .spyOn(api, 'addAlbum')
      .mockRejectedValue(new Error('offline'));
    const match = { ...photo, albums: [...photo.albums, album] };
    vi.spyOn(api, 'list').mockResolvedValue([
      { ...photo, id: 'another' },
      match,
    ]);
    vi.spyOn(api, 'albums').mockResolvedValue([album]);
    await expect(addUploadedPhotoToAlbum(photo, album)).resolves.toEqual({
      kind: 'album-added',
      photo: match,
    });
    expect(add).toHaveBeenCalledTimes(1);
  });
  it('再取得で未所属が確認できればフォトだけに保存されたと扱う', async () => {
    vi.spyOn(api, 'addAlbum').mockRejectedValue(new Error('offline'));
    vi.spyOn(api, 'list').mockResolvedValue([
      { ...photo, id: 'another', albums: [album] },
      photo,
    ]);
    vi.spyOn(api, 'albums').mockResolvedValue([album]);
    await expect(addUploadedPhotoToAlbum(photo, album)).resolves.toEqual({
      kind: 'album-failed',
      photo,
    });
  });
  it('追加先が消えたら、他のアルバムへ書かない', async () => {
    const add = vi.spyOn(api, 'addAlbum').mockRejectedValue(new Error('404'));
    vi.spyOn(api, 'list').mockResolvedValue([photo]);
    vi.spyOn(api, 'albums').mockResolvedValue(['別のアルバム']);
    await expect(addUploadedPhotoToAlbum(photo, album)).resolves.toEqual({
      kind: 'album-missing',
    });
    expect(add).toHaveBeenCalledExactlyOnceWith(photo.id, album);
  });
  it('所属の応答も再取得も不明なら成功と表示しない', async () => {
    const add = vi
      .spyOn(api, 'addAlbum')
      .mockRejectedValue(new HttpResponseError(503, null));
    vi.spyOn(api, 'list').mockRejectedValue(new Error('offline'));
    vi.spyOn(api, 'albums').mockRejectedValue(new Error('offline'));
    await expect(addUploadedPhotoToAlbum(photo, album)).resolves.toMatchObject({
      kind: 'album-unconfirmed',
    });
    expect(add).toHaveBeenCalledTimes(1);
  });
  it('変更なしと確認できる正規エラーは一覧の取得失敗と区別する', async () => {
    vi.spyOn(api, 'addAlbum').mockRejectedValue(
      new HttpResponseError(403, {
        code: 'HTTP_403',
        requestId: '52b1efa0-ef68-40a1-a0c1-d89419e19645',
      }),
    );
    vi.spyOn(api, 'list').mockRejectedValue(new Error('offline'));
    vi.spyOn(api, 'albums').mockRejectedValue(new Error('offline'));
    await expect(addUploadedPhotoToAlbum(photo, album)).resolves.toMatchObject({
      kind: 'album-failed',
    });
  });
});
