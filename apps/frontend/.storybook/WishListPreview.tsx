import {
  ArrowLeft,
  Check,
  Circle,
  ListChecks,
  MessageCircle,
  Pencil,
  Plus,
} from 'lucide-react';
import {
  type FormEvent,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { useAppearance } from '../src/useAppearance';
import { WishItemDialog, type WishChatMessage } from './WishItemDialog';
import '../src/wish-list-preview.css';

const genres = [
  { id: 'places', label: '行きたいところ', example: '海辺の水族館' },
  { id: 'activities', label: 'やりたいこと', example: '陶芸を体験する' },
  { id: 'food', label: '食べたいもの', example: '焼きたてのカヌレ' },
] as const;

type Genre = (typeof genres)[number]['id'];

type Wish = {
  id: number;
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
  onBack,
}: {
  empty?: boolean;
  embedded?: boolean;
  onBack?: () => void;
}) {
  const { resolved } = useAppearance();
  const uid = useId();
  const [genre, setGenre] = useState<Genre>('places');
  const [items, setItems] = useState<Wish[]>(() => (empty ? [] : samples));
  const [drafts, setDrafts] = useState<Record<Genre, string>>({
    places: '',
    activities: '',
    food: '',
  });
  const [message, setMessage] = useState('');
  const [action, setAction] = useState<{
    mode: 'edit' | 'chat';
    id: number;
  } | null>(null);
  const [chats, setChats] = useState<
    Partial<Record<number, WishChatMessage[]>>
  >(() =>
    empty
      ? {}
      : {
          1: [
            {
              id: 1,
              author: '相手',
              text: '水族館、今度の休みに行ってみない？',
            },
          ],
        },
  );
  const nextMessageId = useRef(2);
  const actionButton = useRef<HTMLButtonElement | null>(null);
  const nextId = useRef(samples.length + 1);
  const list = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const tabList = useRef<HTMLDivElement>(null);
  const focusWish = useRef<number | null>(null);
  const selected = genres.find((entry) => entry.id === genre) ?? genres[0];
  const current = items.filter((wish) => wish.genre === genre);
  const title = drafts[genre];
  const actionWish = action && items.find((item) => item.id === action.id);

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
  }

  function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;
    const wish = { id: nextId.current++, genre, title: trimmed, done: false };
    setItems((previous) => [...previous, wish]);
    setDrafts((previous) => ({ ...previous, [genre]: '' }));
    setMessage(`「${trimmed}」を追加しました`);
    input.current?.focus();
  }

  function toggle(wish: Wish) {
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
                <button type="submit" disabled={!title.trim()}>
                  <Plus size={18} aria-hidden="true" />
                  追加
                </button>
              </div>
            </form>
            {current.length === 0 ? (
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
                              <div className="wish-item-actions">
                                <button
                                  type="button"
                                  title="編集"
                                  aria-label={`「${wish.title}」を編集`}
                                  onClick={(event) => {
                                    actionButton.current = event.currentTarget;
                                    setAction({ mode: 'edit', id: wish.id });
                                  }}
                                >
                                  <Pencil size={17} aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  title="チャット"
                                  aria-label={`「${wish.title}」のチャット`}
                                  onClick={(event) => {
                                    actionButton.current = event.currentTarget;
                                    setAction({ mode: 'chat', id: wish.id });
                                  }}
                                >
                                  <MessageCircle size={18} aria-hidden="true" />
                                </button>
                              </div>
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
      {action && actionWish && (
        <WishItemDialog
          key={`${action.mode}:${action.id}`}
          mode={action.mode}
          title={actionWish.title}
          messages={chats[action.id] ?? []}
          appearance={resolved}
          onRename={(title) => {
            setItems((previous) =>
              previous.map((item) =>
                item.id === action.id ? { ...item, title } : item,
              ),
            );
            setAction(null);
            setMessage(`「${title}」に変更しました`);
          }}
          onSend={(text) => {
            const id = nextMessageId.current++;
            setChats((previous) => ({
              ...previous,
              [action.id]: [
                ...(previous[action.id] ?? []),
                { id, author: '自分', text },
              ],
            }));
          }}
          onClose={() => setAction(null)}
          restoreFocus={() =>
            actionButton.current?.focus({ preventScroll: true })
          }
        />
      )}
    </div>
  );
}
