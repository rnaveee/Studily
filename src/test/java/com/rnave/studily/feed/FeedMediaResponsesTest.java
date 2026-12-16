package com.rnave.studily.feed;

import com.rnave.studily.feed.FeedMediaKind.StoredMedia;
import org.junit.jupiter.api.Test;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;

import static org.assertj.core.api.Assertions.assertThat;

class FeedMediaResponsesTest {

    private final FakeStorage storage = new FakeStorage();
    private final FeedMediaResponses responses = new FeedMediaResponses(storage);

    @Test
    void of_isPrivateNoSniffInlineAndCarriesTheStoredType() throws Exception {
        byte[] data = new byte[300];
        storage.put("feed/7/abc", data, "video/mp4");

        ResponseEntity<Resource> response = responses.of(new StoredMedia("feed/7/abc", "video/mp4", 300));
        HttpHeaders headers = response.getHeaders();

        assertThat(response.getStatusCode().value()).isEqualTo(200);
        assertThat(headers.getContentType()).hasToString("video/mp4");
        assertThat(headers.getContentLength()).isEqualTo(300);
        assertThat(headers.getFirst("X-Content-Type-Options")).isEqualTo("nosniff");
        assertThat(headers.getFirst(HttpHeaders.CONTENT_DISPOSITION)).isEqualTo("inline");
        assertThat(headers.getCacheControl()).contains("private").doesNotContain("public");
        assertThat(headers.getCacheControl()).contains("no-cache");
        assertThat(response.getBody().getInputStream().readAllBytes()).hasSize(300);
    }

    @Test
    void of_etagIsOnlyTheRandomFileNameNotTheStorageKey() {
        ResponseEntity<Resource> response = responses.of(new StoredMedia("feed/7/abc-123", "image/jpeg", 10));

        assertThat(response.getHeaders().getETag()).isEqualTo("\"abc-123\"");
    }

    @Test
    void of_usesTheStoredTypeForImagesToo() {
        ResponseEntity<Resource> response = responses.of(new StoredMedia("feed/7/p", "image/png", 10));

        assertThat(response.getHeaders().getContentType()).hasToString("image/png");
    }
}
