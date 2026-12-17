package com.rnave.studily.feed;

import com.rnave.studily.config.BadRequestException;
import com.rnave.studily.config.ConflictException;
import com.rnave.studily.config.NotFoundException;
import com.rnave.studily.config.ServiceUnavailableException;
import com.rnave.studily.config.TooManyRequestsException;
import com.rnave.studily.feed.FeedDtos.FeedPostDto;
import com.rnave.studily.studysession.StudySession;
import com.rnave.studily.studysession.StudySessionStatus;
import com.rnave.studily.user.User;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.web.multipart.MultipartFile;

import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.zip.CRC32;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class FeedPostingIntegrationTest extends FeedIntegrationTest {

    private FeedPostDto create(User user, StudySession session, MultipartFile video, MultipartFile poster,
                               MultipartFile photo) {
        as(user);
        return feed.create(session.getId(), FeedPostVisibility.FRIENDS, video, poster, photo).post();
    }

    private static MultipartFile file(String name, String type, byte[] bytes) {
        return new MockMultipartFile(name, name + ".bin", type, bytes);
    }

    @Test
    void aVideoWithAPosterIsStoredUnderTheAuthorsOwnPrefixWithTheSessionsTimeAndLength() {
        User author = newUser("author");
        StudySession session = endedSession(author, 42);

        FeedPostDto post = create(author, session, video(), poster(), null);

        assertThat(post.hasVideo()).isTrue();
        assertThat(post.hasPoster()).isTrue();
        assertThat(post.hasPhoto()).isFalse();
        assertThat(post.mine()).isTrue();
        assertThat(post.studiedMinutes()).isEqualTo(42);
        assertThat(post.startedAt()).isEqualTo(session.getStartedAt());
        assertThat(post.createdAt()).isEqualTo(T0);
        assertThat(post.width()).isEqualTo(64);
        assertThat(post.height()).isEqualTo(48);
        FeedPost row = stored(post.id());
        assertThat(row.getSessionId()).isEqualTo(session.getId());
        assertThat(row.getVideoType()).isEqualTo("video/mp4");
        assertThat(row.getVideoBytes()).isEqualTo(mp4().length);
        for (String key : List.of(row.getVideoKey(), row.getPosterKey())) {
            assertThat(key).matches("feed/" + author.getId() + "/[0-9a-f-]{36}");
            assertThat(storage.has(key)).isTrue();
        }
        assertThat(storage.typeOf(row.getVideoKey())).isEqualTo("video/mp4");
        assertThat(storage.typeOf(row.getPosterKey())).isEqualTo("image/jpeg");
        assertThat(trashCount()).isZero();
    }

    @Test
    void aPhotoAloneIsEnoughAndAVideoAloneIsEnough() {
        User author = newUser("author");

        FeedPostDto photo = create(author, endedSession(author, 20), null, null, photo());
        FeedPostDto clip = create(author, endedSession(author, 20), video(), null, null);

        assertThat(photo.hasPhoto()).isTrue();
        assertThat(photo.hasVideo()).isFalse();
        assertThat(photo.width()).isEqualTo(64);
        assertThat(clip.hasVideo()).isTrue();
        assertThat(clip.hasPoster()).isFalse();
        assertThat(clip.width()).isNull();
    }

    @Test
    void aWebmClipIsStoredAsWebm() {
        User author = newUser("author");

        FeedPostDto post = create(author, endedSession(author, 20),
                file("video", "video/mp4", webm()), null, null);

        assertThat(stored(post.id()).getVideoType()).isEqualTo("video/webm");
    }

    @Test
    void theStoredTypeComesFromTheBytesNotFromWhatTheClientClaims() {
        User author = newUser("author");

        FeedPostDto post = create(author, endedSession(author, 20),
                file("video", "video/webm", mp4()), null, file("photo", "image/png", jpeg(10, 10)));

        FeedPost row = stored(post.id());
        assertThat(row.getVideoType()).isEqualTo("video/mp4");
        assertThat(row.getPhotoType()).isEqualTo("image/jpeg");
    }

    @Test
    void aPhotoWithTransparencyStaysAPng() {
        User author = newUser("author");

        FeedPostDto post = create(author, endedSession(author, 20), null, null,
                file("photo", "image/png", png(20, 20)));

        assertThat(stored(post.id()).getPhotoType()).isEqualTo("image/png");
    }

    @Test
    void largeImagesAreShrunkToTheFeedSize() {
        User author = newUser("author");

        FeedPostDto post = create(author, endedSession(author, 20), null, null,
                file("photo", "image/jpeg", jpeg(3200, 1600)));

        assertThat(post.width()).isEqualTo(1600);
        assertThat(post.height()).isEqualTo(800);
    }

    @Test
    void aPostWithNothingToShowIsRefused() {
        User author = newUser("author");
        StudySession session = endedSession(author, 20);

        assertThatThrownBy(() -> create(author, session, null, null, null)).isInstanceOf(BadRequestException.class);
        assertThatThrownBy(() -> create(author, session, file("video", "video/mp4", new byte[0]), null,
                file("photo", "image/jpeg", new byte[0]))).isInstanceOf(BadRequestException.class);
        assertThatThrownBy(() -> create(author, session, null, poster(), null)).isInstanceOf(BadRequestException.class);
        assertThat(posts.count()).isZero();
        assertThat(storage.count()).isZero();
        assertThat(trashCount()).isZero();
    }

    @Test
    void aPosterWithoutAVideoIsNotStored() {
        User author = newUser("author");

        FeedPostDto post = create(author, endedSession(author, 20), null, poster(), photo());

        assertThat(post.hasPoster()).isFalse();
        assertThat(storage.count()).isEqualTo(1);
    }

    @Test
    void anotherPersonsSessionIsNotFoundEvenForAFriend() {
        User owner = newUser("owner");
        User friend = friendOf(owner);
        StudySession session = endedSession(owner, 30);

        assertThatThrownBy(() -> create(friend, session, null, null, photo())).isInstanceOf(NotFoundException.class);
        assertThat(posts.count()).isZero();
        assertThat(storage.count()).isZero();
    }

    @Test
    void aMissingSessionIsNotFound() {
        User author = newUser("author");
        as(author);

        assertThatThrownBy(() -> feed.create(Long.MAX_VALUE, FeedPostVisibility.FRIENDS, null, null, photo())).isInstanceOf(NotFoundException.class);
    }

    @Test
    void onlyFinishedSessionsCanBePosted() {
        User author = newUser("author");
        for (StudySessionStatus status : List.of(StudySessionStatus.ACTIVE, StudySessionStatus.PAUSED)) {
            User runner = newUser("runner");
            StudySession running = session(runner, status, 30, null);
            assertThatThrownBy(() -> create(runner, running, null, null, photo()))
                    .isInstanceOf(BadRequestException.class).hasMessageContaining("Finish");
        }
        for (StudySessionStatus status : List.of(StudySessionStatus.ENDED, StudySessionStatus.COMPLETED,
                StudySessionStatus.EXPIRED)) {
            assertThat(create(author, session(author, status, 30, null), null, null, photo()).id()).isNotNull();
        }
        assertThat(posts.count()).isEqualTo(3);
    }

    @Test
    void aSessionWithNoCreditedMinutesCannotBePosted() {
        User author = newUser("author");

        assertThatThrownBy(() -> create(author, endedSession(author, 0), null, null, photo()))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    void aStudyRoomSessionCannotBePosted() {
        User author = newUser("author");
        StudySession inRoom = session(author, StudySessionStatus.ENDED, 30, room());

        assertThatThrownBy(() -> create(author, inRoom, null, null, photo())).isInstanceOf(BadRequestException.class);
        assertThat(storage.count()).isZero();
    }

    @Test
    void aSessionCanOnlyBePostedOnceAndTheSecondTryLeavesNoFilesBehind() {
        User author = newUser("author");
        StudySession session = endedSession(author, 30);
        create(author, session, video(), poster(), null);
        int files = storage.count();

        assertThatThrownBy(() -> create(author, session, video(), poster(), photo()))
                .isInstanceOf(ConflictException.class);

        assertThat(posts.count()).isEqualTo(1);
        assertThat(storage.count()).isEqualTo(files);
        assertThat(trashCount()).isZero();
    }

    @Test
    void twoSimultaneousPostsForOneSessionMakeExactlyOnePostAndKeepOnlyItsFiles() throws Exception {
        User author = newUser("author");
        StudySession session = endedSession(author, 30);
        CountDownLatch go = new CountDownLatch(1);
        ExecutorService pool = Executors.newFixedThreadPool(2);
        try {
            List<Future<Object>> attempts = new ArrayList<>();
            for (int i = 0; i < 2; i++) {
                Callable<Object> attempt = () -> {
                    as(author);
                    go.await();
                    try {
                        return feed.create(session.getId(), FeedPostVisibility.FRIENDS, video(), poster(), null).post();
                    } catch (RuntimeException e) {
                        return e;
                    }
                };
                attempts.add(pool.submit(attempt));
            }
            go.countDown();
            List<Object> results = new ArrayList<>();
            for (Future<Object> attempt : attempts) {
                results.add(attempt.get(30, TimeUnit.SECONDS));
            }

            assertThat(results).filteredOn(FeedPostDto.class::isInstance).hasSize(1);
            assertThat(results).filteredOn(ConflictException.class::isInstance).hasSize(1);
            assertThat(posts.count()).isEqualTo(1);
            sweepStorage();
            FeedPost row = posts.findAll().get(0);
            assertThat(storage.keys()).containsExactlyInAnyOrder(row.getVideoKey(), row.getPosterKey());
        } finally {
            pool.shutdownNow();
        }
    }

    @Test
    void aSessionCanBePostedAgainAfterItsPostWasDeleted() {
        User author = newUser("author");
        StudySession session = endedSession(author, 30);
        FeedPostDto first = create(author, session, null, null, photo());
        as(author);
        feed.delete(first.id());

        FeedPostDto second = create(author, session, null, null, photo());

        assertThat(second.id()).isNotEqualTo(first.id());
        assertThat(stored(second.id()).getSessionId()).isEqualTo(session.getId());
    }

    @Test
    void tenPostsADayIsTheLimitAndTheWindowSlidesOverTwentyFourHours() {
        User author = newUser("author");
        for (int i = 0; i < FeedService.POSTS_PER_DAY; i++) {
            create(author, endedSession(author, 10), null, null, photo());
        }
        StudySession eleventh = endedSession(author, 10);

        assertThatThrownBy(() -> create(author, eleventh, null, null, photo()))
                .isInstanceOf(TooManyRequestsException.class);
        assertThat(storage.count()).isEqualTo(FeedService.POSTS_PER_DAY);

        clock.set(T0.plusSeconds(24 * 3600 + 1));
        assertThat(create(author, eleventh, null, null, photo()).id()).isNotNull();
    }

    @Test
    void theDailyLimitIsPerPerson() {
        User busy = newUser("busy");
        User other = newUser("other");
        for (int i = 0; i < FeedService.POSTS_PER_DAY; i++) {
            create(busy, endedSession(busy, 10), null, null, photo());
        }

        assertThat(create(other, endedSession(other, 10), null, null, photo()).id()).isNotNull();
    }

    @Test
    void aClipOverTwentyFiveMegabytesIsRefusedBeforeAnythingIsStored() {
        User author = newUser("author");
        byte[] big = new byte[(int) FeedService.MAX_VIDEO_BYTES + 1];
        System.arraycopy(mp4(), 0, big, 0, 12);

        assertThatThrownBy(() -> create(author, endedSession(author, 20), file("video", "video/mp4", big), null, null))
                .isInstanceOf(BadRequestException.class).hasMessageContaining("25 MB");
        assertThat(storage.count()).isZero();
        assertThat(posts.count()).isZero();
    }

    @Test
    void aClipOfExactlyTwentyFiveMegabytesIsAccepted() {
        User author = newUser("author");
        byte[] exact = new byte[(int) FeedService.MAX_VIDEO_BYTES];
        System.arraycopy(mp4(), 0, exact, 0, 12);

        FeedPostDto post = create(author, endedSession(author, 20), file("video", "video/mp4", exact), null, null);

        assertThat(stored(post.id()).getVideoBytes()).isEqualTo(FeedService.MAX_VIDEO_BYTES);
    }

    @Test
    void aPhotoOverTenMegabytesIsRefused() {
        User author = newUser("author");
        byte[] big = new byte[10 * 1024 * 1024 + 1];
        System.arraycopy(jpeg(10, 10), 0, big, 0, 100);

        assertThatThrownBy(() -> create(author, endedSession(author, 20), null, null, file("photo", "image/jpeg", big)))
                .isInstanceOf(BadRequestException.class).hasMessageContaining("10 MB");
        assertThatThrownBy(() -> create(author, endedSession(author, 20), video(), file("poster", "image/jpeg", big), null))
                .isInstanceOf(BadRequestException.class);
        assertThat(storage.count()).isZero();
    }

    @Test
    void disguisedAndWrongTypesAreRefusedWhateverTheNameOrClaimedType() {
        User author = newUser("author");
        byte[] html = "<html><script>alert(1)</script></html>".getBytes(StandardCharsets.UTF_8);
        byte[] svg = "<svg xmlns=\"http://www.w3.org/2000/svg\" onload=\"alert(1)\"/>".getBytes(StandardCharsets.UTF_8);
        byte[] gif = "GIF89a\u0001\u0000\u0001\u0000".getBytes(StandardCharsets.ISO_8859_1);
        List<MultipartFile> badVideos = List.of(
                file("video", "video/mp4", html),
                file("video", "video/mp4", jpeg(10, 10)),
                file("video", "video/mp4", svg),
                file("video", "video/mp4", "MZ".getBytes(StandardCharsets.ISO_8859_1)),
                file("video", "video/mp4", new byte[]{0, 0, 0, 0x20, 'f', 't', 'y', 'p', 'q', 't', ' ', ' '}));
        List<MultipartFile> badPhotos = List.of(
                file("photo", "image/jpeg", html),
                file("photo", "image/jpeg", svg),
                file("photo", "image/jpeg", gif),
                file("photo", "image/jpeg", mp4()),
                file("photo", "image/png", "RIFF\0\0\0\0WEBPVP8 ".getBytes(StandardCharsets.ISO_8859_1)));

        for (MultipartFile bad : badVideos) {
            assertThatThrownBy(() -> create(author, endedSession(author, 20), bad, null, null))
                    .isInstanceOf(BadRequestException.class);
        }
        for (MultipartFile bad : badPhotos) {
            assertThatThrownBy(() -> create(author, endedSession(author, 20), null, null, bad))
                    .isInstanceOf(BadRequestException.class);
        }
        assertThat(posts.count()).isZero();
        assertThat(storage.count()).isZero();
        assertThat(trashCount()).isZero();
    }

    @Test
    void anImageWithValidMagicBytesButCorruptDataIsRefused() {
        User author = newUser("author");
        byte[] corrupt = new byte[200];
        corrupt[0] = (byte) 0xFF;
        corrupt[1] = (byte) 0xD8;
        corrupt[2] = (byte) 0xFF;

        assertThatThrownBy(() -> create(author, endedSession(author, 20), null, null, file("photo", "image/jpeg", corrupt)))
                .isInstanceOf(BadRequestException.class);
        assertThatThrownBy(() -> create(author, endedSession(author, 20), video(), file("poster", "image/jpeg", corrupt), null))
                .isInstanceOf(BadRequestException.class);
        assertThat(storage.count()).isZero();
    }

    @Test
    void anImageWithAnAbsurdPixelCountIsRefused() {
        User author = newUser("author");

        assertThatThrownBy(() -> create(author, endedSession(author, 20), null, null,
                file("photo", "image/png", encode(10001, 1, "png", java.awt.image.BufferedImage.TYPE_BYTE_GRAY))))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    void aBadPosterAfterAGoodVideoStillStoresNothingPermanent() {
        User author = newUser("author");

        assertThatThrownBy(() -> create(author, endedSession(author, 20), video(),
                file("poster", "image/jpeg", "not an image".getBytes(StandardCharsets.UTF_8)), null))
                .isInstanceOf(BadRequestException.class);

        assertThat(posts.count()).isZero();
        sweepStorage();
        assertThat(storage.count()).isZero();
    }

    @Test
    void locationDataIsRemovedFromPhotosAndPosters() {
        User author = newUser("author");
        String marker = "GPSLatitude=43.6532N-secret";

        FeedPostDto post = create(author, endedSession(author, 20), video(),
                file("poster", "image/jpeg", jpegWithGps(marker)), null);
        FeedPostDto photo = create(author, endedSession(author, 20), null, null,
                file("photo", "image/jpeg", jpegWithGps(marker)));

        byte[] poster = storage.get(stored(post.id()).getPosterKey());
        byte[] picture = storage.get(stored(photo.id()).getPhotoKey());
        assertThat(contains(jpegWithGps(marker), marker)).isTrue();
        for (byte[] data : List.of(poster, picture)) {
            assertThat(contains(data, marker)).isFalse();
            assertThat(contains(data, "Exif")).isFalse();
        }
    }

    @Test
    void locationDataIsRemovedFromPngsToo() {
        User author = newUser("author");
        String marker = "GPSLongitude=79.3832W-secret";
        byte[] plain = encode(30, 30, "png", java.awt.image.BufferedImage.TYPE_INT_ARGB);
        byte[] tagged = withPngChunk(plain, "eXIf", ("Exif\0\0" + marker).getBytes(StandardCharsets.ISO_8859_1));

        FeedPostDto photo = create(author, endedSession(author, 20), null, null, file("photo", "image/png", tagged));

        assertThat(contains(tagged, marker)).isTrue();
        assertThat(contains(storage.get(stored(photo.id()).getPhotoKey()), marker)).isFalse();
    }

    @Test
    void whenTheDatabaseWriteFailsEveryUploadedFileIsQueuedForRemoval() {
        User author = newUser("author");
        StudySession session = endedSession(author, 30);
        storage.afterPut(key -> sessionRepository.deleteById(session.getId()));

        assertThatThrownBy(() -> create(author, session, video(), poster(), photo())).isInstanceOf(RuntimeException.class);

        assertThat(posts.count()).isZero();
        assertThat(storage.count()).isEqualTo(3);
        assertThat(trashCount()).isEqualTo(3);
        sweepStorage();
        assertThat(storage.count()).isZero();
        assertThat(trashCount()).isZero();
    }

    @Test
    void whenTheStorageFailsPartWayTheFilesAlreadyWrittenAreCleanedUp() {
        User author = newUser("author");
        List<String> written = new ArrayList<>();
        storage.afterPut(written::add);
        storage.failWhen(key -> written.size() >= 1);

        assertThatThrownBy(() -> create(author, endedSession(author, 30), video(), poster(), photo()))
                .isInstanceOf(IllegalStateException.class);

        assertThat(posts.count()).isZero();
        assertThat(storage.count()).isEqualTo(1);
        sweepStorage();
        assertThat(storage.count()).isZero();
        assertThat(trashCount()).isZero();
    }

    @Test
    void anExpiredReservationStopsThePostAndTheFilesAreRemoved() {
        User author = newUser("author");
        storage.afterPut(key ->
                jdbc.update("UPDATE storage_trash SET delete_after = now() - interval '1 minute' WHERE storage_key = ?", key));

        assertThatThrownBy(() -> create(author, endedSession(author, 30), null, null, photo()))
                .isInstanceOf(IllegalStateException.class);

        assertThat(posts.count()).isZero();
        sweepStorage();
        assertThat(storage.count()).isZero();
    }

    @Test
    void aFailedPostDoesNotCountAgainstTheDailyLimit() {
        User author = newUser("author");
        StudySession session = endedSession(author, 30);
        storage.failWhen(key -> true);
        for (int i = 0; i < FeedService.POSTS_PER_DAY + 2; i++) {
            assertThatThrownBy(() -> create(author, session, null, null, photo())).isInstanceOf(RuntimeException.class);
        }
        storage.failWhen(key -> false);

        assertThat(create(author, session, null, null, photo()).id()).isNotNull();
    }

    @Test
    void postingIsUnavailableWhenStorageIsNotConfigured() {
        User author = newUser("author");
        StudySession session = endedSession(author, 30);
        storage.configured(false);

        assertThatThrownBy(() -> create(author, session, null, null, photo()))
                .isInstanceOf(ServiceUnavailableException.class);

        assertThat(posts.count()).isZero();
        assertThat(trashCount()).isZero();
    }

    private static byte[] withPngChunk(byte[] png, String type, byte[] data) {
        int afterSignatureAndHeader = 8 + 25;
        java.io.ByteArrayOutputStream out = new java.io.ByteArrayOutputStream();
        out.write(png, 0, afterSignatureAndHeader);
        byte[] name = type.getBytes(StandardCharsets.US_ASCII);
        out.write(intBytes(data.length), 0, 4);
        out.write(name, 0, 4);
        out.write(data, 0, data.length);
        CRC32 crc = new CRC32();
        crc.update(name);
        crc.update(data);
        out.write(intBytes((int) crc.getValue()), 0, 4);
        out.write(png, afterSignatureAndHeader, png.length - afterSignatureAndHeader);
        return out.toByteArray();
    }

    private static byte[] intBytes(int value) {
        return new byte[]{(byte) (value >>> 24), (byte) (value >>> 16), (byte) (value >>> 8), (byte) value};
    }
}
