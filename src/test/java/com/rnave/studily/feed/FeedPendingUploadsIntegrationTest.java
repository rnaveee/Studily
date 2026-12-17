package com.rnave.studily.feed;

import com.rnave.studily.feed.FeedDtos.FeedPostDto;
import com.rnave.studily.filebank.PendingUploads;
import com.rnave.studily.user.User;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.mock.web.MockMultipartFile;

import java.nio.charset.StandardCharsets;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class FeedPendingUploadsIntegrationTest extends FeedIntegrationTest {

    @Autowired
    PendingUploads pending;

    private boolean dueNow(String key) {
        return jdbc.queryForObject("SELECT delete_after <= now() FROM storage_trash WHERE storage_key = ?",
                Boolean.class, key);
    }

    @Test
    void reservedKeysAreHeldForAnHourSoTheJanitorLeavesAnInFlightUploadAlone() {
        storage.put("feed/1/held", new byte[]{1}, "image/jpeg");

        pending.reserve(List.of("feed/1/held"));

        assertThat(trashed("feed/1/held")).isTrue();
        assertThat(dueNow("feed/1/held")).isFalse();
        Long minutes = jdbc.queryForObject(
                "SELECT (extract(epoch FROM delete_after - now()) / 60)::bigint FROM storage_trash WHERE storage_key = 'feed/1/held'",
                Long.class);
        assertThat(minutes).isBetween(58L, 60L);
        sweepStorage();
        assertThat(storage.has("feed/1/held")).isTrue();
    }

    @Test
    void claimingAReservationTakesItOffTheTrashList() {
        storage.put("feed/1/mine", new byte[]{1}, "image/jpeg");
        pending.reserve(List.of("feed/1/mine"));

        pending.claim(List.of("feed/1/mine"));

        assertThat(trashed("feed/1/mine")).isFalse();
        sweepStorage();
        assertThat(storage.has("feed/1/mine")).isTrue();
    }

    @Test
    void claimingSomethingNeverReservedOrAlreadyClaimedFails() {
        pending.reserve(List.of("feed/1/once"));
        pending.claim(List.of("feed/1/once"));

        assertThatThrownBy(() -> pending.claim(List.of("feed/1/once"))).isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(() -> pending.claim(List.of("feed/1/never"))).isInstanceOf(IllegalStateException.class);
    }

    @Test
    void anExpiredReservationCannotBeClaimedAndItsFileIsCollected() {
        storage.put("feed/1/late", new byte[]{1}, "image/jpeg");
        pending.reserve(List.of("feed/1/late"));
        jdbc.update("UPDATE storage_trash SET delete_after = now() - interval '1 second' WHERE storage_key = 'feed/1/late'");

        assertThatThrownBy(() -> pending.claim(List.of("feed/1/late"))).isInstanceOf(IllegalStateException.class);

        sweepStorage();
        assertThat(storage.has("feed/1/late")).isFalse();
        assertThat(trashed("feed/1/late")).isFalse();
    }

    @Test
    void discardingMakesTheFilesDueAtOnceAndTheJanitorRemovesThem() {
        storage.put("feed/1/a", new byte[]{1}, "image/jpeg");
        storage.put("feed/1/b", new byte[]{1}, "image/jpeg");
        pending.reserve(List.of("feed/1/a", "feed/1/b"));

        pending.discard(List.of("feed/1/a", "feed/1/b"));

        assertThat(dueNow("feed/1/a")).isTrue();
        assertThat(dueNow("feed/1/b")).isTrue();
        sweepStorage();
        assertThat(storage.count()).isZero();
        assertThat(trashCount()).isZero();
    }

    @Test
    void discardingKeysThatWereNeverReservedOrAlreadyClaimedIsHarmless() {
        pending.reserve(List.of("feed/1/claimed"));
        pending.claim(List.of("feed/1/claimed"));

        pending.discard(List.of("feed/1/claimed", "feed/1/unknown"));

        assertThat(trashCount()).isZero();
    }

    @Test
    void reservingTheSameKeyTwiceIsRefused() {
        pending.reserve(List.of("feed/1/dup"));

        assertThatThrownBy(() -> pending.reserve(List.of("feed/1/dup"))).isInstanceOf(DuplicateKeyException.class);
    }

    @Test
    void aBadPhotoDoesNotHoldTheImageSlotSoTheNextPostIsNotBlocked() {
        User author = newUser("author");
        as(author);
        for (int i = 0; i < 4; i++) {
            MockMultipartFile bad = new MockMultipartFile("photo", "x.jpg", "image/jpeg",
                    "<html></html>".getBytes(StandardCharsets.UTF_8));
            Long session = endedSession(author, 10).getId();
            assertThatThrownBy(() -> feed.create(session, FeedPostVisibility.FRIENDS, null, null, bad))
                    .isInstanceOf(com.rnave.studily.config.BadRequestException.class);
        }
        long started = System.nanoTime();

        FeedPostDto post = feed.create(endedSession(author, 10).getId(), FeedPostVisibility.FRIENDS, null, null, photo()).post();

        assertThat(post.hasPhoto()).isTrue();
        assertThat((System.nanoTime() - started) / 1_000_000_000L).isLessThan(10);
    }

    @Test
    void aStorageFailureDoesNotHoldTheImageSlotEither() {
        User author = newUser("author");
        as(author);
        storage.failWhen(key -> true);
        for (int i = 0; i < 3; i++) {
            Long session = endedSession(author, 10).getId();
            assertThatThrownBy(() -> feed.create(session, FeedPostVisibility.FRIENDS, video(), poster(), null)).isInstanceOf(RuntimeException.class);
        }
        storage.failWhen(key -> false);
        long started = System.nanoTime();

        FeedPostDto post = feed.create(endedSession(author, 10).getId(), FeedPostVisibility.FRIENDS, video(), poster(), photo()).post();

        assertThat(post.hasPoster()).isTrue();
        assertThat((System.nanoTime() - started) / 1_000_000_000L).isLessThan(10);
    }
}
