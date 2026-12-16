ALTER TABLE reports ADD COLUMN comment_id BIGINT REFERENCES feed_comments(id) ON DELETE SET NULL;
ALTER TABLE reports DROP CONSTRAINT reports_kind_check;
ALTER TABLE reports ADD CONSTRAINT reports_kind_check CHECK (kind IN ('USER', 'MESSAGE', 'POST', 'COMMENT'));
ALTER TABLE reports ADD CONSTRAINT reports_comment_shape CHECK (kind = 'COMMENT' OR comment_id IS NULL);
CREATE INDEX idx_reports_comment ON reports (comment_id) WHERE comment_id IS NOT NULL;
CREATE UNIQUE INDEX uq_reports_open_comment ON reports (reporter_id, comment_id)
    WHERE status = 'OPEN' AND kind = 'COMMENT';
