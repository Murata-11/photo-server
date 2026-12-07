CREATE TABLE IF NOT EXISTS albums (
 name text PRIMARY KEY CHECK (length(name) BETWEEN 1 AND 100)
);
CREATE TABLE IF NOT EXISTS photos (
 id uuid PRIMARY KEY,
 filename text NOT NULL,
 media_type text NOT NULL,
 size_bytes bigint NOT NULL CHECK (size_bytes > 0),
 sha256 char(64) NOT NULL,
 uploaded_by text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 favorite boolean NOT NULL DEFAULT false,
 deleted boolean NOT NULL DEFAULT false,
 metadata jsonb NOT NULL
);
CREATE INDEX IF NOT EXISTS photos_order ON photos(created_at DESC, id DESC);
CREATE TABLE IF NOT EXISTS photo_albums (
 photo_id uuid NOT NULL REFERENCES photos(id),
 album_name text NOT NULL REFERENCES albums(name),
 PRIMARY KEY (photo_id, album_name)
);
CREATE INDEX IF NOT EXISTS photo_albums_album ON photo_albums(album_name, photo_id);
CREATE TABLE IF NOT EXISTS schema_migrations (
 version integer PRIMARY KEY,
 checksum text NOT NULL,
 applied_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS wishes (
 id uuid PRIMARY KEY,
 position bigint GENERATED ALWAYS AS IDENTITY UNIQUE,
 genre text NOT NULL CHECK (genre IN ('places', 'activities', 'food')),
 title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 120 AND btrim(title) <> ''),
 done boolean NOT NULL DEFAULT false
);
CREATE TABLE IF NOT EXISTS wish_memos (
 id uuid PRIMARY KEY,
 position bigint GENERATED ALWAYS AS IDENTITY,
 wish_id uuid NOT NULL REFERENCES wishes(id),
 author text NOT NULL CHECK (btrim(author) <> ''),
 text text NOT NULL CHECK (char_length(text) BETWEEN 1 AND 500 AND btrim(text) <> '')
);
CREATE INDEX IF NOT EXISTS wish_memos_order ON wish_memos(wish_id, position);
