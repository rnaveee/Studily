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
import com.rnave.studily.moderation.ReportedCommentService;
import com.rnave.studily.moderation.ReportedPostService;
import com.rnave.studily.user.User;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class CommentReportIntegrationTest extends FeedIntegrationTest {

    @Autowired
    ReportService reportService;

    @Autowired
    ReportRepository reportRepository;

    @Autowired
    ReportedCommentService reportedComments;

    @Autowired
    ReportedPostService reportedPosts;

    @Autowired
    AdminReportService adminReports;

    private User author;
    private User commenter;
    private User reader;
    private FeedPostDto post;
    private Long commentId;

    @BeforeEach
    void aPostWithAComment() {
        author = newUser("author");
        commenter = friendOf(author);
        reader = friendOf(author);
        post = postVideo(author);
        commentId = comment("mean words");
    }

    private Long comment(String text) {
        as(commenter);
        return reactions.comment(post.id(), text).id();
    }

    private void report(User reporter, Long id, ReportReason reason, String details) {
        as(reporter);
        reportService.create(new CreateReportRequest(ReportKind.COMMENT, null, null, null, id, reason, details));
    }

    private void report(User reporter, Long id) {
        report(reporter, id, ReportReason.HARASSMENT, null);
    }

    private List<Report> open(Long id) {
        return reportRepository.findByCommentIdAndStatus(id, ReportStatus.OPEN);
    }

    private ReportRow row() {
        return adminReports.reportCase(commenter.getId()).reports().get(0);
    }

    @Test
    void theReportIsAboutTheCommenterAndKeepsACopyOfTheText() {
        report(reader, commentId, ReportReason.HARASSMENT, "  rude  ");

        assertThat(open(commentId)).singleElement().satisfies(r -> {
            assertThat(r.getKind()).isEqualTo(ReportKind.COMMENT);
            assertThat(r.getReporterId()).isEqualTo(reader.getId());
            assertThat(r.getTargetUserId()).isEqualTo(commenter.getId());
            assertThat(r.getMessageBody()).isEqualTo("mean words");
            assertThat(r.getMessageCreatedAt()).isEqualTo(T0);
            assertThat(r.getDetails()).isEqualTo("rude");
            assertThat(r.getMessageId()).isNull();
            assertThat(r.getPostId()).isNull();
        });
        assertThat(row().kind()).isEqualTo("COMMENT");
        assertThat(row().messageBody()).isEqualTo("mean words");
        assertThat(row().commentExists()).isTrue();
    }

    @Test
    void thePostsAuthorCanReportACommentOnTheirOwnPost() {
        report(author, commentId);

        assertThat(open(commentId)).hasSize(1);
    }

    @Test
    void eachPersonHasOneOpenReportPerComment() {
        Long second = comment("more mean words");
        report(reader, commentId);
        report(reader, commentId, ReportReason.SPAM, null);
        report(author, commentId);
        report(reader, second);

        assertThat(open(commentId)).hasSize(2);
        assertThat(open(second)).hasSize(1);
    }

    @Test
    void youCannotReportYourOwnCommentOrOneOnAPostYouCannotSee() {
        User stranger = newUser("stranger");
        User commentersFriend = friendOf(commenter);

        assertThatThrownBy(() -> report(commenter, commentId)).isInstanceOf(BadRequestException.class);
        assertThatThrownBy(() -> report(stranger, commentId)).isInstanceOf(NotFoundException.class);
        assertThatThrownBy(() -> report(commentersFriend, commentId)).isInstanceOf(NotFoundException.class);
        assertThatThrownBy(() -> report(reader, Long.MAX_VALUE)).isInstanceOf(NotFoundException.class);
        as(author);
        feed.delete(post.id());
        assertThatThrownBy(() -> report(reader, commentId)).isInstanceOf(NotFoundException.class);
        assertThat(open(commentId)).isEmpty();
    }

    @Test
    void aCommentReportNeedsACommentAndAReasonThatFits() {
        assertThatThrownBy(() -> report(reader, null)).isInstanceOf(BadRequestException.class);
        assertThatThrownBy(() -> report(reader, commentId, ReportReason.INAPPROPRIATE_AVATAR, null))
                .isInstanceOf(BadRequestException.class);
        assertThatThrownBy(() -> report(reader, commentId, ReportReason.INAPPROPRIATE_BIO, null))
                .isInstanceOf(BadRequestException.class);
        assertThatThrownBy(() -> report(reader, commentId, ReportReason.OTHER, " "))
                .isInstanceOf(BadRequestException.class);
        assertThat(open(commentId)).isEmpty();
    }

    @Test
    void removingTheCommentLeavesThePostAndOtherCommentsAndClosesItsReports() {
        User admin = newUser("admin");
        Long other = comment("also mean");
        report(reader, commentId);
        report(author, commentId);
        report(reader, other);
        List<Long> reportIds = open(commentId).stream().map(Report::getId).toList();
        assertThat(notificationCount(author)).isEqualTo(2);

        reportedComments.remove(admin, reportIds.get(0));

        assertThat(comments.findById(commentId)).isEmpty();
        assertThat(comments.findById(other)).isPresent();
        assertThat(posts.findById(post.id())).isPresent();
        assertThat(notificationCount(author)).isEqualTo(1);
        assertThat(reportRepository.findAllById(reportIds)).hasSize(2).allSatisfy(r -> {
            assertThat(r.getStatus()).isEqualTo(ReportStatus.ACTIONED);
            assertThat(r.getResolvedByName()).isEqualTo(admin.getUsername());
            assertThat(r.getResolvedAt()).isEqualTo(T0);
            assertThat(r.getMessageBody()).isEqualTo("mean words");
            assertThat(r.getCommentId()).isNull();
        });
        assertThat(open(other)).hasSize(1);
        assertThatThrownBy(() -> reportedComments.remove(admin, reportIds.get(0)))
                .isInstanceOf(NotFoundException.class);
    }

    @Test
    void theReportOutlivesTheCommentWhenItsWriterDeletesIt() {
        report(reader, commentId);
        as(commenter);
        reactions.deleteComment(post.id(), commentId);

        assertThat(row().status()).isEqualTo("OPEN");
        assertThat(row().messageBody()).isEqualTo("mean words");
        assertThat(row().commentExists()).isFalse();
    }

    @Test
    void theReportOutlivesTheCommentWhenThePostIsRemoved() {
        User admin = newUser("admin");
        report(author, commentId);
        as(reader);
        reportService.create(new CreateReportRequest(
                ReportKind.POST, null, null, post.id(), null, ReportReason.SPAM, null));
        Long postReport = reportRepository.findByPostIdAndStatus(post.id(), ReportStatus.OPEN).get(0).getId();

        reportedPosts.remove(admin, postReport);

        assertThat(comments.findById(commentId)).isEmpty();
        assertThat(row().status()).isEqualTo("OPEN");
        assertThat(row().messageBody()).isEqualTo("mean words");
        assertThat(row().commentExists()).isFalse();
    }

    @Test
    void aPostReportCannotBeUsedToRemoveACommentOrTheOtherWayRound() {
        User admin = newUser("admin");
        report(author, commentId);
        as(reader);
        reportService.create(new CreateReportRequest(
                ReportKind.POST, null, null, post.id(), null, ReportReason.SPAM, null));
        Long postReport = reportRepository.findByPostIdAndStatus(post.id(), ReportStatus.OPEN).get(0).getId();
        Long commentReport = open(commentId).get(0).getId();

        assertThatThrownBy(() -> reportedComments.remove(admin, postReport)).isInstanceOf(NotFoundException.class);
        assertThatThrownBy(() -> reportedPosts.remove(admin, commentReport)).isInstanceOf(NotFoundException.class);
        assertThat(comments.findById(commentId)).isPresent();
        assertThat(posts.findById(post.id())).isPresent();
    }
}
