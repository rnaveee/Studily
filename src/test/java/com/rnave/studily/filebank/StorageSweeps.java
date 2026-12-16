package com.rnave.studily.filebank;

import org.springframework.jdbc.core.JdbcTemplate;

public final class StorageSweeps {

    private StorageSweeps() {
    }

    public static void run(JdbcTemplate jdbc, FileStorage storage) {
        new StorageJanitor(jdbc, storage).sweep();
    }
}
