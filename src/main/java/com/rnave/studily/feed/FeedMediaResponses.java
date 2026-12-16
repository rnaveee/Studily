package com.rnave.studily.feed;

import com.rnave.studily.feed.FeedMediaKind.StoredMedia;
import com.rnave.studily.filebank.FileStorage;
import org.springframework.core.io.InputStreamResource;
import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Component;

@Component
public class FeedMediaResponses {

    private final FileStorage storage;

    public FeedMediaResponses(FileStorage storage) {
        this.storage = storage;
    }

    public ResponseEntity<Resource> of(StoredMedia media) {
        String name = media.key().substring(media.key().lastIndexOf('/') + 1);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(media.contentType()))
                .contentLength(media.bytes())
                .cacheControl(CacheControl.noCache().cachePrivate())
                .eTag("\"" + name + "\"")
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline")
                .header("X-Content-Type-Options", "nosniff")
                .body(new InputStreamResource(() -> storage.open(media.key())));
    }
}
