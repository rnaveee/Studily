package com.rnave.studily.feed;

import com.rnave.studily.config.NotFoundException;
import com.rnave.studily.feed.FeedDtos.FeedPostDto;
import com.rnave.studily.moderation.ModerationService;
import com.rnave.studily.moderation.Report;
import com.rnave.studily.moderation.ReportController.CreateReportRequest;
import com.rnave.studily.moderation.ReportKind;
import com.rnave.studily.moderation.ReportReason;
import com.rnave.studily.moderation.ReportRepository;
import com.rnave.studily.moderation.ReportService;
import com.rnave.studily.moderation.ReportStatus;
import com.rnave.studily.user.User;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class FeedFilesIntegrationTest extends FeedIntegrationTest {

    @Autowired
    ReportService reportService;

    @Autowired
    ReportRepository reportRepository;

    @Autowired
    ModerationService moderationService;

    private List<String> keysOf(Long postId) {
        FeedPost post = stored(postId);
        return java.util.stream.Stream.of(post.getVideoKey(), post.getPosterKey(), post.getPhotoKey())
                .filter(java.util.Objects::nonNull).toList();
    }

    private Report report(User reporter, Long postId) {
        as(reporter);
        reportService.create(new CreateReportRequest(ReportKind.POST, null, null, postId, null, ReportReason.SPAM, null));
        return reportRepository.findByPostIdAndStatus(postId, ReportStatus.OPEN).stream()
                .filter(r -> r.getReporterId().equals(reporter.getId())).findFirst().orElseThrow();
    }

    private void assertAllStored(List<String> keys) {
        for (String key : keys) {
            assertThat(storage.has(key)).as(key).isTrue();
        }
    }

    private void assertAllRemoved(List<String> keys) {
        for (String key : keys) {
            assertThat(storage.has(key)).as(key).isFalse();
        }
    }

    @Test
    void deletingAPostRemovesItsVideoPosterAndPhotoFilesButNoOthers() {
        User author = newUser("author");
        FeedPostDto doomed = postVideo(author);
        FeedPostDto kept = postPhoto(author);
        List<String> doomedKeys = keysOf(doomed.id());
        List<String> keptKeys = keysOf(kept.id());
        as(author);

        feed.delete(doomed.id());

        assertThat(posts.findById(doomed.id())).isEmpty();
        assertThat(doomedKeys).allMatch(this::trashed);
        sweepStorage();
        assertAllRemoved(doomedKeys);
        assertAllStored(keptKeys);
        assertThat(trashCount()).isZero();
    }

    @Test
    void aPostWithAllThreeFilesLosesAllThree() {
        User author = newUser("author");
        as(author);
        FeedPostDto all = feed.create(endedSession(author, 30).getId(), FeedPostVisibility.FRIENDS, video(), poster(), photo()).post();
        List<String> keys = keysOf(all.id());
        assertThat(keys).hasSize(3);

        feed.delete(all.id());
        sweepStorage();

        assertAllRemoved(keys);
    }

    @Test
    void onlyTheAuthorCanDeleteAPost() {
        User author = newUser("author");
        User friend = friendOf(author);
        User stranger = newUser("stranger");
        FeedPostDto post = postVideo(author);
        List<String> keys = keysOf(post.id());

        as(friend);
        assertThatThrownBy(() -> feed.delete(post.id())).isInstanceOf(NotFoundException.class);
        as(stranger);
        assertThatThrownBy(() -> feed.delete(post.id())).isInstanceOf(NotFoundException.class);

        sweepStorage();
        assertAllStored(keys);
        assertThat(stored(post.id()).getDeletedAt()).isNull();
    }

    @Test
    void deletingTwiceOrDeletingAMissingPostIsNotFound() {
        User author = newUser("author");
        FeedPostDto post = postPhoto(author);
        as(author);
        feed.delete(post.id());

        assertThatThrownBy(() -> feed.delete(post.id())).isInstanceOf(NotFoundException.class);
        assertThatThrownBy(() -> feed.delete(Long.MAX_VALUE)).isInstanceOf(NotFoundException.class);
    }

    @Test
    void anOpenReportKeepsTheFilesAfterTheAuthorDeletesUntilItIsResolved() {
        User author = newUser("author");
        User friend = friendOf(author);
        FeedPostDto post = postVideo(author);
        List<String> keys = keysOf(post.id());
        Report report = report(friend, post.id());

        as(author);
        feed.delete(post.id());
        posts.purgeHidden();
        sweepStorage();

        assertThat(stored(post.id()).getDeletedAt()).isNotNull();
        assertThat(keys).noneMatch(this::trashed);
        assertAllStored(keys);

        assertThat(reportRepository.findById(report.getId()).orElseThrow().getStatus()).isEqualTo(ReportStatus.OPEN);
        moderationService.dismiss(newUser("admin"), author.getId(), List.of());
        posts.purgeHidden();

        assertThat(posts.findById(post.id())).isEmpty();
        assertThat(keys).allMatch(this::trashed);
        sweepStorage();
        assertAllRemoved(keys);
    }

    @Test
    void aResolvedReportDoesNotKeepAHiddenPost() {
        User author = newUser("author");
        User friend = friendOf(author);
        FeedPostDto post = postPhoto(author);
        List<String> keys = keysOf(post.id());
        Report report = report(friend, post.id());
        as(author);
        feed.delete(post.id());
        resolve(report, ReportStatus.ACTIONED);

        posts.purgeHidden();
        sweepStorage();

        assertAllRemoved(keys);
    }

    @Test
    void aVisiblePostIsNeverPurgedEvenWithAResolvedReport() {
        User author = newUser("author");
        User friend = friendOf(author);
        FeedPostDto post = postPhoto(author);
        resolve(report(friend, post.id()), ReportStatus.DISMISSED);

        posts.purgeHidden();
        sweepStorage();

        assertThat(posts.findById(post.id())).isPresent();
        assertAllStored(keysOf(post.id()));
    }

    @Test
    void deletingYourAccountRemovesYourPostsFiles() {
        User author = newUser("author");
        User friend = friendOf(author);
        FeedPostDto video = postVideo(author);
        FeedPostDto photo = postPhoto(author);
        FeedPostDto theirs = postPhoto(friend);
        List<String> gone = new java.util.ArrayList<>(keysOf(video.id()));
        gone.addAll(keysOf(photo.id()));
        List<String> staying = keysOf(theirs.id());

        userRepository.deleteById(author.getId());
        assertThat(posts.findById(video.id())).isPresent();
        posts.purgeHidden();
        sweepStorage();

        assertThat(posts.findById(video.id())).isEmpty();
        assertThat(posts.findById(photo.id())).isEmpty();
        assertAllRemoved(gone);
        assertAllStored(staying);
    }

    @Test
    void deletingYourAccountTakesYourLikesAndCommentsOnOthersPostsToo() {
        User author = newUser("author");
        User friend = friendOf(author);
        FeedPostDto post = postPhoto(author);
        as(friend);
        reactions.like(post.id());
        reactions.comment(post.id(), "bye");

        userRepository.deleteById(friend.getId());

        assertThat(likes.count()).isZero();
        assertThat(comments.count()).isZero();
        as(author);
        assertThat(feed.get(post.id()).likeCount()).isZero();
    }

    @Test
    void aReportedPostSurvivesItsAuthorsAccountDeletionUntilAdminsRemoveIt() {
        User author = newUser("author");
        User friend = friendOf(author);
        FeedPostDto post = postVideo(author);
        List<String> keys = keysOf(post.id());
        Report report = report(friend, post.id());

        userRepository.deleteById(author.getId());
        posts.purgeHidden();
        sweepStorage();

        FeedPost orphan = stored(post.id());
        assertThat(orphan.getUserId()).isNull();
        assertAllStored(keys);
        Report kept = reportRepository.findById(report.getId()).orElseThrow();
        assertThat(kept.getTargetUserId()).isNull();
        assertThat(kept.getPostId()).isEqualTo(post.id());
        as(friend);
        assertThatThrownBy(() -> feed.get(post.id())).isInstanceOf(NotFoundException.class);
        assertThat(feed.page(null, null, 12).items()).isEmpty();
    }

    @Test
    void anUnreportedPostIsGoneRightAwayWhenItsAuthorLeaves() {
        User author = newUser("author");
        FeedPostDto post = postPhoto(author);
        List<String> keys = keysOf(post.id());

        userRepository.deleteById(author.getId());
        posts.purgeHidden();
        sweepStorage();

        assertThat(posts.findById(post.id())).isEmpty();
        assertAllRemoved(keys);
    }

    @Test
    void everyStoredKeyIsServerMadeAndInsideTheAuthorsOwnFolder() {
        User alice = newUser("alice");
        User bob = newUser("bob");
        FeedPostDto a = postVideo(alice);
        FeedPostDto b = postVideo(bob);

        assertThat(keysOf(a.id())).allMatch(key -> key.matches("feed/" + alice.getId() + "/[0-9a-f-]{36}"));
        assertThat(keysOf(b.id())).allMatch(key -> key.matches("feed/" + bob.getId() + "/[0-9a-f-]{36}"));
        assertThat(keysOf(a.id())).doesNotContainAnyElementsOf(keysOf(b.id()));
    }

    @Test
    void aFriendFetchingOnePostsMediaGetsThatPostsFileOnly() {
        User author = newUser("author");
        User friend = friendOf(author);
        FeedPostDto first = postVideo(author);
        FeedPostDto second = postVideo(author);
        as(friend);

        assertThat(feed.media(first.id(), FeedMediaKind.VIDEO).key()).isEqualTo(stored(first.id()).getVideoKey());
        assertThat(feed.media(second.id(), FeedMediaKind.POSTER).key()).isEqualTo(stored(second.id()).getPosterKey());
    }

    private void resolve(Report report, ReportStatus status) {
        Report fresh = reportRepository.findById(report.getId()).orElseThrow();
        fresh.setStatus(status);
        reportRepository.saveAndFlush(fresh);
    }
}
