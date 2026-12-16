package com.rnave.studily.moderation;

import com.rnave.studily.config.NotFoundException;
import com.rnave.studily.feed.FeedMediaKind;
import com.rnave.studily.feed.FeedMediaKind.StoredMedia;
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
public class ReportedPostService {

    private final ReportRepository reportRepository;
    private final FeedPostRepository postRepository;
    private final FeedNotifier feedNotifier;
    private final Clock clock;

    public ReportedPostService(ReportRepository reportRepository, FeedPostRepository postRepository,
                               FeedNotifier feedNotifier, Clock clock) {
        this.reportRepository = reportRepository;
        this.postRepository = postRepository;
        this.feedNotifier = feedNotifier;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public StoredMedia media(Long reportId, FeedMediaKind kind) {
        return postRepository.findById(reportedPostId(reportId))
                .flatMap(kind::of)
                .orElseThrow(ReportedPostService::notFound);
    }

    @Transactional
    public void remove(User admin, Long reportId) {
        Long postId = reportedPostId(reportId);
        Instant now = clock.instant();
        postRepository.findById(postId)
                .map(FeedPost::getUserId)
                .ifPresent(authorId -> feedNotifier.postRemoved(authorId, postId));
        postRepository.hide(postId, now);
        List<Report> open = reportRepository.findByPostIdAndStatus(postId, ReportStatus.OPEN);
        for (Report report : open) {
            report.setStatus(ReportStatus.ACTIONED);
            report.setResolvedAt(now);
            report.setResolvedByName(admin.getUsername());
        }
        reportRepository.saveAllAndFlush(open);
        postRepository.purgeHidden();
    }

    private Long reportedPostId(Long reportId) {
        return reportRepository.findById(reportId)
                .map(Report::getPostId)
                .orElseThrow(ReportedPostService::notFound);
    }

    private static NotFoundException notFound() {
        return new NotFoundException("Post not found");
    }
}
