CREATE TABLE users (
  id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, name TEXT NOT NULL,
  password TEXT NOT NULL, verified INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL
);
CREATE TABLE sessions (
  hash TEXT PRIMARY KEY, user TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires INTEGER NOT NULL
);
CREATE INDEX sessions_time ON sessions(expires);
CREATE TABLE proofs (
  hash TEXT PRIMARY KEY, user TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL, expires INTEGER NOT NULL
);
CREATE INDEX proofs_time ON proofs(expires);
CREATE TABLE limits (key TEXT PRIMARY KEY, count INTEGER NOT NULL, expires INTEGER NOT NULL);
CREATE INDEX limits_time ON limits(expires);

CREATE TABLE rooms (
  code TEXT PRIMARY KEY, state TEXT NOT NULL CHECK (json_valid(state)),
  version INTEGER NOT NULL DEFAULT 1, updated INTEGER NOT NULL,
  deadline INTEGER GENERATED ALWAYS AS (json_extract(state,'$.deadline')) STORED
);
CREATE INDEX turns ON rooms(deadline) WHERE deadline IS NOT NULL;
CREATE TABLE members (
  user TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  code TEXT NOT NULL REFERENCES rooms(code) ON DELETE CASCADE,
  PRIMARY KEY (user,code)
);
CREATE INDEX occupants ON members(code);
CREATE TABLE invitations (
  user TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  code TEXT NOT NULL REFERENCES rooms(code) ON DELETE CASCADE,
  sender TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created INTEGER NOT NULL, PRIMARY KEY(user,code)
);
CREATE INDEX invited_room ON invitations(code);
CREATE TABLE friends (
  user TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  other TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY(user,other)
);
-- O índice privado de salas muda na mesma transação que o tabuleiro.
CREATE TRIGGER first_member AFTER INSERT ON rooms BEGIN
  INSERT INTO members(user,code) VALUES(json_extract(NEW.state,'$.admin'),NEW.code);
END;
CREATE TRIGGER sync_members AFTER UPDATE OF state ON rooms BEGIN
  DELETE FROM members WHERE code=NEW.code AND user NOT IN
    (SELECT json_extract(value,'$.id') FROM json_each(NEW.state,'$.players'));
  INSERT OR IGNORE INTO members(user,code)
    SELECT json_extract(value,'$.id'),NEW.code FROM json_each(NEW.state,'$.players');
  DELETE FROM invitations WHERE code=NEW.code AND
    (json_extract(NEW.state,'$.status') <> 'lobby' OR user IN (SELECT user FROM members WHERE code=NEW.code));
END;
