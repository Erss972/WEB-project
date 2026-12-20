INSERT INTO translations (title, description, scope, cover_path, page_path, release_url)
VALUES
    ('Deltarune', 'Русский перевод всех диалогов, меню, предметов и системных сообщений в первых пяти главах.',
     'Главы 1–5', '/img/deltarune.jpg', '/deltarune.html',
     'https://gamejolt.com/games/deltarune-russifikator-dumpycats/1083434'),
    ('Lambdarune', 'Русский перевод глав 3 и 4 от DumpyCats, включая диалоги, интерфейс и игровые предметы.',
     'Главы 3–4', '/img/lambdarune.jpg', '/lambdarune.html', NULL),
    ('Deltatraveler', 'Русский перевод фанатской игры Deltatraveler. Переведены диалоги, меню и внутриигровые тексты.',
     'Полный перевод', '/img/deltatraveler.png', '/deltatraveler.html', NULL),
    ('OFF', 'Русский перевод RPG OFF от Mortis Ghost. Переведены диалоги, описания зон и интерфейс.',
     'Полный перевод', '/img/OFF.jpg', '/off.html', NULL)
ON CONFLICT (title) DO NOTHING;
