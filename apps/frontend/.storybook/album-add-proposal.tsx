import { useRef, useState } from 'react';
import {
  ArrowLeft,
  FolderHeart,
  ImagePlus,
  Images,
  Info,
  Plus,
  Sun,
} from 'lucide-react';
import { toast, Toaster } from 'sonner';
import { Button } from '../src/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '../src/components/ui/dialog';
import { ContinuousPhotoGrid } from '../src/ContinuousPhotoGrid';
import '../src/photo-upload-dialog.css';

const album = '週末の小旅行';
const firstFixture = 'photos/01.jpg';
const fixtures = [firstFixture, 'photos/05.jpg', 'photos/09.jpg'];
type View = 'album' | 'library' | 'albums' | 'detail';
type FileState = 'added' | 'library' | 'unconfirmed' | 'waiting';
type Item = { name: string; src: string; state: FileState };
const labels: Record<FileState, string> = {
  added: 'アルバムに追加済み',
  library: 'フォトのみ保存済み',
  unconfirmed: 'アルバム追加未確認',
  waiting: '未送信',
};

/** A Storybook-only interaction prototype. No files or photos are sent, read or persisted. */
export function AlbumAddPrototype({
  scenario = 'success',
}: {
  scenario?: 'success' | 'partial' | 'unconfirmed' | 'missing' | 'created';
}) {
  const [view, setView] = useState<View>(
    scenario === 'created' ? 'albums' : 'album',
  );
  const [exists, setExists] = useState(scenario !== 'created');
  const [dialog, setDialog] = useState<'album' | 'library' | null>(null);
  const [busy, setBusy] = useState(false);
  const [items, setItems] = useState<Item[]>([]);
  const [photos, setPhotos] = useState<Item[]>([]);
  const [detail, setDetail] = useState<Item | null>(null);
  const [showInfo, setShowInfo] = useState(false);
  const [showMembership, setShowMembership] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const summary = useRef<HTMLParagraphElement>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  function open(next: 'album' | 'library', button: HTMLButtonElement) {
    opener.current = button;
    setItems([]);
    setDialog(next);
  }
  function close(next?: View) {
    if (busy) return;
    setDialog(null);
    if (next) setView(next);
  }
  async function simulate(files: string[]) {
    if (!dialog || busy || files.length === 0) return;
    const destination = dialog;
    setBusy(true);
    const batch: Item[] = files.map((name, i) => ({
      name,
      src: fixtures[i % fixtures.length] ?? firstFixture,
      state: 'waiting',
    }));
    setItems(batch);
    await new Promise<void>((resolve) => window.setTimeout(resolve, 420));
    const problem =
      destination === 'album' &&
      scenario !== 'success' &&
      scenario !== 'created';
    const result = batch.map((item, i): Item => {
      if (destination === 'library') return { ...item, state: 'library' };
      const stop = batch.length > 1 && scenario !== 'missing' ? 1 : 0;
      if (!problem || i < stop) return { ...item, state: 'added' };
      if (i > stop) return item;
      return {
        ...item,
        state: scenario === 'unconfirmed' ? 'unconfirmed' : 'library',
      };
    });
    setPhotos((previous) => [
      ...previous,
      ...result.filter((item) => item.state !== 'waiting'),
    ]);
    setBusy(false);
    if (problem) {
      if (scenario === 'missing') setExists(false);
      setItems(result);
      window.requestAnimationFrame(() => summary.current?.focus());
    } else {
      setDialog(null);
      setItems([]);
      setView(destination);
      toast.success(
        destination === 'album'
          ? '「' + album + '」に' + files.length + '枚追加しました'
          : 'フォトに' + files.length + '枚保存しました',
      );
    }
  }

  const title =
    view === 'album'
      ? album
      : view === 'albums'
        ? 'アルバム'
        : view === 'detail'
          ? detail?.name
          : 'フォト';
  const visible =
    view === 'album' ? photos.filter(({ state }) => state === 'added') : photos;
  return (
    <div className="app-shell mobile-dark" data-appearance="light">
      <Toaster
        position="bottom-center"
        offset={{ bottom: 96 }}
        mobileOffset={{ bottom: 96 }}
        richColors
      />
      <header className="topbar">
        <button className="brand" onClick={() => setView('library')}>
          <span className="brand-icon">
            <span />
            <span />
            <span />
            <span />
          </span>
          <span>
            ひより<span className="brand-dot">.</span>
          </span>
        </button>
        <Button
          className="mobile-upload"
          variant="secondary"
          size="icon"
          aria-label="写真をアップロード"
          onClick={(event) => open('library', event.currentTarget)}
        >
          <Plus size={23} />
        </Button>
      </header>
      <main className="main-content">
        {view === 'album' && (
          <button className="back-link" onClick={() => setView('albums')}>
            <ArrowLeft size={16} />
            アルバムに戻る
          </button>
        )}
        {view === 'detail' && (
          <button
            className="back-link"
            onClick={() =>
              setView(detail?.state === 'added' ? 'album' : 'library')
            }
          >
            <ArrowLeft size={16} />
            一覧に戻る
          </button>
        )}
        <div className="page-heading album-gallery-heading">
          <div>
            <div className="eyebrow">YOUR SHARED LIBRARY</div>
            <h1 tabIndex={-1} ref={heading}>
              {title}
            </h1>
            {view === 'album' && <p>ふたりで集めた、とっておきの瞬間。</p>}
          </div>
          {view === 'library' && (
            <Button
              variant="secondary"
              onClick={(event) => open('library', event.currentTarget)}
            >
              <Plus size={16} />
              写真をアップロード
            </Button>
          )}
        </div>
        {view === 'albums' ? (
          <div className="album-grid">
            {exists ? (
              <button className="album-card" onClick={() => setView('album')}>
                <div className="album-placeholder">
                  <FolderHeart size={45} />
                </div>
                <h2>{album}</h2>
                <p>
                  {photos.filter(({ state }) => state === 'added').length}
                  枚の写真
                </p>
              </button>
            ) : scenario === 'created' ? (
              <button
                className="new-album"
                onClick={() => {
                  setExists(true);
                  setView('album');
                  toast.success(
                    'アルバムを作成しました。この画面の「写真を追加」から入れられます。',
                  );
                }}
              >
                <Plus size={30} />
                「週末の小旅行」を作成する
              </button>
            ) : null}
          </div>
        ) : view === 'detail' && detail ? (
          <section aria-label="写真の詳細">
            <img
              src={detail.src}
              alt={detail.name}
              style={{ maxWidth: '100%', width: 450, borderRadius: 12 }}
            />
            <div className="photo-upload-actions">
              <Button
                variant="outline"
                aria-pressed={showMembership}
                onClick={() => {
                  setShowInfo(false);
                  setShowMembership(!showMembership);
                }}
              >
                <FolderHeart size={18} />
                アルバムに追加・解除
              </Button>
              <Button
                variant="outline"
                aria-pressed={showInfo}
                onClick={() => {
                  setShowMembership(false);
                  setShowInfo(!showInfo);
                }}
              >
                <Info size={18} />
                写真の情報
              </Button>
            </div>
            {showInfo && (
              <section aria-label="現在の所属" style={{ padding: '12px 18px' }}>
                <h2 style={{ fontWeight: 650 }}>アルバム</h2>
                <p>{detail.state === 'added' ? album : 'アルバムなし'}</p>
              </section>
            )}
            {showMembership && exists && (
              <label>
                <input
                  type="checkbox"
                  checked={detail.state === 'added'}
                  onChange={(event) => {
                    const next: Item = {
                      ...detail,
                      state: event.target.checked ? 'added' : 'library',
                    };
                    setPhotos((current) =>
                      current.map((item) => (item === detail ? next : item)),
                    );
                    setDetail(next);
                  }}
                />{' '}
                {album}
              </label>
            )}
          </section>
        ) : visible.length === 0 ? (
          <div className="empty-state">
            <Images size={44} />
            <h2>まだ写真がありません</h2>
            <p>
              {view === 'album'
                ? 'このアルバムに、最初の一枚を。'
                : '思い出の一枚から、はじめましょう。'}
            </p>
            <Button
              onClick={(event) =>
                open(
                  view === 'album' ? 'album' : 'library',
                  event.currentTarget,
                )
              }
            >
              <Plus size={16} />
              写真を追加
            </Button>
          </div>
        ) : (
          <ContinuousPhotoGrid>
            {visible.map((item, i) => (
              <div className="photo-tile" key={i}>
                <button
                  className="photo-open"
                  aria-label={item.name + 'を開く'}
                  onClick={() => {
                    setDetail(item);
                    setShowInfo(false);
                    setShowMembership(false);
                    setView('detail');
                  }}
                >
                  <img src={item.src} alt={item.name} />
                </button>
              </div>
            ))}
          </ContinuousPhotoGrid>
        )}
        <div className="library-footer">
          <span className="footer-mark">
            <Sun size={14} />
          </span>{' '}
          ふたりの思い出を、ここに。
        </div>
      </main>
      <nav className="mobile-bottom-nav" aria-label="メインナビゲーション">
        <button
          className={'mobile-nav-link' + (view === 'library' ? ' active' : '')}
          onClick={() => setView('library')}
        >
          <span className="mobile-nav-icon">
            <Images size={22} />
          </span>
          <span>フォト</span>
        </button>
        <button
          className={
            'mobile-nav-link' +
            (view === 'album' || view === 'albums' ? ' active' : '')
          }
          onClick={() => setView('albums')}
        >
          <span className="mobile-nav-icon">
            <FolderHeart size={22} />
          </span>
          <span>アルバム</span>
        </button>
      </nav>
      <Dialog
        open={dialog !== null}
        onOpenChange={(open) =>
          !open &&
          close(scenario === 'missing' && !exists ? 'albums' : undefined)
        }
      >
        <DialogContent
          className="photo-upload"
          closeDisabled={busy}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            if (opener.current?.isConnected) opener.current.focus();
            else heading.current?.focus();
          }}
        >
          <DialogTitle className="dialog-title">
            {dialog === 'album' ? 'アルバムに写真を追加' : '思い出を追加'}
          </DialogTitle>
          <DialogDescription className="dialog-description">
            {dialog === 'album' ? (
              <>
                <span style={{ display: 'block' }}>
                  追加先：<strong>「{album}」</strong>
                </span>
                <span style={{ display: 'block' }}>
                  選んだ写真はフォトにも保存されます。
                </span>
              </>
            ) : (
              '写真はフォトにだけ保存され、アルバムには入りません。'
            )}
          </DialogDescription>
          {items.length === 0 ? (
            <>
              <button
                type="button"
                className="upload-dropzone"
                style={{ minHeight: 154, padding: 12 }}
                onClick={() => input.current?.click()}
              >
                <span className="upload-illustration">
                  <ImagePlus size={32} />
                </span>
                <strong>写真を選択する</strong>
                <span>JPEG・PNG・WebP ／ 1枚50MB・6,000万画素まで</span>
              </button>
              <input
                hidden
                ref={input}
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp"
                onChange={(event) => {
                  const names = [...(event.target.files ?? [])].map(
                    ({ name }) => name,
                  );
                  event.target.value = '';
                  void simulate(names);
                }}
              />
            </>
          ) : busy ? (
            <p className="photo-upload-summary" role="status">
              写真を追加しています…
            </p>
          ) : (
            <>
              <p
                className="photo-upload-summary"
                role="status"
                tabIndex={-1}
                ref={summary}
              >
                {!exists
                  ? '追加先のアルバムが見つかりません'
                  : scenario === 'unconfirmed'
                    ? 'アルバムへの追加結果を確認してください'
                    : 'アルバムに追加できなかった写真があります'}
                <small>
                  アルバムに追加{' '}
                  {items.filter(({ state }) => state === 'added').length}
                  枚・フォトに保存{' '}
                  {items.filter(({ state }) => state !== 'waiting').length}枚
                </small>
              </p>
              <ul
                className="photo-upload-list"
                aria-label="ファイルごとの追加結果"
              >
                {items.map(({ name, state }, i) => (
                  <li
                    key={i}
                    data-state={
                      state === 'added'
                        ? 'saved'
                        : state === 'waiting'
                          ? 'waiting'
                          : 'unconfirmed'
                    }
                  >
                    <span className="photo-upload-name">{name}</span>
                    <span className="photo-upload-badge">{labels[state]}</span>
                  </li>
                ))}
              </ul>
              <p className="photo-upload-help">
                {!exists
                  ? '保存した写真はフォトにあります。別のアルバムには追加しません。'
                  : scenario === 'unconfirmed'
                    ? '写真はフォトに保存済みです。アルバムへの追加結果は、写真の情報で確認できます。写真は再送しません。'
                    : '写真は再送しません。フォトで写真を開き、「アルバムに追加・解除」から追加できます。'}
                {items.some(({ state }) => state === 'waiting') &&
                  '未送信の写真は選び直してください。'}
              </p>
              <div className="photo-upload-actions">
                <Button
                  variant="outline"
                  onClick={() => close(exists ? 'album' : 'albums')}
                >
                  {exists ? 'このアルバムに戻る' : 'アルバム一覧へ'}
                </Button>
                <Button onClick={() => close('library')}>フォトで確認</Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
