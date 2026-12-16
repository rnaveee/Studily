package com.rnave.studily.moderation;

import com.rnave.studily.config.NotFoundException;
import com.rnave.studily.feed.FeedComment;
import com.rnave.studily.feed.FeedCommentRepository;
import com.rnave.studily.feed.FeedNotifier;
import com.rnave.studily.feed.FeedPost;
import com.rnave.studily.feed.FeedPostRepository;
import com.rnave.studily.user.User;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Instant;
import java.util.List;

@Service
public class ReportedCommentService {

    private final ReportRepository reportRepository;
    private final FeedCommentRepository commentRepository;
    private final FeedPostRepository postRepository;
    private final FeedNotifier feedNotifier;
    private final Clock clock;

    public ReportedCommentService(ReportRepository reportRepository, FeedCommentRepository commentRepository,
                                  FeedPostRepository postRepository, FeedNotifier feedNotifier, Clock clock) {
        this.reportRepository = reportRepository;
        this.commentRepository = commentRepository;
        this.postRepository = postRepository;
        this.feedNotifier = feedNotifier;
        this.clock = clock;
    }

    @Transactional
    public void remove(User admin, Long reportId) {
        FeedComment comment = reportRepository.findById(reportId)
                .map(Report::getCommentId)
                .flatMap(commentRepository::findById)
                .orElseThrow(() -> new NotFoundException("Comment not found"));
        Instant now = clock.instant();
        List<Report> open = reportRepository.findByCommentIdAndStatus(comment.getId(), ReportStatus.OPEN);
        for (Report report : open) {
            report.setStatus(ReportStatus.ACTIONED);
            report.setResolvedAt(now);
            report.setResolvedByName(admin.getUsername());
        }
        reportRepository.saveAllAndFlush(open);
        postRepository.findById(comment.getPostId())
                .map(FeedPost::getUserId)
                .ifPresent(authorId -> feedNotifier.commentDeleted(authorId, comment.getId()));
        commentRepository.delete(comment);
    }
}
