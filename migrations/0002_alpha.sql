-- A primeira troca remove também as salas sem identificação de versão.
DELETE FROM rooms;

CREATE TABLE alpha (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  build TEXT NOT NULL UNIQUE
);
INSERT INTO alpha VALUES (1, 'local');

-- A chave impede que uma requisição anterior à troca recrie uma partida antiga.
ALTER TABLE rooms ADD COLUMN build TEXT NOT NULL REFERENCES alpha(build);

-- Troca atômica. Participações e convites saem por ON DELETE CASCADE.
CREATE TRIGGER reset_alpha AFTER UPDATE OF build ON alpha WHEN OLD.build <> NEW.build BEGIN
  DELETE FROM rooms WHERE build = OLD.build;
END;
