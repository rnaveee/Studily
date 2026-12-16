package com.rnave.studily.feed;

import com.rnave.studily.admin.AdminDtos.ReportRow;
import com.rnave.studily.admin.AdminReportService;
import com.rnave.studily.config.BadRequestException;
import com.rnave.studily.config.NotFoundException;
import com.rnave.studily.feed.FeedDtos.FeedPostDto;
import com.rnave.studily.moderation.Report;
import com.rnave.studily.moderation.ReportController.CreateReportRequest;
import com.rnave.studily.moderation.ReportKind;
import com.rnave.studily.moderation.ReportReason;
import com.rnave.studily.moderation.ReportRepository;
import com.rnave.studily.moderation.ReportService;
import com.rnave.studily.moderation.ReportStatus;
import com.rnave.studily.moderation.ReportedPostService;
import com.rnave.studily.user.User;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class FeedModerationIntegrationTest extends FeedIntegrationTest {

    @Autowired
    ReportService reportService;

    @Autowired
    ReportRepository reportRepository;

    @Autowired
    ReportedPostService reportedPosts;

    @Autowired
    AdminReportService adminReports;

    private void report(User reporter, Long postId, ReportReason reason, String details) {
        as(reporter);
        reportService.create(new CreateReportRequest(ReportKind.POST, null, null, postId, null, reason, details));
    }

    private void report(User reporter, Long postId) {
        report(reporter, postId, ReportReason.INAPPROPRIATE_CONTENT, null);
    }

    private List<Report> reportsOn(Long postId) {
        return reportRepository.findAll().stream().filter(r -> postId.equals(r.getPostId())).toList();
    }

    @Test
    void aFriendCanReportAPostAndTheReportPointsAtThePostAndItsAuthor() {
        User author = newUser("author");
        User friend = friendOf(author);
        FeedPostDto post = postVideo(author);

        report(friend, post.id(), ReportReason.HARASSMENT, "  rude  ");

        Report report = reportsOn(post.id()).get(0);
        assertThat(report.getKind()).isEqualTo(ReportKind.POST);
        assertThat(report.getStatus()).isEqualTo(ReportStatus.OPEN);
        assertThat(report.getReporterId()).isEqualTo(friend.getId());
        assertThat(report.getTargetUserId()).isEqualTo(author.getId());
        assertThat(report.getTargetUsername()).isEqualTo(author.getUsername());
        assertThat(report.getDetails()).isEqualTo("rude");
        assertThat(report.getMessageId()).isNull();
    }

    @Test
    void reportingTheSamePostTwiceWhileOpenMakesOneReport() {
        User author = newUser("author");
        User friend = friendOf(author);
        FeedPostDto post = postVideo(author);

        report(friend, post.id());
        report(friend, post.id(), ReportReason.SPAM, null);
        report(friend, post.id());

        assertThat(reportsOn(post.id())).hasSize(1);
    }

    @Test
    void differentPeopleCanEachReportAndAResolvedReportCanBeFiledAgain() {
        User author = newUser("author");
        User first = friendOf(author);
        User second = friendOf(author);
        FeedPostDto post = postVideo(author);
        report(first, post.id());
        report(second, post.id());
        assertThat(reportsOn(post.id())).hasSize(2);

        Report done = reportsOn(post.id()).get(0);
        done.setStatus(ReportStatus.DISMISSED);
        reportRepository.saveAndFlush(done);
        report(first, post.id());

        assertThat(reportsOn(post.id())).hasSize(3);
        assertThat(reportRepository.findByPostIdAndStatus(post.id(), ReportStatus.OPEN)).hasSize(2);
    }

    @Test
    void youCannotReportYourOwnPostOrOneYouCannotSee() {
        User author = newUser("author");
        User stranger = newUser("stranger");
        FeedPostDto post = postVideo(author);

        assertThatThrownBy(() -> report(author, post.id())).isInstanceOf(BadRequestException.class);
        assertThatThrownBy(() -> report(stranger, post.id())).isInstanceOf(NotFoundException.class);
        assertThatThrownBy(() -> report(stranger, Long.MAX_VALUE)).isInstanceOf(NotFoundException.class);
        assertThat(reportsOn(post.id())).isEmpty();
    }

    @Test
    void aPostReportNeedsAPostAndAReasonThatFitsPosts() {
        User author = newUser("author");
        User friend = friendOf(author);
        FeedPostDto post = postVideo(author);

        assertThatThrownBy(() -> report(friend, null, ReportReason.SPAM, null)).isInstanceOf(BadRequestException.class);
        assertThatThrownBy(() -> report(friend, post.id(), ReportReason.INAPPROPRIATE_AVATAR, null))
                .isInstanceOf(BadRequestException.class);
        assertThatThrownBy(() -> report(friend, post.id(), ReportReason.INAPPROPRIATE_BIO, null))
                .isInstanceOf(BadRequestException.class);
        assertThatThrownBy(() -> report(friend, post.id(), ReportReason.OTHER, "   ")).isInstanceOf(BadRequestException.class);
        assertThat(reportsOn(post.id())).isEmpty();
    }

    @Test
    void anAdminCanOpenTheFilesOfAReportedPostEvenAfterTheAuthorDeletedIt() {
        User author = newUser("author");
        User friend = friendOf(author);
        FeedPostDto post = postVideo(author);
        report(friend, post.id());
        Long reportId = reportsOn(post.id()).get(0).getId();
        as(author);
        feed.delete(post.id());

        assertThat(reportedPosts.media(reportId, FeedMediaKind.VIDEO).contentType()).isEqualTo("video/mp4");
        assertThat(reportedPosts.media(reportId, FeedMediaKind.POSTER).contentType()).isEqualTo("image/jpeg");
        assertThatThrownBy(() -> reportedPosts.media(reportId, FeedMediaKind.PHOTO)).isInstanceOf(NotFoundException.class);
        assertThatThrownBy(() -> reportedPosts.media(Long.MAX_VALUE, FeedMediaKind.VIDEO))
                .isInstanceOf(NotFoundException.class);
    }

    @Test
    void removingAReportedPostHidesItClosesEveryOpenReportOnItAndDeletesTheFiles() {
        User author = newUser("author");
        User first = friendOf(author);
        User second = friendOf(author);
        User admin = newUser("admin");
        FeedPostDto post = postVideo(author);
        FeedPostDto untouched = postVideo(author);
        report(first, post.id());
        report(second, post.id());
        report(first, untouched.id());
        as(second);
        reactions.like(post.id());
        reactions.comment(post.id(), "hmm");
        Long reportId = reportsOn(post.id()).get(0).getId();
        FeedPost before = stored(post.id());
        List<String> keys = List.of(before.getVideoKey(), before.getPosterKey());

        reportedPosts.remove(admin, reportId);

        assertThat(posts.findById(post.id())).isEmpty();
        assertThat(reportRepository.findAll()).filteredOn(r -> r.getPostId() == null && r.getKind() == ReportKind.POST)
                .hasSize(2)
                .allSatisfy(r -> {
                    assertThat(r.getStatus()).isEqualTo(ReportStatus.ACTIONED);
                    assertThat(r.getResolvedByName()).isEqualTo(admin.getUsername());
                    assertThat(r.getResolvedAt()).isEqualTo(T0);
                });
        assertThat(reportsOn(untouched.id())).singleElement()
                .satisfies(r -> assertThat(r.getStatus()).isEqualTo(ReportStatus.OPEN));
        assertThat(posts.findById(untouched.id())).isPresent();
        assertThat(likes.count()).isZero();
        assertThat(comments.count()).isZero();
        assertThat(keys).allMatch(this::trashed);
        sweepStorage();
        assertThat(keys).noneMatch(storage::has);
        assertThat(storage.has(stored(untouched.id()).getVideoKey())).isTrue();
    }

    @Test
    void removingAPostTellsNoOneAndClearsTheAuthorsLikeAndCommentNotifications() {
        User author = newUser("author");
        User friend = friendOf(author);
        User admin = newUser("admin");
        FeedPostDto post = postVideo(author);
        as(friend);
        reactions.like(post.id());
        reactions.comment(post.id(), "hello");
        assertThat(notificationCount(author)).isEqualTo(2);
        report(friend, post.id());

        reportedPosts.remove(admin, reportsOn(post.id()).get(0).getId());

        assertThat(notificationCount(author)).isZero();
    }

    @Test
    void removeOnlyWorksOnPostReports() {
        User author = newUser("author");
        User friend = friendOf(author);
        User admin = newUser("admin");
        as(friend);
        reportService.create(new CreateReportRequest(ReportKind.USER, author.getId(), null, null, null, ReportReason.SPAM, null));
        Long userReport = reportRepository.findAll().stream().filter(r -> r.getKind() == ReportKind.USER)
                .findFirst().orElseThrow().getId();

        assertThatThrownBy(() -> reportedPosts.remove(admin, userReport)).isInstanceOf(NotFoundException.class);
        assertThatThrownBy(() -> reportedPosts.remove(admin, Long.MAX_VALUE)).isInstanceOf(NotFoundException.class);
        assertThatThrownBy(() -> reportedPosts.media(userReport, FeedMediaKind.VIDEO)).isInstanceOf(NotFoundException.class);
        reportRepository.deleteById(userReport);
    }

    @Test
    void removingTheSameReportTwiceIsNotFoundTheSecondTime() {
        User author = newUser("author");
        User friend = friendOf(author);
        User admin = newUser("admin");
        FeedPostDto post = postVideo(author);
        report(friend, post.id());
        Long reportId = reportsOn(post.id()).get(0).getId();
        reportedPosts.remove(admin, reportId);

        assertThatThrownBy(() -> reportedPosts.remove(admin, reportId)).isInstanceOf(NotFoundException.class);
    }

    @Test
    void aReportedPostWhoseAuthorDeletedTheirAccountIsListedForAdminsAndCanStillBeRemoved() {
        User author = newUser("author");
        User friend = friendOf(author);
        User admin = newUser("admin");
        FeedPostDto post = postVideo(author);
        FeedPostDto other = postVideo(author);
        report(friend, post.id());
        Long reportId = reportsOn(post.id()).get(0).getId();
        FeedPost before = stored(post.id());
        List<String> keys = List.of(before.getVideoKey(), before.getPosterKey());

        userRepository.deleteById(author.getId());
        posts.purgeHidden();
        sweepStorage();

        List<ReportRow> listed = adminReports.deletedAccountPosts();
        assertThat(listed).hasSize(1);
        assertThat(listed.get(0).post().id()).isEqualTo(post.id());
        assertThat(listed.get(0).post().inFeed()).isFalse();
        assertThat(listed.get(0).post().hasVideo()).isTrue();
        assertThat(keys).allMatch(storage::has);
        assertThat(reportedPosts.media(reportId, FeedMediaKind.VIDEO).bytes()).isEqualTo(mp4().length);
        assertThat(posts.findById(other.id())).isEmpty();

        reportedPosts.remove(admin, reportId);

        assertThat(adminReports.deletedAccountPosts()).isEmpty();
        sweepStorage();
        assertThat(keys).noneMatch(storage::has);
        assertThat(reportRepository.findById(reportId).orElseThrow().getStatus()).isEqualTo(ReportStatus.ACTIONED);
    }

    @Test
    void theDeletedAccountListIgnoresResolvedReportsAndOtherKinds() {
        User author = newUser("author");
        User friend = friendOf(author);
        User admin = newUser("admin");
        FeedPostDto post = postVideo(author);
        report(friend, post.id());
        Long reportId = reportsOn(post.id()).get(0).getId();
        userRepository.deleteById(author.getId());
        assertThat(adminReports.deletedAccountPosts()).hasSize(1);

        reportedPosts.remove(admin, reportId);

        assertThat(adminReports.deletedAccountPosts()).isEmpty();
    }
}
