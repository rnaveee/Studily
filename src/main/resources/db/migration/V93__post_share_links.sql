ALTER TABLE feed_posts ADD COLUMN share_token VARCHAR(43);
CREATE UNIQUE INDEX uq_feed_posts_share_token ON feed_posts (share_token);
