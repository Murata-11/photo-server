import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { Images, ImageOff, X } from 'lucide-react';
import { delay, http, HttpResponse } from 'msw';
import { ContinuousPhotoGrid } from '../ContinuousPhotoGrid';
import './photo-loading-review.css';

const count = 120;
const photos = Array.from({ length: count }, (_, i) => ({
  id: i + 1,
  createdAt: new Date(Date.UTC(2026, 11, 11 - Math.floor(i / 8))).toISOString(),
}));
const palettes = [
  ['#b5d6e3', '#fcddac', '#527f92', '#335b6a', '#90b3a7'],
  ['#91a6ce', '#f8cfc2', '#5d6f9c', '#354967', '#d9a9a1'],
  ['#bdd0be', '#f3e3ba', '#729281', '#395e57', '#acb894'],
  ['#557895', '#eaa889', '#516382', '#303955', '#b67f79'],
  ['#98c5db', '#eee2c3', '#5e8f9c', '#295a72', '#88aebd'],
  ['#d6bbb4', '#ffe0b3', '#9c7680', '#5a546c', '#c18b78'],
] as const;

function sampleImage(id: number) {
  const [sky, light, ridge, front, water] =
    palettes[id % palettes.length] ?? palettes[0];
  const p = (id * 37) % 100;
  const bend = (id * 19) % 105;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
  <defs>
    <linearGradient id="sky" x2="0" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="${sky}"/><stop offset="1" stop-color="${light}"/></linearGradient>
    <linearGradient id="water" x2="0" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="${water}"/><stop offset="1" stop-color="${front}"/></linearGradient>
  </defs>
  <path fill="url(#sky)" d="M0 0h400v400H0z"/>
  <circle cx="${80 + ((id * 71) % 235)}" cy="${86 + p / 2}" r="${24 + (id % 10)}" fill="${light}" opacity=".9"/>
  <path fill="${light}" opacity=".21" d="M0 146Q90 126 200 160T400 149v11Q295 186 200 175T0 163z"/>
  <path fill="${ridge}" opacity=".54" d="M0 232 51 166 ${125 + bend} ${125 + p / 2} 246 207 343 136 400 201V400H0z"/>
  <path fill="${ridge}" d="M0 249 73 210 ${156 + bend} ${173 - p / 2} 278 230 357 185 400 212V400H0z"/>
  <path fill="url(#water)" d="M0 261Q104 252 205 266T400 259v141H0z"/>
  <path d="M108 287h170M50 304h126m98 11h84m-198 18h104m-63 24h148" stroke="${light}" stroke-width="3" stroke-linecap="round" opacity=".22"/>
  <path fill="${front}" d="M0 306Q82 341 142 340l-20 10Q60 367 0 382zm400 24q-57 26-82 18l-21 12q44 4 103 31z"/>
  </svg>`;
}

export const photoLoadingReviewHandlers = [
  http.get('*/__issue63_preview/thumb/:tile', async ({ params }) => {
    const id = Number(params.tile);
    if (!Number.isSafeInteger(id) || id < 1 || id > count) {
      return new HttpResponse(null, { status: 404 });
    }
    // Storybook-only latency and failure. No calls reach the application's API.
    await delay(id === 2 ? 2150 : id === 5 ? 980 : 430 + (id % 4) * 150);
    if (id === 5) return new HttpResponse(null, { status: 503 });
    return new HttpResponse(sampleImage(id), {
      headers: { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'no-store' },
    });
  }),
];

type PictureStatus = 'idle' | 'loading' | 'loaded' | 'error';
type Photo = (typeof photos)[number];
const ReviewTile = memo(function ReviewTile({
  photo,
  priority,
  status,
  onFinish,
  onOpen,
}: {
  photo: Photo;
  priority?: 'high' | 'auto' | 'low';
  status: PictureStatus;
  onFinish: (id: number, status: 'loaded' | 'error') => void;
  onOpen: (id: number) => void;
}) {
  return (
    <div
      className="photo-tile issue63-tile"
      data-issue63-photo={photo.id}
      data-issue63-status={status}
      data-uploaded-at={photo.createdAt}
    >
      <button
        className="photo-open"
        aria-label={`テスト画像 ${photo.id} を開く`}
        onClick={() => onOpen(photo.id)}
      >
        {priority && status !== 'error' && (
          <img
            src={
              new URL(
                `./__issue63_preview/thumb/${photo.id}`,
                window.location.href,
              ).href
            }
            alt={`合成画像 ${photo.id}`}
            loading="eager"
            fetchPriority={priority}
            draggable={false}
            className={status === 'loaded' ? undefined : 'issue63-invisible'}
            onLoad={() => onFinish(photo.id, 'loaded')}
            onError={() => onFinish(photo.id, 'error')}
          />
        )}
        {status !== 'loaded' && (
          <span className="issue63-placeholder" aria-hidden="true">
            {status === 'error' ? (
              <>
                <ImageOff size={18} />
                <span>読み込めません</span>
              </>
            ) : (
              <>
                <Images size={18} />
                <span>{status === 'loading' ? '読み込み中' : '待機中'}</span>
              </>
            )}
          </span>
        )}
        <span className="issue63-tile-index" aria-hidden="true">
          {String(photo.id).padStart(2, '0')}
        </span>
      </button>
    </div>
  );
});

export function PhotoLoadingReview() {
  const [started, setStarted] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [opened, setOpened] = useState<number | null>(null);
  const [states, setStates] = useState<Record<number, PictureStatus>>({});
  const [priorities, setPriorities] = useState<
    Record<number, 'high' | 'auto' | 'low'>
  >({});
  const issued = useRef(new Set<number>());
  const grid = useRef<HTMLDivElement>(null);
  const onOpen = useCallback((id: number) => setOpened(id), []);
  const onFinish = useCallback((id: number, status: 'loaded' | 'error') => {
    setStates((current) =>
      current[id] === status ? current : { ...current, [id]: status },
    );
  }, []);

  useEffect(() => {
    if (!started) return;
    const onScroll = () => {
      if (window.scrollY > 16) setScrolled(true);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [started]);

  useEffect(() => {
    if (!started || !grid.current) return;
    const tiles = Array.from(
      grid.current.querySelectorAll<HTMLElement>('[data-issue63-photo]'),
    );
    const mark = (candidates: HTMLElement[]) => {
      const upcoming: Record<number, 'high' | 'auto' | 'low'> = {};
      const pending: Record<number, PictureStatus> = {};
      for (const tile of candidates) {
        const id = Number(tile.dataset.issue63Photo);
        if (issued.current.has(id)) continue;
        const rect = tile.getBoundingClientRect();
        const inView = rect.bottom > 0 && rect.top < window.innerHeight;
        upcoming[id] =
          !scrolled && issued.current.size < 2
            ? 'high'
            : inView
              ? 'auto'
              : 'low';
        pending[id] = 'loading';
        issued.current.add(id);
      }
      if (Object.keys(upcoming).length) {
        setStates((previous) => ({ ...previous, ...pending }));
        setPriorities((previous) => ({ ...previous, ...upcoming }));
      }
    };
    const visibleFirst = tiles.filter((tile) => {
      const rect = tile.getBoundingClientRect();
      return rect.bottom > 0 && rect.top < window.innerHeight;
    });
    mark(visibleFirst);
    if (typeof IntersectionObserver === 'undefined') {
      const update = () =>
        mark(
          tiles.filter((tile) => {
            const rect = tile.getBoundingClientRect();
            return rect.bottom > 0 && rect.top < window.innerHeight;
          }),
        );
      window.addEventListener('scroll', update, { passive: true });
      window.addEventListener('resize', update);
      return () => {
        window.removeEventListener('scroll', update);
        window.removeEventListener('resize', update);
      };
    }
    const observer = new IntersectionObserver(
      (entries) => {
        const entering = entries
          .filter((e) => e.isIntersecting)
          .map((e) => e.target as HTMLElement);
        entering.sort(
          (a, b) =>
            Number(a.dataset.issue63Photo) - Number(b.dataset.issue63Photo),
        );
        mark(entering);
        for (const node of entering) observer.unobserve(node);
      },
      { rootMargin: scrolled ? '0px 0px 160px 0px' : '0px' },
    );
    for (const tile of tiles) {
      if (!issued.current.has(Number(tile.dataset.issue63Photo)))
        observer.observe(tile);
    }
    return () => observer.disconnect();
  }, [started, scrolled]);

  const displayed = Object.values(states).filter((s) => s === 'loaded').length;
  const loading = Object.values(states).filter((s) => s === 'loading').length;
  const failed = Object.values(states).filter((s) => s === 'error').length;

  return (
    <div
      className="app-shell mobile-dark issue63-review"
      data-appearance="dark"
    >
      <header className="issue63-demo-strip">
        <div>
          <span className="issue63-pill">仕様モック</span>
          <span>合成画像・低速通信の再現</span>
        </div>
        <div className="issue63-stats" role="status">
          <b>
            表示済み {displayed} / {count}
          </b>
          <span>取得中 {loading}</span>
          {failed > 0 && <span>失敗 {failed}</span>}
        </div>
      </header>
      <header className="topbar issue63-app-header">
        <div className="brand">
          <span className="brand-icon">
            <span />
            <span />
            <span />
            <span />
          </span>
          <span>
            ひより<span className="brand-dot">.</span>
          </span>
        </div>
      </header>
      <main className="main-content issue63-content">
        <div className="issue63-heading">
          <h1>フォト</h1>
          <span>{count}枚</span>
        </div>
        {!started ? (
          <div className="issue63-intro">
            <p>
              見えている写真を先に。
              <br />
              下の写真はスクロールしてから。
            </p>
            <button type="button" onClick={() => setStarted(true)}>
              読み込みを試す
            </button>
          </div>
        ) : (
          <div ref={grid} className="issue63-grid-shell">
            <ContinuousPhotoGrid>
              {photos.map((photo) => (
                <ReviewTile
                  key={photo.id}
                  photo={photo}
                  priority={priorities[photo.id]}
                  status={states[photo.id] ?? 'idle'}
                  onFinish={onFinish}
                  onOpen={onOpen}
                />
              ))}
            </ContinuousPhotoGrid>
          </div>
        )}
      </main>
      {opened !== null && (
        <section
          className="issue63-detail"
          role="dialog"
          aria-label="テスト画像の詳細"
        >
          <button
            type="button"
            aria-label="詳細を閉じる"
            onClick={() => setOpened(null)}
          >
            <X size={24} />
          </button>
          <strong>テスト画像 {opened}</strong>
          {states[opened] === 'loaded' ? (
            <img
              src={`data:image/svg+xml,${encodeURIComponent(sampleImage(opened))}`}
              alt={`テスト画像 ${opened}`}
            />
          ) : (
            <p>プレビュー画像を表示できません</p>
          )}
        </section>
      )}
    </div>
  );
}
