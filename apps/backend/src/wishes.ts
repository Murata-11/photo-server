import { randomUUID } from 'node:crypto';
import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import type { Pool } from 'pg';

const genres = ['places', 'activities', 'food'] as const;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type Wish = {
  id: string;
  genre: (typeof genres)[number];
  title: string;
  done: boolean;
};
type Memo = { id: string; text: string; mine: boolean };

function bad(message: string): never {
  throw new HTTPException(400, { message });
}

function missing(): never {
  throw new HTTPException(404, { message: '項目が見つかりません。' });
}

function readId(id: string) {
  if (!uuid.test(id)) bad('項目IDが不正です。');
  return id;
}

function textValue(value: unknown, limit: number) {
  if (typeof value !== 'string') return undefined;
  const text = value.trim();
  return text && Array.from(text).length <= limit && !text.includes('\0')
    ? text
    : undefined;
}

async function objectBody(request: Request) {
  const value: unknown = await request.json().catch(() => null);
  if (!value || typeof value !== 'object' || Array.isArray(value))
    bad('JSONが不正です。');
  return value as Record<string, unknown>;
}

export function wishRoutes(pool: Pool) {
  const app = new Hono<{ Variables: { user: string } }>();
  app.get('/', async (c) => {
    const { rows } = await pool.query<Wish>(
      'SELECT id, genre, title, done FROM wishes ORDER BY position',
    );
    return c.json(rows);
  });

  app.post('/', async (c) => {
    const input = await objectBody(c.req.raw);
    const genre = genres.find((value) => value === input.genre);
    const title = textValue(input.title, 120);
    if (!genre || !title || Object.keys(input).length !== 2)
      bad('ジャンルまたは項目名が不正です。');
    const { rows } = await pool.query<Wish>(
      'INSERT INTO wishes(id, genre, title) VALUES($1, $2, $3) RETURNING id, genre, title, done',
      [randomUUID(), genre, title],
    );
    return c.json(rows[0]);
  });

  app.patch('/:id', async (c) => {
    const id = readId(c.req.param('id'));
    const input = await objectBody(c.req.raw);
    const keys = Object.keys(input);
    const title = textValue(input.title, 120);
    const memo = textValue(input.memo, 500);
    const done = typeof input.done === 'boolean' ? input.done : undefined;
    if (
      !keys.length ||
      keys.some((key) => !['title', 'done', 'memo'].includes(key)) ||
      ('title' in input && !title) ||
      ('done' in input && done === undefined) ||
      ('memo' in input && !memo)
    )
      bad('更新内容が不正です。');

    const db = await pool.connect();
    try {
      await db.query('BEGIN');
      // The row lock serializes simultaneous writes to the same item.
      const { rows } = await db.query<Wish>(
        'UPDATE wishes SET title = COALESCE($2, title), done = COALESCE($3, done) WHERE id=$1 RETURNING id, genre, title, done',
        [id, title ?? null, done ?? null],
      );
      const item = rows[0];
      if (!item) missing();
      if (memo)
        await db.query(
          'INSERT INTO wish_memos(id, wish_id, author, text) VALUES($1,$2,$3,$4)',
          [randomUUID(), id, c.get('user'), memo],
        );
      await db.query('COMMIT');
      return c.json(item);
    } catch (error) {
      await db.query('ROLLBACK');
      throw error;
    } finally {
      db.release();
    }
  });

  app.get('/:id/memos', async (c) => {
    const id = readId(c.req.param('id'));
    const { rows } = await pool.query<Memo | { id: null }>(
      'SELECT m.id, m.text, m.author = $2 AS mine FROM wishes w LEFT JOIN wish_memos m ON m.wish_id=w.id WHERE w.id=$1 ORDER BY m.position',
      [id, c.get('user')],
    );
    if (!rows.length) missing();
    return c.json(rows.filter((row): row is Memo => row.id !== null));
  });
  return app;
}
