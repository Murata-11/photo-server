import {
  ArrowLeft,
  Check,
  Circle,
  ListChecks,
  NotebookPen,
  Plus,
} from 'lucide-react';
import {
  type FormEvent,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { useAppearance } from '../useAppearance';
import { WishItemDialog, type WishItemMemo } from './WishItemDialog';
import { api } from '../lib/api';
import '../wish-list-preview.css';

const genres = [
  { id: 'places', label: '行きたいところ', example: '海辺の水族館' },
  { id: 'activities', label: 'やりたいこと', example: '陶芸を体験する' },
  { id: 'food', label: '食べたいもの', example: '焼きたてのカヌレ' },
] as const;

type Genre = (typeof genres)[number]['id'];

type Wish = {
  id: number | string;
  genre: Genre;
  title: string;
  done: boolean;
};

const samples: Wish[] = [
  { id: 1, genre: 'places', title: '海辺の水族館へ行く', done: false },
  {
    id: 2,
    genre: 'places',
    title:
      '秋の紅葉を見ながら、湖の周りをゆっくり歩いて展望台まで行ける遊歩道を訪ねる',
    done: false,
  },
  { id: 3, genre: 'places', title: '駅前の小さな本屋に立ち寄る', done: true },
  { id: 4, genre: 'activities', title: '陶芸で小さな器を作る', done: false },
  { id: 5, genre: 'activities', title: 'フィルムカメラで散歩する', done: true },
  { id: 6, genre: 'food', title: '焼きたてのカヌレを食べる', done: false },
  { id: 7, genre: 'food', title: '季節のフルーツパフェを食べる', done: true },
];

export function WishListPreview({
  empty = false,
  embedded = false,
  failMemoSave = false,
  persisted = false,
  onBack,
}: {
  empty?: boolean;
  embedded?: boolean;
  failMemoSave?: boolean;
  persisted?: boolean;
  onBack?: () => void;
}) {
  const { resolved } = useAppearance();
  const uid = useId();
  const [genre, setGenre] = useState<Genre>('places');
  const [items, setItems] = useState<Wish[]>(() =>
    empty || persisted ? [] : samples,
  );
  const [listLoading, setListLoading] = useState(persisted);
  const [listError, setListError] = useState<string>();
  const [writeError, setWriteError] = useState<string>();
  const [listAttempt, setListAttempt] = useState(0);
  const [saving, setSaving] = useState(false);
  const saveLock = useRef(false);
  const [memoLoading, setMemoLoading] = useState(false);
  const [memoHistoryError, setMemoHistoryError] = useState<string>();
  const [memoAttempt, setMemoAttempt] = useState(0);
  const [drafts, setDrafts] = useState<Record<Genre, string>>({
    places: '',
    activities: '',
    food: '',
  });
  const [message, setMessage] = useState('');
  const [memoItemId, setMemoItemId] = useState<number | string | null>(null);
  const [memoSaveError, setMemoSaveError] = useState<string>();
  const [memos, setMemos] = useState<
    Partial<Record<number | string, WishItemMemo[]>>
  >(() =>
    empty || persisted
      ? {}
      : {
          1: [
            {
              id: 1,
              author: '相手',
              text: '土日は混みそう。開館時間を確認する。',
            },
          ],
        },
  );
  const nextMemoId = useRef(2);
  const memoButton = useRef<HTMLButtonElement | null>(null);
  const nextId = useRef(samples.length + 1);
  const list = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const tabList = useRef<HTMLDivElement>(null);
  const focusWish = useRef<number | string | null>(null);
  const selected = genres.find((entry) => entry.id === genre) ?? genres[0];
  const current = items.filter((wish) => wish.genre === genre);
  const title = drafts[genre];
  const memoItem = items.find((item) => item.id === memoItemId);

  useEffect(() => {
    if (!persisted) return;
    let live = true;
    void api.listWishes().then(
      (rows) => {
        if (!live) return;
        setItems(rows);
        setListLoading(false);
      },
      () => {
        if (!live) return;
        setListError('リストを読み込めませんでした。');
        setListLoading(false);
      },
    );
    return () => {
      live = false;
    };
  }, [persisted, listAttempt]);

  useEffect(() => {
    if (!persisted || typeof memoItemId !== 'string') return;
    let live = true;
    void api.listWishMemos(memoItemId).then(
      (rows) => {
        if (!live) return;
        const history: WishItemMemo[] = rows.map((row) => ({
          id: row.id,
          text: row.text,
          author: row.mine ? '自分' : '相手',
        }));
        setMemos((previous) => ({ ...previous, [memoItemId]: history }));
        setMemoLoading(false);
      },
      () => {
        if (!live) return;
        setMemoHistoryError('メモを読み込めませんでした。');
        setMemoLoading(false);
      },
    );
    return () => {
      live = false;
    };
  }, [persisted, memoItemId, memoAttempt]);

  function retryList() {
    setListError(undefined);
    setListLoading(true);
    setListAttempt((i) => i + 1);
  }

  async function write(action: () => Promise<void>, onError: () => void) {
    if (saveLock.current) return;
    saveLock.current = true;
    setSaving(true);
    try {
      await action();
    } catch {
      onError();
    } finally {
      saveLock.current = false;
      setSaving(false);
    }
  }

  function replaceWish(wish: Wish) {
    setItems((previous) =>
      previous.map((item) => (item.id === wish.id ? wish : item)),
    );
  }

  useLayoutEffect(() => {
    if (focusWish.current === null) return;
    list.current
      ?.querySelector<HTMLInputElement>(`[data-wish-id="${focusWish.current}"]`)
      ?.focus();
    focusWish.current = null;
  }, [items]);

  function selectGenre(value: Genre) {
    setGenre(value);
    setMessage('');
    setWriteError(undefined);
  }

  function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = title.trim();
    if (!trimmed || listLoading || listError) return;
    if (persisted) {
      setWriteError(undefined);
      void write(
        async () => {
          const item = await api.createWish({ genre, title: trimmed });
          setItems((previous) => [...previous, item]);
          setDrafts((previous) => ({
            ...previous,
            [genre]: previous[genre] === title ? '' : previous[genre],
          }));
          setMessage(`「${trimmed}」を追加しました`);
        },
        () => setWriteError('追加できませんでした。入力内容は残っています。'),
      );
      return;
    }
    const wish = { id: nextId.current++, genre, title: trimmed, done: false };
    setItems((previous) => [...previous, wish]);
    setDrafts((previous) => ({ ...previous, [genre]: '' }));
    setMessage(`「${trimmed}」を追加しました`);
    input.current?.focus();
  }

  function toggle(wish: Wish) {
    if (persisted && typeof wish.id === 'string') {
      const id = wish.id;
      setWriteError(undefined);
      void write(
        async () => {
          const changed = await api.updateWish(id, { done: !wish.done });
          focusWish.current =
            document.activeElement?.getAttribute('data-wish-id') === id
              ? id
              : null;
          replaceWish(changed);
          setMessage(changed.done ? '完了にしました' : '未完了に戻しました');
        },
        () => setWriteError('完了状態を保存できませんでした。'),
      );
      return;
    }
    focusWish.current = wish.id;
    setItems((previous) =>
      previous.map((item) =>
        item.id === wish.id ? { ...item, done: !item.done } : item,
      ),
    );
    setMessage(wish.done ? '未完了に戻しました' : '完了にしました');
  }

  const Content = embedded ? 'div' : 'main';

  return (
    <div
      className={
        embedded ? 'wish-preview wish-preview--embedded' : 'wish-preview'
      }
      data-appearance={resolved}
    >
      {!embedded && (
        <header className="wish-topbar">
          {onBack && (
            <button className="wish-back" type="button" onClick={onBack}>
              <ArrowLeft size={20} aria-hidden="true" />
              写真に戻る
            </button>
          )}
          <div className="brand">
            <span className="brand-icon" aria-hidden="true">
              <span />
              <span />
              <span />
              <span />
            </span>
            <span>
              ひより<span className="brand-dot">.</span>
            </span>
          </div>
          <button
            className="wish-add-shortcut"
            type="button"
            aria-label={`「${selected.label}」の入力欄を開く`}
            aria-controls={`${uid}-input`}
            onClick={() => input.current?.focus()}
          >
            <Plus size={22} aria-hidden="true" />
          </button>
        </header>
      )}
      <Content className="wish-main">
        <div className="wish-content">
          <h1 id={`${uid}-title`} tabIndex={embedded ? -1 : undefined}>
            <ListChecks aria-hidden="true" size={28} />
            やりたいことリスト
          </h1>
          <div
            className="wish-tabs"
            ref={tabList}
            role="tablist"
            aria-labelledby={`${uid}-title`}
          >
            {genres.map((entry, index) => (
              <button
                key={entry.id}
                id={`${uid}-${entry.id}`}
                type="button"
                role="tab"
                aria-controls={`${uid}-panel`}
                aria-selected={genre === entry.id}
                tabIndex={genre === entry.id ? 0 : -1}
                onClick={() => selectGenre(entry.id)}
                onKeyDown={(event) => {
                  const last = genres.length - 1;
                  const targets: Record<string, number> = {
                    ArrowLeft: (index + last) % genres.length,
                    ArrowRight: (index + 1) % genres.length,
                    Home: 0,
                    End: last,
                  };
                  const target = targets[event.key];
                  if (target === undefined) return;
                  event.preventDefault();
                  const next = genres[target];
                  if (!next) return;
                  selectGenre(next.id);
                  tabList.current?.querySelectorAll('button')[target]?.focus();
                }}
              >
                {entry.label}
              </button>
            ))}
          </div>
          <div
            id={`${uid}-panel`}
            role="tabpanel"
            aria-labelledby={`${uid}-${genre}`}
            ref={list}
          >
            <form className="wish-form" onSubmit={add}>
              <label htmlFor={`${uid}-input`}>「{selected.label}」に追加</label>
              <div className="wish-input-row">
                <input
                  id={`${uid}-input`}
                  ref={input}
                  type="text"
                  value={title}
                  maxLength={120}
                  placeholder={`例：${selected.example}`}
                  onChange={(event) => {
                    const value = event.target.value;
                    setDrafts((previous) => ({ ...previous, [genre]: value }));
                  }}
                  onKeyDown={(event) => {
                    if (
                      event.key === 'Enter' &&
                      event.nativeEvent.isComposing
                    ) {
                      event.preventDefault();
                    }
                  }}
                />
                <button
                  type="submit"
                  disabled={
                    !title.trim() || saving || listLoading || Boolean(listError)
                  }
                >
                  <Plus size={18} aria-hidden="true" />
                  追加
                </button>
              </div>
            </form>
            {writeError && <p role="alert">{writeError}</p>}
            {listLoading ? (
              <p role="status">リストを読み込み中です。</p>
            ) : listError ? (
              <div>
                <p role="alert">{listError}</p>
                <button type="button" className="wish-back" onClick={retryList}>
                  再読み込み
                </button>
              </div>
            ) : current.length === 0 ? (
              <div className="wish-empty">
                <ListChecks aria-hidden="true" size={28} />
                <h2>まだ項目がありません</h2>
                <p>入力欄から最初の項目を追加できます。</p>
              </div>
            ) : (
              [false, true].map((done) => {
                const group = current.filter((wish) => wish.done === done);
                const headingId = `${uid}-${done ? 'done' : 'pending'}`;
                return (
                  <section
                    className="wish-group"
                    key={headingId}
                    aria-labelledby={headingId}
                  >
                    <h2 id={headingId}>
                      {done ? '完了' : '未完了'} <span>{group.length}件</span>
                    </h2>
                    {group.length ? (
                      <ul>
                        {group.map((wish) => (
                          <li
                            key={wish.id}
                            className={
                              embedded ? 'wish-item-with-actions' : undefined
                            }
                          >
                            <label className="wish-row">
                              <input
                                className="wish-visually-hidden"
                                type="checkbox"
                                data-wish-id={wish.id}
                                checked={wish.done}
                                aria-disabled={saving}
                                onChange={() => toggle(wish)}
                              />
                              <span className="wish-check" aria-hidden="true">
                                {done ? (
                                  <Check size={16} />
                                ) : (
                                  <Circle size={21} />
                                )}
                              </span>
                              <span>{wish.title}</span>
                            </label>
                            {embedded && (
                              <button
                                className="wish-item-memo"
                                type="button"
                                aria-haspopup="dialog"
                                disabled={saving}
                                aria-label={`「${wish.title}」のメモ`}
                                onClick={(event) => {
                                  memoButton.current = event.currentTarget;
                                  setMemoSaveError(undefined);
                                  setMemoHistoryError(undefined);
                                  setMemoLoading(persisted);
                                  setMemoItemId(wish.id);
                                }}
                              >
                                <NotebookPen size={17} aria-hidden="true" />
                                メモ
                              </button>
                            )}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="wish-group-empty">
                        {done
                          ? '完了した項目はまだありません。'
                          : '未完了の項目はありません。'}
                      </p>
                    )}
                  </section>
                );
              })
            )}
          </div>
          <p role="status" className="wish-visually-hidden">
            {message}
          </p>
        </div>
      </Content>
      {memoItem && (
        <WishItemDialog
          key={memoItem.id}
          title={memoItem.title}
          memos={memos[memoItem.id] ?? []}
          appearance={resolved}
          saveError={memoSaveError}
          persisted={persisted}
          loading={memoLoading}
          saving={saving}
          historyError={memoHistoryError}
          onRetryHistory={() => {
            setMemoHistoryError(undefined);
            setMemoLoading(true);
            setMemoAttempt((i) => i + 1);
          }}
          onSave={(title, memo) => {
            if (persisted && typeof memoItem.id === 'string') {
              const id = memoItem.id;
              setMemoSaveError(undefined);
              void write(
                async () => {
                  const changed = await api.updateWish(id, {
                    ...(title !== memoItem.title ? { title } : {}),
                    ...(memo ? { memo } : {}),
                  });
                  replaceWish(changed);
                  setMemoItemId(null);
                  setMessage(`「${changed.title}」を保存しました`);
                },
                () =>
                  setMemoSaveError(
                    '保存を確認できませんでした。入力内容は残っています。再送前に保存済みのメモを確認してください。',
                  ),
              );
              return;
            }
            if (failMemoSave) {
              setMemoSaveError(
                '保存できませんでした。入力内容は残っています。',
              );
              return;
            }
            if (title !== memoItem.title) {
              setItems((previous) =>
                previous.map((item) =>
                  item.id === memoItem.id ? { ...item, title } : item,
                ),
              );
            }
            if (memo) {
              const id = nextMemoId.current++;
              setMemos((previous) => ({
                ...previous,
                [memoItem.id]: [
                  ...(previous[memoItem.id] ?? []),
                  { id, author: '自分' as const, text: memo },
                ],
              }));
            }
            setMemoItemId(null);
            setMessage(`「${title}」を保存しました`);
          }}
          onClose={() => setMemoItemId(null)}
          restoreFocus={() =>
            memoButton.current?.focus({ preventScroll: true })
          }
        />
      )}
    </div>
  );
}
