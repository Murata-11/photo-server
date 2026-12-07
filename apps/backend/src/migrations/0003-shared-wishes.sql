CREATE TABLE wishes (
 id uuid PRIMARY KEY,
 position bigint GENERATED ALWAYS AS IDENTITY UNIQUE,
 genre text NOT NULL CHECK (genre IN ('places', 'activities', 'food')),
 title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 120 AND btrim(title) <> ''),
 done boolean NOT NULL DEFAULT false
);
CREATE TABLE wish_memos (
 id uuid PRIMARY KEY,
 position bigint GENERATED ALWAYS AS IDENTITY,
 wish_id uuid NOT NULL REFERENCES wishes(id),
 author text NOT NULL CHECK (btrim(author) <> ''),
 text text NOT NULL CHECK (char_length(text) BETWEEN 1 AND 500 AND btrim(text) <> '')
);
CREATE INDEX wish_memos_order ON wish_memos(wish_id, position);
