import type { Meta, StoryObj } from '@storybook/react-vite';
import { ListChecks } from 'lucide-react';
import { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { WishListPreview } from './wishes/WishListPreview';
import { App } from './App';
import { seed } from './mocks/data';
import { resetStore } from './mocks/scenarios';
import './photo-wish-navigation.css';

const placements = {
  navigation: { target: '.mobile-bottom-nav', before: undefined },
  header: { target: '.topbar', before: '.mobile-upload' },
  account: { target: '.account-navigation', before: 'fieldset' },
};

type Placement = keyof typeof placements;

function PhotoWishNavigation({ placement }: { placement: Placement }) {
  const photo = useRef<HTMLDivElement>(null);
  const wishes = useRef<HTMLDivElement>(null);
  const entry = useRef<HTMLButtonElement>(null);
  const returnPoint = useRef<number | null>(null);
  const [host, setHost] = useState<HTMLElement | null>(null);
  const [listOpen, setListOpen] = useState(false);

  useLayoutEffect(() => {
    const app = photo.current;
    if (!app) return;
    const { target, before } = placements[placement];
    const slot = document.createElement('span');
    slot.className = 'photo-wish-slot';

    // The Story mounts the entry in the live photo controls, including the
    // account menu and the navigation that disappear when the App closes them.
    function syncSlot() {
      const parent = app?.querySelector(target) ?? null;
      if (slot.parentNode === parent) return;
      slot.remove();
      if (parent)
        parent.insertBefore(slot, before ? parent.querySelector(before) : null);
    }

    syncSlot();
    setHost(slot);
    const observer = new MutationObserver(syncSlot);
    observer.observe(app, { childList: true, subtree: true });
    return () => {
      observer.disconnect();
      slot.remove();
    };
  }, [placement]);

  useLayoutEffect(() => {
    if (listOpen) {
      window.scrollTo(0, 0);
      wishes.current?.querySelector<HTMLButtonElement>('.wish-back')?.focus();
    } else if (returnPoint.current !== null) {
      window.scrollTo(0, returnPoint.current);
      const target =
        placement === 'account'
          ? photo.current?.querySelector<HTMLButtonElement>(
              '.account-menu-container .avatar',
            )
          : entry.current;
      target?.focus({ preventScroll: true });
      returnPoint.current = null;
    }
  }, [listOpen, placement]);

  function openList() {
    returnPoint.current = window.scrollY;
    photo.current
      ?.querySelector<HTMLButtonElement>(
        '.account-menu-container .avatar[aria-expanded="true"]',
      )
      ?.click();
    setListOpen(true);
  }

  return (
    <div className="photo-wish-story" data-placement={placement}>
      <div ref={photo} hidden={listOpen}>
        <App />
        {host &&
          createPortal(
            <button
              type="button"
              ref={entry}
              className={
                placement === 'navigation'
                  ? 'mobile-nav-link photo-wish-entry'
                  : 'photo-wish-entry'
              }
              onClick={openList}
            >
              <ListChecks size={20} aria-hidden="true" />
              {placement === 'account' ? 'やりたいことリスト' : 'リスト'}
            </button>,
            host,
          )}
      </div>
      <div
        ref={wishes}
        hidden={!listOpen}
        onKeyDown={(event) => event.stopPropagation()}
      >
        <WishListPreview onBack={() => setListOpen(false)} />
      </div>
    </div>
  );
}

const meta = {
  title: '写真からリストへ',
  component: PhotoWishNavigation,
  parameters: {
    layout: 'fullscreen',
    controls: { disable: true },
    viewport: {
      options: {
        desktop: { name: 'PC', styles: { width: '1440px', height: '960px' } },
        iphone16: {
          name: 'iPhone 16',
          styles: { width: '393px', height: '852px' },
        },
        narrow: {
          name: 'スマートフォン 320px',
          styles: { width: '320px', height: '740px' },
        },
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
  },
} satisfies Meta<typeof PhotoWishNavigation>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Integrated: Story = {
  name: 'A 採用案：ひよりの中で切り替え',
  args: { placement: 'navigation' },
  render: () => <App wishListPreview={<WishListPreview embedded />} />,
  parameters: {
    docs: {
      description: {
        story:
          'ひよりのトップバーとナビを共通にして、中央の表示だけを切り替えます。スマホは下部、PCは左の「リスト」から開き、「フォト」や「アルバム」に移動できます。各項目の「メモ」から、同じ画面で項目名の編集とメモの追加ができます。変更はプレビュー中のみ保持されます。',
      },
    },
  },
};
export const MemoSaveFailure: Story = {
  name: 'メモの保存に失敗',
  args: { placement: 'navigation' },
  render: () => (
    <App wishListPreview={<WishListPreview embedded failMemoSave />} />
  ),
};
export const Navigation: Story = {
  name: 'A ナビゲーション',
  args: { placement: 'navigation' },
  parameters: {
    docs: {
      description: {
        story:
          'スマホは下部、PCは左側のナビにある「リスト」から開きます。写真やアルバムと並んで見つけやすく、リストの「写真に戻る」で元の写真画面に戻れます。',
      },
    },
  },
};
export const Header: Story = {
  name: 'B ヘッダー',
  args: { placement: 'header' },
  parameters: {
    docs: {
      description: {
        story:
          'ヘッダーの「ひより.」の隣にある「リスト」から開きます。下部ナビの配置を保ったまま入口を見せられ、リストの「写真に戻る」で元の写真画面に戻れます。',
      },
    },
  },
};
export const Account: Story = {
  name: 'C アカウントメニュー',
  args: { placement: 'account' },
  parameters: {
    docs: {
      description: {
        story:
          '右上のアカウントメニューから「やりたいことリスト」を開きます。写真画面に常時表示のボタンが増えず、リストの「写真に戻る」で元の写真画面に戻れます。',
      },
    },
  },
};

export const BottomNavigationProposal: Story = {
  name: 'Issue #71：下部メニューを3項目にする',
  args: { placement: 'navigation' },
  render: () => (
    <div data-bottom-navigation-proposal>
      <style>
        {
          '[data-bottom-navigation-proposal] .mobile-bottom-nav > button.mobile-nav-link { display: none; }'
        }
      </style>
      <App wishListPreview={<WishListPreview embedded />} />
    </div>
  ),
  parameters: {
    docs: {
      description: {
        story:
          'レビュー用。下部は「フォト」「アルバム」「リスト」だけ。アルバム画面の「アルバムを作成」と共通ヘッダーの写真追加・アカウントメニューは残す。',
      },
    },
  },
};
