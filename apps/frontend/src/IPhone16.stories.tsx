import {
  albumTarget,
  albumAddFixtureHandlers,
  resetAlbumAddFixture,
} from '../.storybook/album-add-fixture';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { App } from './App';
import {
  resetUploadRetryFixture,
  uploadRetryFixtureHandlers,
} from '../.storybook/upload-retry-fixture';
import { handlers } from './mocks/handlers';
import {
  resetViewerScopeFixture,
  viewerScopeFixtureHandlers,
} from '../.storybook/viewer-scope-fixture';
import {
  photoLoadingBenchmarkFixture,
  photoLoadingFixtureHandlers,
} from '../.storybook/photo-loading-fixture';
import { IPhone16Preview } from './IPhone16Preview';
import { seed } from './mocks/data';
import { resetStore, albumDeletionFixture } from './mocks/scenarios';

function Preview() {
  return new URLSearchParams(window.location.search).has('smartphoneCanvas') ? (
    <App />
  ) : (
    <IPhone16Preview />
  );
}
const meta = {
  title: 'スマートフォン/iPhone 16',
  component: Preview,
  parameters: {
    layout: 'fullscreen',
    msw: { handlers: [...handlers, ...photoLoadingFixtureHandlers] },
    controls: { disable: true },
    docs: {
      description: {
        story:
          '一覧は表示用画像、写真詳細は元画像のimgを表示し、詳細画像の長押しメニューを許可する。ダウンロードボタンは元ファイルを直接ダウンロードする。保存方法を選ぶダイアログは表示しない。Safari固有の保存項目は実機で確認する。アルバム内の削除ボタンから名前と写真保持を確認し、アルバムのみ削除できる。',
      },
    },
  },
  beforeEach: () => {
    if (new URLSearchParams(window.location.search).has('issue63Benchmark')) {
      resetStore('normal', photoLoadingBenchmarkFixture());
      return;
    }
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
export const Playground: Story = { name: 'iPhone 16で操作する' };

export const ViewerScopeProposal: Story = {
  name: 'Issue #65：開いた一覧の写真だけを送る',
  render: () => <App initialPath="/albums" enableWishList />,
  beforeEach: resetViewerScopeFixture,
  parameters: {
    msw: { handlers: [...handlers, ...viewerScopeFixtureHandlers] },
    docs: {
      description: {
        story:
          'アルバム・お気に入りから詳細を開くと、開いた一覧の並びと件数でスワイプ・矢印・左右キーが動作する。閲覧中にお気に入りや所属を変えても開いた順序は維持し、一覧に戻った時に変更を反映する。フォトやゴミ箱の移動には変更なし。',
      },
    },
  },
};

export const UploadRetryProposal: Story = {
  name: 'Issue #66：写真の追加結果と再試行',
  render: () => <App initialUploadOpen enableWishList />,
  beforeEach: resetUploadRetryFixture,
  parameters: {
    msw: { handlers: [...uploadRetryFixtureHandlers, ...handlers] },
    docs: {
      description: {
        story:
          '架空のA・B・Cを一括で選択し、Bで停止する。Aは保存済み、Bは失敗、Cは未送信。残りを再試行してもAは再送しない。通信断で結果が不明な写真は保存未確認と表示し、自動で再送しない。選択はダイアログを閉じるまで保持する。',
      },
    },
  },
};

export const AlbumAddProposal: Story = {
  name: 'Issue #67：開いているアルバムに写真を追加',
  render: () => (
    <App
      initialPath={
        new URLSearchParams(window.location.search).get('albumAddMock') ===
        'created'
          ? '/albums'
          : '/album/' + encodeURIComponent(albumTarget)
      }
      enableWishList
    />
  ),
  beforeEach: resetAlbumAddFixture,
  parameters: {
    msw: { handlers: [...albumAddFixtureHandlers, ...handlers] },
    docs: {
      description: {
        story:
          '共通Appと架空データで確認。空のアルバムの「写真を追加」から、追加先を確認し、成功後に同じ場所で写真を見られる。フォトへの保存とアルバム所属は区別し、通常のフォト追加では所属がつかない。',
      },
    },
  },
};
