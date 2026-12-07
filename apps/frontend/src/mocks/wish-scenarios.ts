import { HttpResponse, type HttpResponseResolver } from 'msw';
import type { components } from '../lib/api.generated';

type Wish = components['schemas']['Wish'];
type Memo = components['schemas']['WishMemo'];
const genres = ['places', 'activities', 'food'] as const;
const idFormat =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
let items: Wish[] = [];
const memoByItem = new Map<string, Memo[]>();

export function resetWishes() {
  items = [];
  memoByItem.clear();
}

function error(status: 400 | 404, message: string) {
  return HttpResponse.json(
    { code: `HTTP_${status}`, message, requestId: crypto.randomUUID() },
    { status },
  );
}

async function bodyFor(request: Request) {
  const data: unknown = await request.json().catch(() => null);
  return data && typeof data === 'object' && !Array.isArray(data)
    ? (data as Record<string, unknown>)
    : {};
}

function clean(value: unknown, limit: number) {
  if (typeof value !== 'string') return undefined;
  const text = value.trim();
  return text && Array.from(text).length <= limit && !text.includes('\0')
    ? text
    : undefined;
}

export const listWishes: HttpResponseResolver = () => HttpResponse.json(items);

export const createWish: HttpResponseResolver = async ({ request }) => {
  const input = await bodyFor(request);
  const genre = genres.find((value) => value === input.genre);
  const title = clean(input.title, 120);
  if (!genre || !title || Object.keys(input).length !== 2)
    return error(400, 'ジャンルまたは項目名が不正です。');

  const item = { id: crypto.randomUUID(), genre, title, done: false };
  items.push(item);
  return HttpResponse.json(item);
};

export const updateWish: HttpResponseResolver = async ({ request, params }) => {
  const input = await bodyFor(request);
  const keys = Object.keys(input);
  const title = clean(input.title, 120);
  const memo = clean(input.memo, 500);
  if (
    typeof params.id !== 'string' ||
    !idFormat.test(params.id) ||
    keys.length === 0 ||
    keys.some((key) => !['title', 'done', 'memo'].includes(key)) ||
    ('title' in input && !title) ||
    ('done' in input && typeof input.done !== 'boolean') ||
    ('memo' in input && !memo)
  )
    return error(400, '更新内容が不正です。');

  const item = items.find((entry) => entry.id === params.id);
  if (!item) return error(404, '項目が見つかりません。');

  if (title) item.title = title;
  if (typeof input.done === 'boolean') item.done = input.done;
  if (memo)
    memoByItem.set(item.id, [
      ...(memoByItem.get(item.id) ?? []),
      { id: crypto.randomUUID(), text: memo, mine: true },
    ]);
  return HttpResponse.json(item);
};

export const listWishMemos: HttpResponseResolver = ({ params }) => {
  if (typeof params.id !== 'string' || !idFormat.test(params.id))
    return error(400, '項目IDが不正です。');
  if (!items.some((item) => item.id === params.id))
    return error(404, '項目が見つかりません。');
  return HttpResponse.json(memoByItem.get(params.id) ?? []);
};
