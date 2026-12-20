CREATE TABLE IF NOT EXISTS translations (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    title VARCHAR(100) NOT NULL UNIQUE CHECK (btrim(title) <> ''),
    description TEXT NOT NULL CHECK (char_length(btrim(description)) BETWEEN 1 AND 1000),
    scope VARCHAR(100),
    cover_path VARCHAR(255),
    page_path VARCHAR(255),
    release_url VARCHAR(500),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS messages (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    email VARCHAR(254) NOT NULL CHECK (btrim(email) <> ''),
    subject VARCHAR(150) NOT NULL CHECK (btrim(subject) <> ''),
    message TEXT NOT NULL CHECK (char_length(btrim(message)) BETWEEN 1 AND 5000),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
