CREATE TABLE feed_posts (
    id              BIGSERIAL PRIMARY KEY,
    user_id         BIGINT REFERENCES users(id) ON DELETE SET NULL,
    session_id      BIGINT UNIQUE REFERENCES study_sessions(id) ON DELETE SET NULL,
    started_at      TIMESTAMPTZ NOT NULL,
    studied_minutes INT NOT NULL CHECK (studied_minutes > 0),
    video_key       VARCHAR(255),
    video_type      VARCHAR(16) CHECK (video_type IN ('video/mp4', 'video/webm')),
    video_bytes     BIGINT,
    poster_key      VARCHAR(255),
    poster_type     VARCHAR(16) CHECK (poster_type IN ('image/jpeg', 'image/png')),
    poster_bytes    BIGINT,
    photo_key       VARCHAR(255),
    photo_type      VARCHAR(16) CHECK (photo_type IN ('image/jpeg', 'image/png')),
    photo_bytes     BIGINT,
    width           INT,
    height          INT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at      TIMESTAMPTZ,
    CONSTRAINT feed_posts_has_media CHECK (video_key IS NOT NULL OR photo_key IS NOT NULL),
    CONSTRAINT feed_posts_video_shape CHECK (num_nulls(video_key, video_type, video_bytes) IN (0, 3)),
    CONSTRAINT feed_posts_poster_shape CHECK (num_nulls(poster_key, poster_type, poster_bytes) IN (0, 3)),
    CONSTRAINT feed_posts_photo_shape CHECK (num_nulls(photo_key, photo_type, photo_bytes) IN (0, 3)),
    CONSTRAINT feed_posts_size_shape CHECK (num_nulls(width, height) IN (0, 2))
);
CREATE INDEX idx_feed_posts_user ON feed_posts (user_id, id DESC);
CREATE INDEX idx_feed_posts_hidden ON feed_posts (id) WHERE deleted_at IS NOT NULL OR user_id IS NULL;

ALTER TABLE storage_trash ADD COLUMN delete_after TIMESTAMPTZ NOT NULL DEFAULT now();
CREATE INDEX idx_storage_trash_delete_after ON storage_trash (delete_after);

CREATE FUNCTION queue_feed_post_storage_delete() RETURNS trigger AS $$
BEGIN
    INSERT INTO storage_trash (storage_key)
    SELECT k FROM unnest(ARRAY[OLD.video_key, OLD.poster_key, OLD.photo_key]) AS k WHERE k IS NOT NULL
    ON CONFLICT (storage_key) DO UPDATE SET delete_after = now();
    RETURN OLD;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_feed_posts_storage_trash
    AFTER DELETE ON feed_posts
    FOR EACH ROW EXECUTE FUNCTION queue_feed_post_storage_delete();

ALTER TABLE reports ADD COLUMN post_id BIGINT REFERENCES feed_posts(id) ON DELETE SET NULL;
ALTER TABLE reports DROP CONSTRAINT reports_kind_check;
ALTER TABLE reports ADD CONSTRAINT reports_kind_check CHECK (kind IN ('USER', 'MESSAGE', 'POST'));
ALTER TABLE reports ADD CONSTRAINT reports_post_shape CHECK (kind = 'POST' OR post_id IS NULL);
CREATE INDEX idx_reports_post ON reports (post_id) WHERE post_id IS NOT NULL;
CREATE UNIQUE INDEX uq_reports_open_post ON reports (reporter_id, post_id)
    WHERE status = 'OPEN' AND kind = 'POST';

CREATE TABLE feed_likes (
    id         BIGSERIAL PRIMARY KEY,
    post_id    BIGINT NOT NULL REFERENCES feed_posts(id) ON DELETE CASCADE,
    user_id    BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (post_id, user_id)
);
CREATE INDEX idx_feed_likes_user ON feed_likes (user_id);

CREATE TABLE feed_comments (
    id         BIGSERIAL PRIMARY KEY,
    post_id    BIGINT NOT NULL REFERENCES feed_posts(id) ON DELETE CASCADE,
    user_id    BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    content    VARCHAR(500) NOT NULL CHECK (content <> ''),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_feed_comments_post ON feed_comments (post_id, id DESC);
CREATE INDEX idx_feed_comments_user ON feed_comments (user_id);

ALTER TABLE notification_prefs ADD COLUMN social_feed BOOLEAN NOT NULL DEFAULT TRUE;

ALTER TABLE notifications DROP CONSTRAINT IF EXISTS notifications_type_check;
ALTER TABLE notifications ADD CONSTRAINT notifications_type_check
    CHECK (type IN (
        'DEADLINE_REMINDER',
        'CLASS_REMINDER',
        'EVENT_TODAY',
        'ITEM_WEEK_AHEAD',
        'EXAM_TODAY',
        'EXAM_COUNTDOWN',
        'ANNOUNCEMENT',
        'FRIEND_REQUEST',
        'FEED_REVIEW',
        'FEED_UPDATE',
        'REFERRAL_REWARD',
        'DONATION_THANKS',
        'POST_LIKE',
        'POST_COMMENT'));
