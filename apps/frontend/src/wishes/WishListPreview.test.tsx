// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { WishListPreview } from './WishListPreview';

afterEach(cleanup);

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
