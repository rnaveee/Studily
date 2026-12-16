CREATE TABLE study_rooms (
    id BIGSERIAL PRIMARY KEY,
    code VARCHAR(8) NOT NULL UNIQUE,
    host_user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
    mode VARCHAR(16) NOT NULL,
    planned_blocks INT NOT NULL CHECK (planned_blocks >= 1),
    created_at TIMESTAMPTZ NOT NULL,
    last_active_at TIMESTAMPTZ NOT NULL,
    closed_at TIMESTAMPTZ
);
CREATE INDEX idx_study_rooms_host ON study_rooms(host_user_id);
CREATE INDEX idx_study_rooms_open ON study_rooms(last_active_at) WHERE closed_at IS NULL;

CREATE TABLE study_room_members (
    room_id BIGINT NOT NULL REFERENCES study_rooms(id) ON DELETE CASCADE,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    joined_at TIMESTAMPTZ NOT NULL,
    left_at TIMESTAMPTZ,
    PRIMARY KEY (room_id, user_id)
);
CREATE INDEX idx_study_room_members_user ON study_room_members(user_id);

ALTER TABLE study_sessions ADD COLUMN room_id BIGINT REFERENCES study_rooms(id) ON DELETE SET NULL;
CREATE INDEX idx_study_sessions_room ON study_sessions(room_id) WHERE room_id IS NOT NULL;

ALTER TABLE study_session_blocks ADD COLUMN group_bonus NUMERIC(3,2) NOT NULL DEFAULT 0;
