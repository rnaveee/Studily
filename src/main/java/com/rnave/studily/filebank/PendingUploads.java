package com.rnave.studily.filebank;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import java.util.List;

@Component
public class PendingUploads {

    private static final int HOLD_MINUTES = 60;

    private final JdbcTemplate jdbc;

    public PendingUploads(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public void reserve(List<String> keys) {
        for (String key : keys) {
            jdbc.update("INSERT INTO storage_trash (storage_key, delete_after) "
                    + "VALUES (?, now() + make_interval(mins => ?))", key, HOLD_MINUTES);
        }
    }

    public void claim(List<String> keys) {
        for (String key : keys) {
            if (jdbc.update("DELETE FROM storage_trash WHERE storage_key = ? AND delete_after > now()", key) != 1) {
                throw new IllegalStateException("Upload reservation expired for " + key);
            }
        }
    }

    public void discard(List<String> keys) {
        for (String key : keys) {
            jdbc.update("UPDATE storage_trash SET delete_after = now() WHERE storage_key = ?", key);
        }
    }
}
