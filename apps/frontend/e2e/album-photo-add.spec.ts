import { test, expect, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';

const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true });

test('実API：空アルバムに追加し、再読み込み後も所属が残る。共通追加はフォトに保存する', async ({
  page,
}, info) => {
  const album = '空アルバム ' + info.project.name + '-' + Date.now();
  const albumPhoto = 'album-' + info.project.name + '-' + Date.now() + '.jpg';
  const libraryPhoto =
    'library-' + info.project.name + '-' + Date.now() + '.jpg';
  const jpeg = await readFile('public/photos/01.jpg');
  await page.goto('/');
  await page
    .getByRole('link', { name: 'アルバム', exact: true })
    .last()
    .click();
  await button(page, 'アルバムを作成').click();
  await page.getByRole('textbox', { name: 'アルバム名' }).fill(album);
  await button(page, '作成する').click();
  await expect(
    page.getByText(
      'アルバムを作成しました。この画面の「写真を追加」から入れられます。',
    ),
  ).toBeVisible();

  await button(page, '写真を追加').click();
  const modal = page.getByRole('dialog', { name: 'アルバムに写真を追加' });
  await expect(
    modal.getByText('「' + album + '」', { exact: true }),
  ).toBeVisible();
  await modal.locator('input[type=file]').setInputFiles({
    name: albumPhoto,
    mimeType: 'image/jpeg',
    buffer: jpeg,
  });
  await expect(modal).toBeHidden();
  await expect(button(page, albumPhoto + 'を開く')).toHaveCount(1);

  // The common header action from the same album still saves only to the library.
  await button(page, '写真をアップロード').click();
  await page
    .getByRole('dialog', { name: '思い出を追加' })
    .locator('input[type=file]')
    .setInputFiles({
      name: libraryPhoto,
      mimeType: 'image/jpeg',
      buffer: jpeg,
    });
  await expect(button(page, libraryPhoto + 'を開く')).toHaveCount(1);

  await page.reload();
  await page
    .getByRole('link', { name: 'アルバム', exact: true })
    .last()
    .click();
  await page.getByRole('button', { name: new RegExp(album) }).click();
  await expect(button(page, albumPhoto + 'を開く')).toHaveCount(1);
  await expect(button(page, libraryPhoto + 'を開く')).toHaveCount(0);
  await button(page, albumPhoto + 'を開く').click();
  await button(page, '写真の情報').click();
  await expect(
    page.locator('.album-summary').getByText(album, { exact: true }),
  ).toBeVisible();
  await button(page, '戻る').click();
  await page.getByRole('link', { name: 'フォト', exact: true }).last().click();
  await expect(button(page, albumPhoto + 'を開く')).toHaveCount(1);
  await expect(button(page, libraryPhoto + 'を開く')).toHaveCount(1);
});
