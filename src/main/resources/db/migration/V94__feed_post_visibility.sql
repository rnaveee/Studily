ALTER TABLE feed_posts ADD COLUMN visibility VARCHAR(16) NOT NULL DEFAULT 'FRIENDS';

ALTER TABLE feed_posts ADD CONSTRAINT feed_posts_visibility_check
    CHECK (visibility IN ('FRIENDS', 'PUBLIC'));

CREATE INDEX idx_feed_posts_public ON feed_posts (id DESC)
    WHERE visibility = 'PUBLIC' AND deleted_at IS NULL;
