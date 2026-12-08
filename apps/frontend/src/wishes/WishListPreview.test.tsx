// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { api } from '../lib/api';
import { WishListPreview } from './WishListPreview';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it('ジャンルごとに入力を保持し、空の一覧に追加して完了・未完了を切り替える', async () => {
  const user = userEvent.setup();
  const onBack = vi.fn();
  render(<WishListPreview empty onBack={onBack} />);
  const places = screen.getByRole('tab', { name: '行きたいところ' });
  const activities = screen.getByRole('tab', { name: 'やりたいこと' });
  const food = screen.getByRole('tab', { name: '食べたいもの' });
  expect(
    screen.getByRole('heading', { name: 'まだ項目がありません' }),
  ).toBeTruthy();

  await user.click(
    screen.getByRole('button', { name: '「行きたいところ」の入力欄を開く' }),
  );
  const input = screen.getByRole('textbox', {
    name: '「行きたいところ」に追加',
  }) as HTMLInputElement;
  expect(document.activeElement).toBe(input);
  await user.type(input, ' 美術館 ');
  await user.click(places);
  await user.keyboard('{ArrowRight}');
  expect(document.activeElement).toBe(activities);
  await user.keyboard('{End}');
  expect(document.activeElement).toBe(food);
  await user.keyboard('{ArrowRight}');
  expect(document.activeElement).toBe(places);
  expect(input.value).toBe(' 美術館 ');

  await user.click(screen.getByRole('button', { name: '追加' }));
  expect(input.value).toBe('');
  const row = () =>
    screen.getByRole('checkbox', { name: '美術館' }) as HTMLInputElement;
  expect(row().checked).toBe(false);
  await user.click(row());
  expect(row().checked).toBe(true);
  expect(document.activeElement).toBe(row());
  await user.click(row());
  expect(row().checked).toBe(false);

  await user.click(food);
  expect(screen.queryByRole('checkbox', { name: '美術館' })).toBeNull();
  await user.click(screen.getByRole('button', { name: '写真に戻る' }));
  expect(onBack).toHaveBeenCalledOnce();
});

it('名前変更と追記を一緒に保存し、別項目の履歴には混ぜない', async () => {
  const user = userEvent.setup();
  render(<WishListPreview embedded />);
  await user.click(
    screen.getByRole('button', { name: '「海辺の水族館へ行く」のメモ' }),
  );
  const dialog = within(screen.getByRole('dialog'));
  const title = dialog.getByRole('textbox', { name: '項目名' });
  const memo = dialog.getByRole('textbox', { name: 'メモを追加' });
  expect(document.activeElement).not.toBe(title);
  expect(document.activeElement).not.toBe(memo);
  await user.clear(title);
  await user.type(title, '水族館');
  await user.type(memo, '次の土曜日');
  await user.click(dialog.getByRole('button', { name: '保存' }));

  await user.click(screen.getByRole('button', { name: '「水族館」のメモ' }));
  const reopened = within(screen.getByRole('dialog'));
  expect(reopened.getByText('次の土曜日')).toBeTruthy();
  expect(
    reopened.getByText('土日は混みそう。開館時間を確認する。'),
  ).toBeTruthy();
  await user.click(reopened.getByRole('button', { name: 'キャンセル' }));
  await user.click(
    screen.getByRole('button', {
      name: '「駅前の小さな本屋に立ち寄る」のメモ',
    }),
  );
  expect(screen.getByText('まだメモがありません。')).toBeTruthy();
  expect(screen.queryByText('次の土曜日')).toBeNull();
});

it('保存失敗時の入力を保持し、キャンセル後は未変更の項目に戻る', async () => {
  const user = userEvent.setup();
  render(<WishListPreview embedded failMemoSave />);
  const button = screen.getByRole('button', {
    name: '「海辺の水族館へ行く」のメモ',
  });
  await user.click(button);
  const dialog = within(screen.getByRole('dialog'));
  const title = dialog.getByRole('textbox', {
    name: '項目名',
  }) as HTMLInputElement;
  const memo = dialog.getByRole('textbox', {
    name: 'メモを追加',
  }) as HTMLTextAreaElement;
  await user.clear(title);
  await user.type(title, '水族館');
  await user.type(memo, '雨の日');
  await user.click(dialog.getByRole('button', { name: '保存' }));
  expect(dialog.getByRole('alert').textContent).toContain(
    '入力内容は残っています',
  );
  expect(title.value).toBe('水族館');
  expect(memo.value).toBe('雨の日');
  await user.keyboard('{Escape}');
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(document.activeElement).toBe(button);
});

it('実データの読み込み失敗から復帰し、通信失敗時に追加入力を保持する', async () => {
  const user = userEvent.setup();
  const read = vi
    .spyOn(api, 'listWishes')
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce([]);
  const create = vi
    .spyOn(api, 'createWish')
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce({
      id: '11111111-1111-4111-8111-111111111111',
      genre: 'places',
      title: '動物園',
      done: false,
    });
  render(<WishListPreview embedded persisted />);
  expect(await screen.findByRole('alert')).toBeTruthy();
  await user.click(screen.getByRole('button', { name: '再読み込み' }));
  expect(await screen.findByText('まだ項目がありません')).toBeTruthy();
  const title = screen.getByRole('textbox', {
    name: '「行きたいところ」に追加',
  }) as HTMLInputElement;
  await user.type(title, '動物園');
  await user.click(screen.getByRole('button', { name: '追加' }));
  expect((await screen.findByRole('alert')).textContent).toContain('入力内容');
  expect(title.value).toBe('動物園');
  await user.click(screen.getByRole('button', { name: '追加' }));
  expect(await screen.findByRole('checkbox', { name: '動物園' })).toBeTruthy();
  expect(title.value).toBe('');
  expect(read).toHaveBeenCalledTimes(2);
  expect(create).toHaveBeenCalledTimes(2);
});

it('相手のメモを取得し、追記のみなら名前を上書きしない', async () => {
  const user = userEvent.setup();
  const id = '22222222-2222-4222-8222-222222222222';
  const item = { id, genre: 'places' as const, title: '水族館', done: false };
  vi.spyOn(api, 'listWishes').mockResolvedValue([item]);
  vi.spyOn(api, 'listWishMemos')
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValue([{ id, mine: false, text: '午後に行く' }]);
  const update = vi
    .spyOn(api, 'updateWish')
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce({ ...item, title: '新しい名前' });
  render(<WishListPreview embedded persisted />);
  await user.click(
    await screen.findByRole('button', { name: '「水族館」のメモ' }),
  );
  const dialog = within(screen.getByRole('dialog'));
  await dialog.findByRole('alert');
  await user.click(dialog.getByRole('button', { name: '再読み込み' }));
  expect(await dialog.findByText('午後に行く')).toBeTruthy();
  expect(dialog.getByText('相手')).toBeTruthy();
  const memo = dialog.getByRole('textbox', {
    name: 'メモを追加',
  }) as HTMLTextAreaElement;
  await user.type(memo, '土曜日');
  await user.click(dialog.getByRole('button', { name: '保存' }));
  expect((await dialog.findByRole('alert')).textContent).toContain('入力内容');
  expect(memo.value).toBe('土曜日');
  await user.click(dialog.getByRole('button', { name: '保存' }));
  expect(
    await screen.findByRole('button', { name: '「新しい名前」のメモ' }),
  ).toBeTruthy();
  expect(update).toHaveBeenNthCalledWith(1, id, { memo: '土曜日' });
  expect(update).toHaveBeenNthCalledWith(2, id, { memo: '土曜日' });
});

it('完了の失敗時は保存前の状態を保ち、成功後に反映する', async () => {
  const user = userEvent.setup();
  const item = {
    id: '33333333-3333-4333-8333-333333333333',
    genre: 'places' as const,
    title: '山',
    done: false,
  };
  vi.spyOn(api, 'listWishes').mockResolvedValue([item]);
  vi.spyOn(api, 'updateWish')
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce({ ...item, done: true });
  render(<WishListPreview embedded persisted />);
  await user.click(await screen.findByRole('checkbox', { name: '山' }));
  await screen.findByRole('alert');
  expect(
    (screen.getByRole('checkbox', { name: '山' }) as HTMLInputElement).checked,
  ).toBe(false);
  await user.click(screen.getByRole('checkbox', { name: '山' }));
  await screen.findByRole('checkbox', { name: '山', checked: true });
});
