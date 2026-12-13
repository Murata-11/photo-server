import { originalPreviewUrl } from './lib/photos';
import { SwipePhotoStage } from './SwipePhotoStage';
import { SelectablePhotoTile } from './SelectablePhotoTile';
import { ContinuousPhotoGrid } from './ContinuousPhotoGrid';
import { BulkTrashDialog } from './BulkTrashDialog';
import './mobile-dark.css';
import './appearance.css';
import { AppearanceSettings } from './AppearanceSettings';
import { useAppearance } from './useAppearance';
import { BulkAlbumDialog } from './BulkAlbumDialog';
import { PhotoUploadDialog } from './PhotoUploadDialog';
import { AlbumEditor } from './AlbumEditor';
import { DeleteAlbumDialog } from './DeleteAlbumDialog';
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  MemoryRouter,
  NavLink,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useParams,
} from 'react-router-dom';
import {
  Images,
  Heart,
  FolderHeart,
  Trash2,
  Cloud,
  Plus,
  ArrowUp,
  Check,
  ArrowLeft,
  ArrowRight,
  Download,
  Info,
  X,
  LayoutGrid,
  Grid2X2,
  RotateCcw,
  LoaderCircle,
  ChevronRight,
  Menu,
  Sun,
  AlertCircle,
  ListChecks,
} from 'lucide-react';
import { Toaster, toast } from 'sonner';
import { Button } from './components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from './components/ui/dialog';
import { api } from './lib/api';
import type { components } from './lib/api.generated';
import { WishListPreview } from './wishes/WishListPreview';

type Photo = components['schemas']['Photo'];
type PhotoViewerState = { photoOrigin?: string; viewerIds?: string[] };

const navigation = [
  { to: '/', label: 'フォト', icon: Images },
  { to: '/favorites', label: 'お気に入り', icon: Heart },
  { to: '/albums', label: 'アルバム', icon: FolderHeart },
];
const wishNavigation = { to: '/wishes', label: 'リスト', icon: ListChecks };

export function App({
  initialPath = '/',
  initialUploadOpen = false,
  designPreview = true,
  wishListPreview,
  enableWishList = false,
}: {
  initialPath?: string;
  initialUploadOpen?: boolean;
  designPreview?: boolean;
  wishListPreview?: ReactNode;
  enableWishList?: boolean;
}) {
  return (
    <MemoryRouter initialEntries={[initialPath]}>
      <PhotoApp
        initialUploadOpen={initialUploadOpen}
        designPreview={designPreview}
        wishListPreview={wishListPreview}
        enableWishList={enableWishList}
      />
    </MemoryRouter>
  );
}
// A stable route component preserves the photo DOM when selection state changes.
function GalleryRoute({ render }: { render: (album?: string) => ReactNode }) {
  const { name } = useParams();
  return render(name);
}
function PhotoDetailRoute({
  render,
  onKeyDown,
}: {
  render: (id?: string) => ReactNode;
  onKeyDown: (event: KeyboardEvent) => void;
}) {
  const { id } = useParams();
  useEffect(() => {
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onKeyDown]);
  return render(id);
}
function PhotoApp({
  initialUploadOpen,
  designPreview,
  wishListPreview,
  enableWishList,
}: {
  initialUploadOpen: boolean;
  designPreview: boolean;
  wishListPreview?: ReactNode;
  enableWishList: boolean;
}) {
  const {
    value: appearance,
    resolved: resolvedAppearance,
    storageUnavailable,
    setValue: setAppearance,
  } = useAppearance();
  const [photos, setPhotos] = useState<Photo[]>([]),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(''),
    [compact, setCompact] = useState(false),
    [upload, setUpload] = useState<{ album?: string } | null>(
      initialUploadOpen ? {} : null,
    ),
    [deletePhoto, setDeletePhoto] = useState<Photo | null>(null),
    [albumModal, setAlbumModal] = useState(false),
    [albumName, setAlbumName] = useState(''),
    [deletingAlbum, setDeletingAlbum] = useState<string | null>(null),
    [newAlbums, setNewAlbums] = useState<string[]>([]),
    [pendingAlbumChecks, setPendingAlbumChecks] = useState<ReadonlySet<string>>(
      new Set(),
    ),
    [selected, setSelected] = useState<string[]>([]),
    [selectionMode, setSelectionMode] = useState(false),
    [bulkAlbumOpen, setBulkAlbumOpen] = useState(false),
    [bulkTrashOpen, setBulkTrashOpen] = useState(false),
    [mobileMenu, setMobileMenu] = useState(false),
    [accountOpen, setAccountOpen] = useState(false),
    [filter, setFilter] = useState('すべて'),
    [showInfo, setShowInfo] = useState(false),
    [displayName, setDisplayName] = useState(''),
    [editingAlbumPhoto, setEditingAlbumPhoto] = useState<Photo | null>(null),
    [albumEditorOpen, setAlbumEditorOpen] = useState(false);
  const navigate = useNavigate(),
    location = useLocation();
  const wishesRegion = useRef<HTMLDivElement>(null);
  const albumUploadOpener = useRef<HTMLButtonElement | null>(null);
  const albumHeading = useRef<HTMLHeadingElement>(null);
  const hasWishList = wishListPreview != null || enableWishList;
  const showingWishes = hasWishList && location.pathname === wishNavigation.to;
  const availableNavigation = hasWishList
    ? [...navigation, wishNavigation]
    : navigation;

  useLayoutEffect(() => {
    if (!showingWishes) return;
    window.scrollTo(0, 0);
    wishesRegion.current?.querySelector('h1')?.focus({ preventScroll: true });
  }, [showingWishes]);
  const photoListScrollTop = useRef<number | null>(null);
  useLayoutEffect(() => {
    if (location.pathname.startsWith('/photo/')) return;
    const top = photoListScrollTop.current;
    photoListScrollTop.current = null;
    if (location.pathname === '/' && top !== null && top !== window.scrollY) {
      window.scrollTo(0, top);
    }
  }, [location.pathname]);

  const ignoredPhotoClick = useRef<string | null>(null);
  const detailArrows = useRef(false);
  const accountMenu = useRef<HTMLDivElement>(null);
  useEffect(() => setAccountOpen(false), [location.pathname]);
  useEffect(() => {
    if (!accountOpen) return;
    const closeOutside = (event: PointerEvent) => {
      if (!accountMenu.current?.contains(event.target as Node))
        setAccountOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setAccountOpen(false);
        accountMenu.current
          ?.querySelector<HTMLButtonElement>('button')
          ?.focus();
      }
    };
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [accountOpen]);
  function photoOrigin(deleted = false) {
    const origin = (location.state as PhotoViewerState | null)?.photoOrigin;
    return typeof origin === 'string' &&
      (['/', '/favorites', '/trash', '/albums'].includes(origin) ||
        origin.startsWith('/album/'))
      ? origin
      : deleted
        ? '/trash'
        : '/';
  }
  function viewerPhotos(photo: Photo | undefined) {
    const comparable = photos.filter(
      (value) => value.deleted === photo?.deleted,
    );
    const ids = (location.state as PhotoViewerState | null)?.viewerIds;
    if (!photo || !ids?.includes(photo.id)) return comparable;
    // Preserve the original traversal after favorite or membership changes in detail.
    const byId = new Map(comparable.map((value) => [value.id, value]));
    return ids.flatMap((id) => {
      const value = byId.get(id);
      return value ? [value] : [];
    });
  }
  function openPhoto(id: string | undefined, list?: readonly Photo[]) {
    if (!id) return;
    const inViewer = location.pathname.startsWith('/photo/');
    if (location.pathname === '/') photoListScrollTop.current = window.scrollY;
    const origin = inViewer
      ? photoOrigin(photos.find((photo) => photo.id === id)?.deleted)
      : location.pathname;
    const viewerIds = inViewer
      ? (location.state as PhotoViewerState | null)?.viewerIds
      : list?.map((value) => value.id);
    navigate('/photo/' + id, {
      state: { photoOrigin: origin, viewerIds },
      replace: inViewer,
    });
  }

  function endSelection() {
    setSelected([]);
    setSelectionMode(false);
    ignoredPhotoClick.current = null;
  }
  function selectPhoto(id: string) {
    if (ignoredPhotoClick.current === id) {
      ignoredPhotoClick.current = null;
      return;
    }
    setSelected((previous) =>
      previous.includes(id)
        ? previous.filter((value) => value !== id)
        : [...previous, id],
    );
  }
  async function favoriteSelected() {
    const failed: string[] = [];
    for (const photo of photos.filter((photo) => selected.includes(photo.id)))
      if (!(await update(photo, { favorite: true }))) failed.push(photo.id);
    setSelected(failed);
    if (!failed.length) {
      setSelectionMode(false);
      toast.success('お気に入りに追加しました');
    }
  }
  async function load() {
    setLoading(true);
    setError('');
    try {
      const [savedPhotos, albums, me] = await Promise.all([
        api.list(),
        api.albums(),
        api.me(),
      ]);
      setPhotos(savedPhotos);
      setNewAlbums(albums);
      setDisplayName(me.displayName);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    load();
  }, []);
  useEffect(() => {
    endSelection();
    if (!location.pathname.startsWith('/photo/')) detailArrows.current = false;
    setMobileMenu(false);
    setFilter('すべて');
    setShowInfo(false);
    setAlbumEditorOpen(false);
    setEditingAlbumPhoto(null);
  }, [location.pathname]);
  async function update(photo: Photo, body: Parameters<typeof api.update>[1]) {
    try {
      const result = await api.update(photo.id, body);
      setPhotos((prev) => prev.map((p) => (p.id === result.id ? result : p)));
      return true;
    } catch {
      toast.error('変更を保存できませんでした');
      return false;
    }
  }
  async function toggleFavorite(photo: Photo) {
    if (await update(photo, { favorite: !photo.favorite }))
      toast.success(
        photo.favorite
          ? 'お気に入りから外しました'
          : 'お気に入りに追加しました',
      );
  }
  async function remove() {
    if (deletePhoto && (await update(deletePhoto, { deleted: true }))) {
      toast.success('ゴミ箱に移動しました');
      setDeletePhoto(null);
      if (location.pathname.startsWith('/photo/')) navigate('/');
    }
  }
  function dismissUpload({
    showLibrary,
    hasUnconfirmed,
    albumMissing,
  }: {
    showLibrary: boolean;
    hasUnconfirmed: boolean;
    albumMissing: boolean;
  }) {
    setUpload(null);
    if (showLibrary) navigate('/');
    else if (albumMissing) navigate('/albums');
    if (hasUnconfirmed || pendingAlbumChecks.size > 0)
      refreshUploadedPhotos(pendingAlbumChecks, pendingAlbumChecks.size > 0);
  }
  function refreshUploadedPhotos(
    reconcile: ReadonlySet<string>,
    scoped: boolean,
  ) {
    void api
      .list()
      .then((latest) => {
        if (!Array.isArray(latest)) throw new Error('Invalid photo list');
        const byId = new Map(latest.map((photo) => [photo.id, photo]));
        setPhotos((current) => {
          const ids = new Set(current.map(({ id }) => id));
          return [
            ...latest.filter(({ id }) => !ids.has(id)),
            ...current.map((photo) =>
              reconcile.has(photo.id) ? (byId.get(photo.id) ?? photo) : photo,
            ),
          ];
        });
        if (reconcile.size > 0)
          setPendingAlbumChecks(
            (previous) =>
              new Set(
                [...previous].filter(
                  (id) => !reconcile.has(id) || !byId.has(id),
                ),
              ),
          );
      })
      .catch(() =>
        toast.error(
          '一覧を更新できませんでした。画面を再読み込みして結果を確認してください。',
          scoped ? { toasterId: 'album-upload' } : undefined,
        ),
      );
  }
  const active = photos.filter((p) => !p.deleted),
    albumNames = [
      ...new Set([...photos.flatMap((p) => p.albums), ...newAlbums]),
    ];
  const isTrash = location.pathname === '/trash',
    isFavorite = location.pathname === '/favorites',
    isAlbums = location.pathname === '/albums';
  const title = isTrash
    ? 'ゴミ箱'
    : isFavorite
      ? 'お気に入り'
      : isAlbums
        ? 'アルバム'
        : 'フォト';
  function renderGallery(album?: string) {
    const base = photos.filter((p) =>
      isTrash
        ? p.deleted
        : !p.deleted &&
          (!isFavorite || p.favorite) &&
          (!album || p.albums.includes(album)),
    );
    const visible = base.filter((p) => filter !== 'お気に入り' || p.favorite);
    const dates = [...new Set(visible.map((p) => p.date))].sort().reverse();
    const continuousPhotos = designPreview;
    const minimalPhotos = continuousPhotos && !album && !isTrash && !isFavorite;
    const displayed = continuousPhotos
      ? [...visible].sort(
          (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt),
        )
      : visible;
    const scoped =
      isFavorite || album !== undefined
        ? continuousPhotos
          ? displayed
          : dates.flatMap((date) =>
              visible.filter((photo) => photo.date === date),
            )
        : undefined;
    const renderPhoto = (photo: Photo) =>
      designPreview ? (
        <SelectablePhotoTile
          key={photo.id}
          photo={photo}
          selected={selected.includes(photo.id)}
          selecting={selectionMode}
          onPointerStart={() => {
            ignoredPhotoClick.current = null;
          }}
          onLongPress={() => {
            ignoredPhotoClick.current = photo.id;
            setSelectionMode(true);
            setSelected([photo.id]);
          }}
          onKeyboardSelect={() => {
            ignoredPhotoClick.current = null;
            setSelectionMode(true);
            setSelected((previous) =>
              previous.includes(photo.id) ? previous : [...previous, photo.id],
            );
          }}
          onToggle={() => selectPhoto(photo.id)}
          onOpen={() => {
            if (ignoredPhotoClick.current === photo.id) {
              ignoredPhotoClick.current = null;
              return;
            }
            openPhoto(photo.id, scoped);
          }}
        />
      ) : (
        <div
          key={photo.id}
          data-uploaded-at={photo.createdAt}
          className={`photo-tile ${selected.includes(photo.id) ? 'selected' : ''}`}
        >
          <button
            className="photo-open"
            onClick={() => openPhoto(photo.id, scoped)}
            aria-label={`${photo.name}を開く`}
          >
            <img loading="lazy" src={photo.src} alt={photo.name} />
            <span className="tile-shade" />
            <span className="tile-name">{photo.name}</span>
          </button>
          <button
            className="photo-select"
            aria-label={`${photo.name}を選択`}
            aria-pressed={selected.includes(photo.id)}
            onClick={() =>
              setSelected((prev) =>
                prev.includes(photo.id)
                  ? prev.filter((id) => id !== photo.id)
                  : [...prev, photo.id],
              )
            }
          >
            <Check size={14} />
          </button>
          {photo.favorite && (
            <Heart className="tile-heart" size={17} fill="white" />
          )}
        </div>
      );
    return (
      <>
        {!minimalPhotos && (
          <div
            className={`page-heading${continuousPhotos ? ' album-gallery-heading' : ''}`}
          >
            <div>
              <div className="eyebrow">YOUR SHARED LIBRARY</div>
              <h1
                ref={album ? albumHeading : undefined}
                tabIndex={album ? -1 : undefined}
              >
                {album || title}
                {isFavorite && <Heart className="heading-heart" size={23} />}
              </h1>
              <p>
                {isTrash
                  ? '削除した写真を確認・復元できます'
                  : isFavorite
                    ? '何度でも見返したい、大切な一枚。'
                    : album
                      ? 'ふたりで集めた、とっておきの瞬間。'
                      : '何気ない毎日も、とっておきの思い出に。'}
              </p>
            </div>
            {!continuousPhotos && (
              <div className="heading-tools">
                <span className="photo-count">{base.length}枚の写真</span>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={compact ? '写真を大きく表示' : '写真を小さく表示'}
                  onClick={() => setCompact(!compact)}
                >
                  {compact ? <Grid2X2 size={20} /> : <LayoutGrid size={20} />}
                </Button>
              </div>
            )}
          </div>
        )}
        {!isTrash && !isFavorite && !album && active.length > 0 && (
          <div className="memories">
            <button
              className="memory memory-wide"
              onClick={() => openPhoto(active[0]?.id)}
            >
              <img src={active[0]?.src} alt={active[0]?.name} />
              <div className="memory-shade" />
              <span className="memory-tag">
                <Sun size={14} /> MOMENTS TO REMEMBER
              </span>
              <div className="memory-copy">
                <span>ふたりの、写真の記録</span>
                <p>共有した写真を見返そう。</p>
              </div>
              <span className="memory-arrow">
                <ArrowRight size={20} />
              </span>
            </button>
            <button className="memory" onClick={() => navigate('/favorites')}>
              <img
                src={(active.find((p) => p.favorite) ?? active[0])?.src}
                alt="お気に入りの写真"
              />
              <div className="memory-shade" />
              <span className="memory-tag">
                <Heart size={14} /> YOUR FAVORITES
              </span>
              <div className="memory-copy">
                <span>好きが集まる場所</span>
                <p>大切な瞬間を、もう一度。</p>
              </div>
              <span className="memory-arrow">
                <ArrowRight size={20} />
              </span>
            </button>
            <button className="memory" onClick={() => navigate('/albums')}>
              <img src={(active[2] ?? active[0])?.src} alt="共有した写真" />
              <div className="memory-shade" />
              <span className="memory-tag">A LITTLE ESCAPE</span>
              <div className="memory-copy">
                <span>思い出のアルバム</span>
                <p>写真をまとめて残そう。</p>
              </div>
              <span className="memory-arrow">
                <ArrowRight size={20} />
              </span>
            </button>
          </div>
        )}
        {!continuousPhotos && (
          <div className="gallery-toolbar">
            <div className="chip-group">
              <button
                className={filter === 'すべて' ? 'chip active' : 'chip'}
                onClick={() => setFilter('すべて')}
              >
                すべての写真
              </button>
              {!isTrash && !isFavorite && (
                <button
                  className={filter === 'お気に入り' ? 'chip active' : 'chip'}
                  onClick={() => setFilter('お気に入り')}
                >
                  <Heart size={14} />
                  お気に入り
                </button>
              )}
            </div>
            <span className="sort-label">
              <ArrowUp size={14} />
              追加日の新しい順（UTC）
            </span>
          </div>
        )}
        {selected.length > 0 && !designPreview && (
          <div className="selection-bar">
            {!isTrash && (
              <Button
                className="bulk-trash-trigger"
                variant="ghost"
                size="icon"
                aria-label="ゴミ箱に移動"
                title="ゴミ箱に移動"
                onClick={() => setBulkTrashOpen(true)}
              >
                <Trash2 size={18} />
              </Button>
            )}
            <div className="selection-summary">
              <Button
                variant="ghost"
                size="icon"
                aria-label="選択解除"
                onClick={() => setSelected([])}
              >
                <X size={18} />
              </Button>
              <strong>{selected.length}枚を選択中</strong>
            </div>
            <div className="selection-actions">
              {!isTrash && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setBulkAlbumOpen(true)}
                >
                  <FolderHeart size={16} />
                  アルバムに追加
                </Button>
              )}
              <Button variant="secondary" size="sm" onClick={favoriteSelected}>
                <Heart size={16} />
                お気に入りに追加
              </Button>
            </div>
          </div>
        )}
        {loading ? (
          <div className="empty-state">
            <LoaderCircle className="animate-spin" />
            <h2>写真を読み込んでいます</h2>
          </div>
        ) : error ? (
          <div className="empty-state">
            <AlertCircle size={38} />
            <h2>写真を読み込めませんでした</h2>
            <p>{error}</p>
            <Button onClick={load}>もう一度試す</Button>
          </div>
        ) : visible.length === 0 ? (
          <div className="empty-state">
            <Images size={44} />
            <h2>{isTrash ? 'ゴミ箱は空です' : 'まだ写真がありません'}</h2>
            <p>
              {album && base.length === 0
                ? 'このアルバムに、最初の一枚を。'
                : '思い出の一枚から、はじめましょう。'}
            </p>
            {!isTrash &&
              (!album || (base.length === 0 && albumNames.includes(album))) && (
                <Button
                  onClick={(event) => {
                    albumUploadOpener.current = album
                      ? event.currentTarget
                      : null;
                    setUpload(album ? { album } : {});
                  }}
                >
                  <Plus size={16} />
                  写真を追加
                </Button>
              )}
          </div>
        ) : continuousPhotos ? (
          <ContinuousPhotoGrid prioritizeThumbnails={minimalPhotos}>
            {displayed.map(renderPhoto)}
          </ContinuousPhotoGrid>
        ) : (
          dates.map((date) => (
            <section className="date-section" key={date}>
              <div className="date-heading">
                <h2>
                  {new Intl.DateTimeFormat('ja-JP', {
                    month: 'long',
                    day: 'numeric',
                    weekday: 'long',
                    timeZone: 'Asia/Tokyo',
                  }).format(new Date(date + 'T12:00:00+09:00'))}
                </h2>
                <span>{visible.find((p) => p.date === date)?.location}</span>
                <span className="date-line" />
                <span>{visible.filter((p) => p.date === date).length}枚</span>
              </div>
              <div className={`photo-grid ${compact ? 'compact' : ''}`}>
                {visible.filter((p) => p.date === date).map(renderPhoto)}
              </div>
            </section>
          ))
        )}
        <div className="library-footer">
          <span className="footer-mark">
            <Sun size={14} />
          </span>{' '}
          ふたりの思い出を、ここに。
        </div>
      </>
    );
  }
  function onPhotoKeyDown(event: KeyboardEvent) {
    if (albumEditorOpen || event.defaultPrevented) return;
    const id = location.pathname.slice('/photo/'.length);
    const photo = photos.find((value) => value.id === id);
    const siblings = viewerPhotos(photo);
    const index = siblings.findIndex((value) => value.id === id);
    if (event.key === 'Escape') navigate(photoOrigin(photo?.deleted));
    if (event.key === 'ArrowRight') openPhoto(siblings[index + 1]?.id);
    if (event.key === 'ArrowLeft') openPhoto(siblings[index - 1]?.id);
  }
  function renderDetail(id?: string) {
    const photo = photos.find((p) => p.id === id);
    const siblings = viewerPhotos(photo);
    const index = siblings.findIndex((p) => p.id === id);
    const previous = siblings[index - 1];
    const next = siblings[index + 1];
    if (loading)
      return (
        <div className="empty-state">
          <LoaderCircle className="animate-spin" />
        </div>
      );
    if (!photo)
      return (
        <div className="empty-state">
          <h2>写真が見つかりません</h2>
          <Button onClick={() => navigate('/')}>フォトに戻る</Button>
        </div>
      );
    return (
      <div className="detail">
        <div className="detail-toolbar">
          <Button
            variant="ghost"
            onClick={() => navigate(photoOrigin(photo.deleted))}
          >
            <ArrowLeft size={20} />
            戻る
          </Button>
          <span>
            {index + 1} / {siblings.length}
          </span>
          <div className="detail-actions">
            <Button
              variant="ghost"
              size="icon"
              aria-label="お気に入りを切り替え"
              onClick={() => toggleFavorite(photo)}
            >
              <Heart
                size={20}
                fill={photo.favorite ? '#ef6779' : 'none'}
                color={photo.favorite ? '#ef6779' : 'currentColor'}
              />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label="ダウンロード"
              asChild
            >
              <a href={photo.originalUrl} download={photo.name}>
                <Download size={20} />
              </a>
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label="アルバムに追加・解除"
              title="アルバムに追加・解除"
              data-album-editor-trigger
              onClick={() => {
                setEditingAlbumPhoto(photo);
                setAlbumEditorOpen(!albumEditorOpen);
                setShowInfo(false);
              }}
            >
              <FolderHeart size={20} />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label="写真の情報"
              onClick={() => {
                setShowInfo(!showInfo);
                setAlbumEditorOpen(false);
              }}
            >
              <Info size={20} />
            </Button>
            {photo.deleted ? (
              <Button
                variant="secondary"
                aria-label="復元"
                title="復元"
                onClick={async () => {
                  if (await update(photo, { deleted: false })) {
                    toast.success('写真を復元しました');
                    navigate('/trash');
                  }
                }}
              >
                <RotateCcw size={16} />
                <span className="detail-action-label">復元</span>
              </Button>
            ) : (
              <Button
                variant="ghost"
                size="icon"
                aria-label="写真を削除"
                onClick={() => setDeletePhoto(photo)}
              >
                <Trash2 size={20} />
              </Button>
            )}
          </div>
        </div>
        {designPreview ? (
          <SwipePhotoStage
            src={originalPreviewUrl(photo.originalUrl)}
            name={photo.name}
            initialArrowsVisible={detailArrows.current}
            onArrowsChange={(visible) => {
              detailArrows.current = visible;
            }}
            onPrevious={previous ? () => openPhoto(previous.id) : undefined}
            onNext={next ? () => openPhoto(next.id) : undefined}
          />
        ) : (
          <div className="detail-stage">
            <Button
              className="previous-photo"
              variant="outline"
              size="icon"
              aria-label="前の写真"
              disabled={index === 0}
              onClick={() => previous && openPhoto(previous.id)}
            >
              <ArrowLeft size={20} />
            </Button>
            <img
              className="detail-image"
              src={originalPreviewUrl(photo.originalUrl)}
              alt={photo.name}
            />
            <Button
              className="next-photo"
              variant="outline"
              size="icon"
              aria-label="次の写真"
              disabled={index === siblings.length - 1}
              onClick={() => next && openPhoto(next.id)}
            >
              <ArrowRight size={20} />
            </Button>
          </div>
        )}
        {!designPreview && (
          <div className="detail-caption">
            <h1>{photo.name}</h1>
            <p>
              {photo.date.replaceAll('-', ' / ')} ・ {photo.location}
            </p>
          </div>
        )}
        {showInfo && (
          <aside className="info-panel">
            <h2>写真の情報</h2>
            <p>ファイル名</p>
            <strong>{photo.name}</strong>
            <p>追加日（UTC）</p>
            <strong>{photo.date}</strong>
            <p>撮影情報</p>
            <strong>{photo.location}</strong>
            <p>アルバム</p>
            <div className="album-summary">
              {pendingAlbumChecks.has(photo.id) ? (
                <span>
                  所属を確認できません。画面を再読み込みしてください。
                </span>
              ) : !photo.albums.length ? (
                <span>アルバムなし</span>
              ) : (
                photo.albums
                  .slice(0, 3)
                  .map((name) => <span key={name}>{name}</span>)
              )}
              {!pendingAlbumChecks.has(photo.id) && photo.albums.length > 3 && (
                <span>ほか{photo.albums.length - 3}件</span>
              )}
            </div>
            <small>撮影日時・位置情報は元ファイルに保持しています。</small>
          </aside>
        )}
      </div>
    );
  }
  function renderAlbum(name?: string) {
    return (
      <>
        <button className="back-link" onClick={() => navigate('/albums')}>
          <ArrowLeft size={16} />
          アルバムに戻る
        </button>
        {name && newAlbums.includes(name) && (
          <div className="album-delete-action">
            <Button variant="ghost" onClick={() => setDeletingAlbum(name)}>
              <Trash2 size={18} /> アルバムを削除
            </Button>
          </div>
        )}
        {renderGallery(name)}
      </>
    );
  }
  return (
    <div
      data-appearance={designPreview ? resolvedAppearance : undefined}
      data-wish-preview={
        hasWishList ? (showingWishes ? 'active' : 'enabled') : undefined
      }
      className={`app-shell${designPreview ? ' mobile-dark' : ''}${designPreview && selectionMode ? ' photo-selection-mode' : ''}${designPreview && location.pathname.startsWith('/photo/') ? ' photo-detail-mode' : ''}`}
    >
      <Toaster position="bottom-center" richColors theme={resolvedAppearance} />
      <Toaster
        id="album-upload"
        position="bottom-center"
        offset={{ bottom: 96 }}
        mobileOffset={{ bottom: 96 }}
        richColors
        theme={resolvedAppearance}
      />
      <header className="topbar">
        {designPreview && selectionMode && (
          <div className="selection-count">
            <button aria-label="選択解除" onClick={endSelection}>
              <X size={21} />
            </button>
            <span role="status" aria-label={`${selected.length}枚を選択中`}>
              {selected.length}
            </span>
          </div>
        )}
        {!designPreview && (
          <button
            className="mobile-toggle"
            aria-label="メニュー"
            aria-expanded={mobileMenu}
            aria-controls="library-menu"
            onClick={() => setMobileMenu(!mobileMenu)}
          >
            <Menu />
          </button>
        )}
        <NavLink to="/" className="brand">
          <span className="brand-icon">
            <span />
            <span />
            <span />
            <span />
          </span>
          <span>
            ひより<span className="brand-dot">.</span>
          </span>
        </NavLink>
        <Button
          className="mobile-upload"
          variant="secondary"
          size="icon"
          aria-label="写真をアップロード"
          onClick={() => setUpload({})}
        >
          <Plus size={23} />
        </Button>
        <div className="header-right">
          <span className="private-label">
            <span />
            ふたりだけのスペース
          </span>
          {designPreview ? (
            <div className="account-menu-container" ref={accountMenu}>
              <button
                className="avatar"
                aria-label="アカウントメニュー"
                aria-expanded={accountOpen}
                aria-controls="account-navigation"
                onClick={() => setAccountOpen((open) => !open)}
              >
                H
              </button>
              {accountOpen && (
                <nav
                  id="account-navigation"
                  className="account-navigation"
                  aria-label="ライブラリのその他の画面"
                >
                  <p>{displayName}</p>
                  <NavLink to="/favorites">お気に入り</NavLink>
                  <NavLink to="/trash">ゴミ箱</NavLink>
                  <AppearanceSettings
                    value={appearance}
                    onChange={setAppearance}
                    resolved={resolvedAppearance}
                    storageUnavailable={storageUnavailable}
                  />
                </nav>
              )}
            </div>
          ) : (
            <button
              className="avatar"
              aria-label="共有スペースの情報"
              onClick={() =>
                toast.info(
                  displayName +
                    'として接続しています。ふたりの共有ライブラリです。',
                )
              }
            >
              H
            </button>
          )}
        </div>
      </header>
      {!designPreview && mobileMenu && (
        <button
          className="mobile-menu-backdrop"
          aria-label="メニューを閉じる"
          onClick={() => setMobileMenu(false)}
        />
      )}
      {!designPreview && (
        <aside
          id="library-menu"
          className={`sidebar ${mobileMenu ? 'mobile-open' : ''}`}
        >
          <Button className="upload-button" onClick={() => setUpload({})}>
            <Plus size={22} />
            写真を追加
          </Button>
          <nav>
            {availableNavigation.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                end
                className={({ isActive }) =>
                  `nav-link ${isActive ? 'active' : ''}`
                }
              >
                <Icon size={21} />
                <span>{label}</span>
                {to === '/' && (
                  <span className="nav-count">{active.length}</span>
                )}
              </NavLink>
            ))}
            <div className="nav-separator" />
            <NavLink
              to="/trash"
              className={({ isActive }) =>
                `nav-link ${isActive ? 'active' : ''}`
              }
            >
              <Trash2 size={21} />
              <span>ゴミ箱</span>
            </NavLink>
          </nav>
          <div className="sidebar-bottom">
            <div className="space-card">
              <div className="space-icon">
                <Cloud size={21} />
              </div>
              <div>
                <strong>ふたりのライブラリ</strong>
                <span>思い出を、一緒に。</span>
              </div>
              <div className="small-avatars">
                <span>H</span>
                <span>M</span>
              </div>
            </div>
            <div className="prototype-note">
              <span />
              デザインプレビュー
            </div>
          </div>
        </aside>
      )}
      <main className="main-content">
        {hasWishList && (
          <div ref={wishesRegion} hidden={!showingWishes}>
            {wishListPreview ??
              (showingWishes && <WishListPreview embedded persisted />)}
          </div>
        )}
        <Routes>
          {hasWishList && <Route path={wishNavigation.to} element={null} />}
          <Route path="/" element={<GalleryRoute render={renderGallery} />} />
          <Route
            path="/favorites"
            element={<GalleryRoute render={renderGallery} />}
          />
          <Route
            path="/trash"
            element={<GalleryRoute render={renderGallery} />}
          />
          <Route
            path="/albums"
            element={
              <>
                <div className="page-heading">
                  <div>
                    <div className="eyebrow">COLLECTIONS OF YOUR DAYS</div>
                    <h1>アルバム</h1>
                    <p>思い出をまとめて、何度でも。</p>
                  </div>
                  <Button
                    variant="secondary"
                    onClick={() => setAlbumModal(true)}
                  >
                    <Plus size={18} />
                    アルバムを作成
                  </Button>
                </div>
                <div className="album-grid">
                  {albumNames.map((name) => {
                    const cover = active.find((p) => p.albums.includes(name));
                    return (
                      <button
                        className="album-card"
                        key={name}
                        onClick={() =>
                          navigate('/album/' + encodeURIComponent(name))
                        }
                      >
                        {cover ? (
                          <img src={cover.src} alt={name} />
                        ) : (
                          <div className="album-placeholder">
                            <FolderHeart size={45} />
                          </div>
                        )}
                        <h2>
                          {name}
                          <ChevronRight size={18} />
                        </h2>
                        <p>
                          {active.filter((p) => p.albums.includes(name)).length}
                          枚の写真
                        </p>
                      </button>
                    );
                  })}
                  <button
                    className="new-album"
                    onClick={() => setAlbumModal(true)}
                  >
                    <Plus size={30} />
                    <span>新しいアルバム</span>
                  </button>
                </div>
              </>
            }
          />
          <Route
            path="/album/:name"
            element={<GalleryRoute render={renderAlbum} />}
          />
          <Route
            path="/photo/:id"
            element={
              <PhotoDetailRoute
                render={renderDetail}
                onKeyDown={onPhotoKeyDown}
              />
            }
          />
        </Routes>
      </main>
      {!mobileMenu && !(designPreview && selectionMode) && (
        <nav className="mobile-bottom-nav" aria-label="メインナビゲーション">
          {(designPreview
            ? availableNavigation.filter(({ to }) => to !== '/favorites')
            : availableNavigation
          ).map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end
              className={({ isActive }) =>
                `mobile-nav-link ${isActive || (to === '/albums' && location.pathname.startsWith('/album/')) ? 'active' : ''}`
              }
            >
              <span className="mobile-nav-icon">
                <Icon size={22} />
              </span>
              <span>{label}</span>
            </NavLink>
          ))}
          {designPreview && (
            <button
              className="mobile-nav-link"
              onClick={() => setAlbumModal(true)}
            >
              <span className="mobile-nav-icon">
                <Plus size={22} />
              </span>
              <span>作成</span>
            </button>
          )}
        </nav>
      )}
      {designPreview && selectionMode && (
        <section className="selection-panel" aria-label="選択した写真の操作">
          <span className="selection-panel-handle" aria-hidden="true" />
          <div className="selection-panel-actions">
            {!isTrash && (
              <button
                disabled={!selected.length}
                onClick={() => setBulkAlbumOpen(true)}
              >
                <FolderHeart size={24} />
                <span>アルバムに追加</span>
              </button>
            )}
            <button disabled={!selected.length} onClick={favoriteSelected}>
              <Heart size={24} />
              <span>お気に入り</span>
            </button>
            {!isTrash && (
              <button
                disabled={!selected.length}
                onClick={() => setBulkTrashOpen(true)}
              >
                <Trash2 size={24} />
                <span>ゴミ箱に移動</span>
              </button>
            )}
          </div>
        </section>
      )}
      <BulkTrashDialog
        open={bulkTrashOpen}
        onOpenChange={setBulkTrashOpen}
        photoIds={selected}
        album={
          location.pathname.startsWith('/album/')
            ? decodeURIComponent(location.pathname.slice('/album/'.length))
            : undefined
        }
        onSaved={(ids) => {
          endSelection();
          setPhotos((previous) =>
            previous.map((photo) =>
              ids.includes(photo.id) ? { ...photo, deleted: true } : photo,
            ),
          );
        }}
        onReload={async () => {
          const [nextPhotos, nextAlbums] = await Promise.all([
            api.list(),
            api.albums(),
          ]);
          setPhotos(nextPhotos);
          setNewAlbums(nextAlbums);
        }}
      />
      {deletingAlbum !== null && (
        <DeleteAlbumDialog
          key={deletingAlbum}
          name={deletingAlbum}
          onClose={() => setDeletingAlbum(null)}
          onDeleted={() => {
            endSelection();
            setPhotos((previous) =>
              previous.map((photo) => ({
                ...photo,
                albums: photo.albums.filter((name) => name !== deletingAlbum),
              })),
            );
            setNewAlbums((previous) =>
              previous.filter((name) => name !== deletingAlbum),
            );
            navigate('/albums');
          }}
          onReload={async () => {
            const [nextPhotos, nextAlbums] = await Promise.all([
              api.list(),
              api.albums(),
            ]);
            setPhotos(nextPhotos);
            setNewAlbums(nextAlbums);
          }}
        />
      )}
      <BulkAlbumDialog
        open={bulkAlbumOpen}
        onOpenChange={setBulkAlbumOpen}
        photoIds={selected}
        albums={newAlbums}
        onSaved={endSelection}
        onReload={async () => {
          const [nextPhotos, nextAlbums] = await Promise.all([
            api.list(),
            api.albums(),
          ]);
          setPhotos(nextPhotos);
          setNewAlbums(nextAlbums);
        }}
      />
      <PhotoUploadDialog
        open={upload !== null}
        album={upload?.album}
        onDismiss={dismissUpload}
        onAlbumUnconfirmed={(id) =>
          setPendingAlbumChecks((pending) => new Set([...pending, id]))
        }
        onAlbumMissing={(name) => {
          setNewAlbums((albums) => albums.filter((album) => album !== name));
          setPhotos((current) =>
            current.map((photo) =>
              photo.albums.includes(name)
                ? {
                    ...photo,
                    albums: photo.albums.filter((album) => album !== name),
                  }
                : photo,
            ),
          );
        }}
        onCloseAutoFocus={(event) => {
          const opener = albumUploadOpener.current;
          albumUploadOpener.current = null;
          if (!opener) return;
          if (opener.isConnected) {
            event.preventDefault();
            opener.focus();
          } else if (albumHeading.current) {
            event.preventDefault();
            albumHeading.current.focus();
          }
        }}
        onSaved={(photo) =>
          setPhotos((prev) => [
            photo,
            ...prev.filter(({ id }) => id !== photo.id),
          ])
        }
        onComplete={(count, addedPhotoIds) => {
          setUpload(null);
          if (upload?.album) {
            refreshUploadedPhotos(new Set(addedPhotoIds), true);
            toast.success(
              '「' + upload.album + '」に' + count + '枚追加しました',
              {
                toasterId: 'album-upload',
              },
            );
          } else {
            navigate('/');
            toast.success(count + '枚の写真を追加しました');
          }
        }}
      />
      <Dialog
        open={!!deletePhoto}
        onOpenChange={(open) => !open && setDeletePhoto(null)}
      >
        <DialogContent>
          <DialogTitle className="dialog-title">
            ゴミ箱に移動しますか？
          </DialogTitle>
          <DialogDescription className="dialog-description">
            「{deletePhoto?.name}
            」をライブラリから移動します。ゴミ箱から元に戻せます。
          </DialogDescription>
          <div className="dialog-buttons">
            <Button variant="outline" onClick={() => setDeletePhoto(null)}>
              キャンセル
            </Button>
            <Button variant="destructive" onClick={remove}>
              ゴミ箱に移動
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      {editingAlbumPhoto && (
        <AlbumEditor
          key={editingAlbumPhoto.id}
          open={albumEditorOpen}
          photo={editingAlbumPhoto}
          names={albumNames}
          onPhotos={setPhotos}
          onClose={() => {
            setAlbumEditorOpen(false);
          }}
        />
      )}
      <Dialog open={albumModal} onOpenChange={setAlbumModal}>
        <DialogContent>
          <DialogTitle className="dialog-title">新しいアルバム</DialogTitle>
          <DialogDescription className="dialog-description">
            思い出に、名前をつけましょう。
          </DialogDescription>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const name = albumName.trim();
              if (!name) return;
              if (albumNames.includes(name)) {
                toast.error('同じ名前のアルバムがあります');
                return;
              }
              try {
                await api.createAlbum(name);
              } catch (error) {
                toast.error((error as Error).message);
                return;
              }
              setNewAlbums((prev) => [...prev, name]);
              setAlbumModal(false);
              setAlbumName('');
              navigate('/album/' + encodeURIComponent(name));
              toast.success(
                'アルバムを作成しました。この画面の「写真を追加」から入れられます。',
                { toasterId: 'album-upload' },
              );
            }}
          >
            <label className="input-label" htmlFor="album-name">
              アルバム名
            </label>
            <input
              id="album-name"
              className="text-input"
              placeholder="例：ふたりの夏休み"
              value={albumName}
              maxLength={50}
              onChange={(e) => setAlbumName(e.target.value)}
              required
            />
            <div className="dialog-buttons">
              <Button
                type="button"
                variant="outline"
                onClick={() => setAlbumModal(false)}
              >
                キャンセル
              </Button>
              <Button type="submit">作成する</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
