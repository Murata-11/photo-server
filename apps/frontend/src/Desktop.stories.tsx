import type { Meta, StoryObj } from '@storybook/react-vite';
import { App } from './App';
import { handlers } from './mocks/handlers';
import {
  PhotoLoadingReview,
  photoLoadingReviewHandlers,
} from './mocks/PhotoLoadingReview';
import { DesktopPreview } from './DesktopPreview';
import { seed } from './mocks/data';
import { resetStore, albumDeletionFixture } from './mocks/scenarios';

function Preview() {
  if (new URLSearchParams(window.location.search).has('issue63Review'))
    return <PhotoLoadingReview />;
  return new URLSearchParams(window.location.search).has('desktopCanvas') ? (
    <App />
  ) : (
    <DesktopPreview />
  );
}
const meta = {
  title: 'PC/デスクトップ',
  component: Preview,
  parameters: {
    layout: 'fullscreen',
    msw: { handlers: [...handlers, ...photoLoadingReviewHandlers] },
    controls: { disable: true },
    docs: {
      description: {
        story:
          '一覧は表示用画像、写真詳細は元画像のimgを表示する。画像の右クリック・長押しの標準メニューを許可し、ダウンロードボタンは元ファイルを直接ダウンロードする。保存方法を選ぶダイアログは表示しない。アルバム内の削除ボタンから名前と写真保持を確認し、アルバムのみ削除できる。',
      },
    },
  },
  beforeEach: () => {
    resetStore(
      'normal',
      seed.map((photo, index) => ({
        ...photo,
        id: `00000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
        createdAt: photo.date + 'T12:00:00.000Z',
      })),
    );
    albumDeletionFixture(
      new URLSearchParams(window.location.search).get('albumDeletion'),
    );
  },
} satisfies Meta<typeof Preview>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Playground: Story = { name: 'PCで操作する' };
