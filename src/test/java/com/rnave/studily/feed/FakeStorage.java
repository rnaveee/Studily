package com.rnave.studily.feed;

import com.rnave.studily.filebank.FileStorage;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.Consumer;
import java.util.function.Predicate;

class FakeStorage implements FileStorage {

    private final Map<String, byte[]> files = new ConcurrentHashMap<>();
    private final Map<String, String> types = new ConcurrentHashMap<>();
    private volatile Predicate<String> failure = key -> false;
    private volatile boolean configured = true;
    private volatile Consumer<String> afterPut = key -> { };

    @Override
    public boolean configured() {
        return configured;
    }

    void configured(boolean value) {
        configured = value;
    }

    void failWhen(Predicate<String> predicate) {
        failure = predicate;
    }

    void afterPut(Consumer<String> hook) {
        afterPut = hook;
    }

    void reset() {
        afterPut = key -> { };
        files.clear();
        types.clear();
        failure = key -> false;
        configured = true;
    }

    @Override
    public void put(String key, byte[] data, String contentType) {
        if (failure.test(key)) {
            throw new IllegalStateException("storage down");
        }
        files.put(key, data.clone());
        types.put(key, contentType);
        afterPut.accept(key);
    }

    @Override
    public byte[] get(String key) {
        byte[] data = files.get(key);
        if (data == null) {
            throw new IllegalStateException("missing " + key);
        }
        return data;
    }

    @Override
    public InputStream open(String key) throws IOException {
        return new ByteArrayInputStream(get(key));
    }

    @Override
    public void delete(String key) {
        files.remove(key);
        types.remove(key);
    }

    boolean has(String key) {
        return files.containsKey(key);
    }

    String typeOf(String key) {
        return types.get(key);
    }

    int count() {
        return files.size();
    }

    java.util.Set<String> keys() {
        return Map.copyOf(files).keySet();
    }
}
