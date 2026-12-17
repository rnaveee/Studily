CREATE TABLE post_days (
    id         BIGSERIAL PRIMARY KEY,
    user_id    BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    local_date DATE NOT NULL,
    day_number INT NOT NULL CHECK (day_number > 0),
    session_id BIGINT UNIQUE REFERENCES study_sessions(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (user_id, local_date),
    UNIQUE (user_id, day_number)
);

INSERT INTO flairs (code, title, description, rarity, unlock, price_coins, streak_days, sort_order) VALUES
    ('ring_flash', 'On Air', 'A camera lens ring with flashes going off around it.', 'LEGENDARY', 'POST', NULL, NULL, 310);

INSERT INTO badges (code, category, title, description, image_key, price_coins, sort_order) VALUES
    ('posts_0', 'RECORDING', 'Camera Ready', 'Ready to post your first study session.', 'posts_0.webp', NULL, 10),
    ('posts_5', 'RECORDING', 'First Reel', 'Post on 5 different days.', 'posts_5.webp', NULL, 20),
    ('posts_10', 'RECORDING', 'Regular Feature', 'Post on 10 different days.', 'posts_10.webp', NULL, 30),
    ('posts_15', 'RECORDING', 'Showtime', 'Post on 15 different days.', 'posts_15.webp', NULL, 40),
    ('posts_20', 'RECORDING', 'Director', 'Post on 20 different days.', 'posts_20.webp', NULL, 50),
    ('posts_25', 'RECORDING', 'Blockbuster', 'Post on 25 different days.', 'posts_25.webp', NULL, 60),
    ('posts_30', 'RECORDING', 'Box Office Legend', 'Post on 30 different days.', 'posts_30.webp', NULL, 70);
