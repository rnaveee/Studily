package com.rnave.studily.filebank;

import org.springframework.core.io.InputStreamSource;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;

public interface FileStorage {

    boolean configured();

    void put(String key, byte[] data, String contentType);

    default void put(String key, InputStreamSource source, long size, String contentType) throws IOException {
        try (InputStream in = source.getInputStream()) {
            put(key, in.readAllBytes(), contentType);
        }
    }

    byte[] get(String key);

    default InputStream open(String key) throws IOException {
        return new ByteArrayInputStream(get(key));
    }

    void delete(String key);
}
