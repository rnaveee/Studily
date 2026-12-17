package com.rnave.studily.feed;

import com.rnave.studily.config.NotFoundException;
import com.rnave.studily.feed.FeedDtos.FeedPostDto;
import com.rnave.studily.user.User;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.web.server.LocalServerPort;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.ZoneId;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class FeedShareIntegrationTest extends FeedIntegrationTest {

    @Autowired
    FeedShareService shares;

    @LocalServerPort
    int port;

    private final HttpClient client = HttpClient.newHttpClient();

    private int anonymousStatus(String path) throws Exception {
        HttpRequest request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + path)).build();
        return client.send(request, HttpResponse.BodyHandlers.discarding()).statusCode();
    }

    @Test
    void onlyTheAuthorCanShareOrTurnOffALink() {
        User author = newUser("author");
        User other = newUser("other");
        FeedPostDto post = postVideo(author);
        String token = shares.share(post.id()).token();

        as(other);

        assertThatThrownBy(() -> shares.share(post.id())).isInstanceOf(NotFoundException.class);
        assertThatThrownBy(() -> shares.unshare(post.id())).isInstanceOf(NotFoundException.class);
        assertThat(stored(post.id()).getShareToken()).isEqualTo(token);
    }

    @Test
    void sharingAgainKeepsTheSameLink() {
        User author = newUser("author");
        FeedPostDto post = postVideo(author);

        assertThat(shares.share(post.id()).token()).hasSize(43).isEqualTo(shares.share(post.id()).token());
    }

    @Test
    void aSharedPostOpensWithoutAnAccountUntilTheLinkIsTurnedOff() throws Exception {
        User author = newUser("author");
        FeedPostDto post = postVideo(author);
        String path = "/api/public/posts/" + shares.share(post.id()).token();

        assertThat(anonymousStatus(path)).isEqualTo(200);
        assertThat(anonymousStatus(path + "/video")).isEqualTo(200);
        assertThat(anonymousStatus(path + "/poster")).isEqualTo(200);
        assertThat(anonymousStatus(path + "/photo")).isEqualTo(404);
        assertThat(anonymousStatus("/api/feed/posts/" + post.id())).isEqualTo(401);

        as(author);
        shares.unshare(post.id());

        assertThat(anonymousStatus(path)).isEqualTo(404);
        assertThat(anonymousStatus(path + "/video")).isEqualTo(404);
        assertThat(shares.share(post.id()).token()).isNotEqualTo(path.substring(path.lastIndexOf('/') + 1));
    }

    @Test
    void deletingAPostKillsItsLink() {
        User author = newUser("author");
        FeedPostDto post = postPhoto(author);
        String token = shares.share(post.id()).token();

        feed.delete(post.id());

        assertThatThrownBy(() -> shares.shared(token)).isInstanceOf(NotFoundException.class);
        assertThatThrownBy(() -> shares.media(token, FeedMediaKind.PHOTO)).isInstanceOf(NotFoundException.class);
    }

    @Test
    void aSuspendedAuthorsLinkStopsWorking() {
        User author = newUser("author");
        FeedPostDto post = postPhoto(author);
        String token = shares.share(post.id()).token();

        author.setSuspendedUntil(T0.plusSeconds(86400));
        userRepository.save(author);

        assertThatThrownBy(() -> shares.shared(token)).isInstanceOf(NotFoundException.class);
        assertThatThrownBy(() -> shares.media(token, FeedMediaKind.PHOTO)).isInstanceOf(NotFoundException.class);
    }

    @Test
    void thePreviewUsesThePosterAndTheAuthorsTimeZoneUntilTheLinkStopsWorking() {
        User author = newUser("author");
        author.setTimezone("America/Vancouver");
        userRepository.save(author);
        FeedPostDto post = postVideo(author);
        String token = shares.share(post.id()).token();

        SharedPostPreview preview = shares.preview(token).orElseThrow();

        assertThat(preview.author()).isEqualTo(author.getName());
        assertThat(preview.image()).isEqualTo(FeedMediaKind.POSTER);
        assertThat(preview.hasVideo()).isTrue();
        assertThat(preview.startedAt().getZone()).isEqualTo(ZoneId.of("America/Vancouver"));
        assertThat(preview.startedAt().toInstant()).isEqualTo(T0.minusSeconds(7200));

        author.setSuspendedUntil(T0.plusSeconds(86400));
        userRepository.save(author);
        assertThat(shares.preview(token)).isEmpty();

        author.setSuspendedUntil(null);
        userRepository.save(author);
        shares.unshare(post.id());
        assertThat(shares.preview(token)).isEmpty();
        assertThat(shares.preview("nope")).isEmpty();
    }
}
