package com.rnave.studily.feed;

import com.rnave.studily.activity.ActivityRepository;
import com.rnave.studily.activity.ActivityRepository.FriendRow;
import com.rnave.studily.config.BadRequestException;
import com.rnave.studily.config.ConflictException;
import com.rnave.studily.config.CurrentUser;
import com.rnave.studily.config.NotFoundException;
import com.rnave.studily.config.PageResponse;
import com.rnave.studily.config.ServiceUnavailableException;
import com.rnave.studily.config.TooManyRequestsException;
import com.rnave.studily.conversation.AttachmentProcessor;
import com.rnave.studily.conversation.AttachmentProcessor.Processed;
import com.rnave.studily.feed.FeedCommentRepository.CommentCount;
import com.rnave.studily.feed.FeedDtos.CreatedPostDto;
import com.rnave.studily.feed.FeedDtos.FeedAuthorDto;
import com.rnave.studily.feed.FeedDtos.FeedPostDto;
import com.rnave.studily.feed.FeedDtos.FeedReactions;
import com.rnave.studily.feed.FeedLikeRepository.LikeCount;
import com.rnave.studily.feed.FeedMediaKind.StoredMedia;
import com.rnave.studily.filebank.FileStorage;
import com.rnave.studily.filebank.PendingUploads;
import com.rnave.studily.friend.FriendDtos.RelationDto;
import com.rnave.studily.friend.FriendDtos.RelationshipStatus;
import com.rnave.studily.friend.FriendRequest;
import com.rnave.studily.friend.FriendRequestRepository;
import com.rnave.studily.progress.PostRewardService;
import com.rnave.studily.progress.ProgressDtos.PostRewardDto;
import com.rnave.studily.studysession.StudySession;
import com.rnave.studily.studysession.StudySessionRepository;
import com.rnave.studily.studysession.StudySessionStatus;
import com.rnave.studily.user.Flairs;
import com.rnave.studily.user.User;
import com.rnave.studily.user.UserRepository;
import org.springframework.data.domain.Limit;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.Semaphore;
import java.util.concurrent.TimeUnit;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;

@Service
public class FeedService {

    static final int MAX_PAGE_SIZE = 24;
    static final int POSTS_PER_DAY = 10;
    static final long MAX_VIDEO_BYTES = 25L * 1024 * 1024;

    private static final int MAX_IMAGE_EDGE = 1600;
    private static final int IMAGE_WAIT_SECONDS = 20;
    private static final String NOT_FOUND = "Post not found";
    private static final String REPEAT = "You already posted this session.";
    private static final Set<StudySessionStatus> FINISHED = Set.of(
            StudySessionStatus.COMPLETED, StudySessionStatus.ENDED, StudySessionStatus.EXPIRED);

    private final Semaphore imageSlots = new Semaphore(1, true);
    private final FeedPostRepository posts;
    private final FeedAccess access;
    private final FeedLikeRepository likes;
    private final FeedCommentRepository comments;
    private final FeedNotifier notifier;
    private final PostRewardService postRewards;
    private final UserRepository users;
    private final ActivityRepository activityRepository;
    private final FriendRequestRepository friendRequests;
    private final StudySessionRepository sessionRepository;
    private final AttachmentProcessor images;
    private final FileStorage storage;
    private final PendingUploads uploads;
    private final CurrentUser currentUser;
    private final Flairs flairs;
    private final JdbcTemplate jdbc;
    private final TransactionTemplate transactions;
    private final Clock clock;

    public FeedService(FeedPostRepository posts, FeedAccess access, FeedLikeRepository likes,
                       FeedCommentRepository comments, FeedNotifier notifier, PostRewardService postRewards,
                       UserRepository users, ActivityRepository activityRepository,
                       FriendRequestRepository friendRequests,
                       StudySessionRepository sessionRepository, AttachmentProcessor images, FileStorage storage,
                       PendingUploads uploads, CurrentUser currentUser, Flairs flairs, JdbcTemplate jdbc,
                       PlatformTransactionManager transactionManager, Clock clock) {
        this.posts = posts;
        this.access = access;
        this.likes = likes;
        this.comments = comments;
        this.notifier = notifier;
        this.postRewards = postRewards;
        this.users = users;
        this.activityRepository = activityRepository;
        this.friendRequests = friendRequests;
        this.sessionRepository = sessionRepository;
        this.images = images;
        this.storage = storage;
        this.uploads = uploads;
        this.currentUser = currentUser;
        this.flairs = flairs;
        this.jdbc = jdbc;
        this.transactions = new TransactionTemplate(transactionManager);
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public PageResponse<FeedPostDto> page(Long userId, Long before, int size) {
        User me = currentUser.entity();
        Instant now = clock.instant();
        Map<Long, FeedAuthorDto> authors = new HashMap<>();
        Map<Long, RelationDto> relations = new HashMap<>();
        authors.put(me.getId(), FeedAuthorDto.from(me, flairs));
        relations.put(me.getId(), RelationDto.SELF);
        for (FriendRow friend : activityRepository.findFriends(me.getId(), now)) {
            authors.put(friend.userId(), FeedAuthorDto.from(friend, flairs));
            relations.put(friend.userId(), new RelationDto(RelationshipStatus.FRIENDS, null));
        }
        int limit = Math.min(Math.max(size, 1), MAX_PAGE_SIZE);
        long cursor = before == null ? Long.MAX_VALUE : before;
        List<FeedPost> found = find(userId, authors.keySet(), cursor, now, Limit.of(limit + 1));
        List<FeedPost> shown = found.stream().limit(limit).toList();
        addOthers(shown, me.getId(), authors, relations);
        Map<Long, FeedReactions> reactions = reactions(shown, me.getId());
        List<FeedPostDto> items = shown.stream()
                .map(post -> FeedPostDto.from(post, authors.get(post.getUserId()), me.getId(),
                        reactions.get(post.getId()), relations.getOrDefault(post.getUserId(), RelationDto.NONE)))
                .toList();
        return new PageResponse<>(items, found.size() > limit);
    }

    @Transactional(readOnly = true)
    public FeedPostDto get(Long id) {
        Long me = currentUser.id();
        FeedPost post = access.visiblePost(id, me).orElseThrow(() -> new NotFoundException(NOT_FOUND));
        User author = users.findById(post.getUserId()).orElseThrow(() -> new NotFoundException(NOT_FOUND));
        RelationDto relation = author.getId().equals(me) ? RelationDto.SELF
                : RelationDto.of(friendRequests.findBetween(me, author.getId()).orElse(null), me);
        return FeedPostDto.from(post, FeedAuthorDto.from(author, flairs), me,
                reactions(List.of(post), me).get(id), relation);
    }

    @Transactional
    public FeedPostDto setVisibility(Long id, FeedPostVisibility visibility) {
        if (posts.changeVisibility(id, currentUser.id(), visibility) == 0) {
            throw new NotFoundException(NOT_FOUND);
        }
        return get(id);
    }

    public CreatedPostDto create(Long sessionId, FeedPostVisibility visibility, MultipartFile video,
                                 MultipartFile poster, MultipartFile photo) {
        if (!storage.configured()) {
            throw new ServiceUnavailableException("Posting isn't available right now.");
        }
        User me = currentUser.entity();
        StudySession session = postableSession(sessionId, me.getId());
        requireNewPost(sessionId, me.getId());
        boolean hasVideo = present(video);
        boolean hasPhoto = present(photo);
        if (!hasVideo && !hasPhoto) {
            throw new BadRequestException("Add a clip or a photo to post.");
        }

        FeedPost post = new FeedPost();
        post.setUserId(me.getId());
        post.setSessionId(session.getId());
        post.setVisibility(visibility);
        post.setStartedAt(session.getStartedAt());
        post.setStudiedMinutes(session.getCreditedMinutes());

        List<Stored> files = new ArrayList<>();
        if (hasVideo) {
            String type = videoType(video);
            String key = newKey(me.getId());
            post.setVideoKey(key);
            post.setVideoType(type);
            post.setVideoBytes(video.getSize());
            files.add(() -> storage.put(key, video, video.getSize(), type));
        }
        if (hasPhoto) {
            Processed image = image(photo);
            String key = newKey(me.getId());
            post.setPhotoKey(key);
            post.setPhotoType(image.contentType());
            post.setPhotoBytes((long) image.data().length);
            setSize(post, image);
            files.add(() -> storage.put(key, image.data(), image.contentType()));
        }
        if (hasVideo && present(poster)) {
            Processed image = image(poster);
            String key = newKey(me.getId());
            post.setPosterKey(key);
            post.setPosterType(image.contentType());
            post.setPosterBytes((long) image.data().length);
            setSize(post, image);
            files.add(() -> storage.put(key, image.data(), image.contentType()));
        }
        PostRewardDto reward = store(post, files, me);
        return new CreatedPostDto(
                FeedPostDto.from(post, FeedAuthorDto.from(me, flairs), me.getId(), FeedReactions.NONE,
                        RelationDto.SELF), reward);
    }

    @Transactional
    public void delete(Long id) {
        if (posts.hideOwn(id, currentUser.id(), clock.instant()) == 0) {
            throw new NotFoundException(NOT_FOUND);
        }
        notifier.postRemoved(currentUser.id(), id);
        posts.purgeHidden();
    }

    public StoredMedia media(Long id, FeedMediaKind kind) {
        return access.visiblePost(id, currentUser.id())
                .flatMap(kind::of)
                .orElseThrow(() -> new NotFoundException(NOT_FOUND));
    }

    private List<FeedPost> find(Long userId, Set<Long> circle, long before, Instant now, Limit limit) {
        if (userId == null) {
            return posts.findFeed(circle, before, now, limit);
        }
        if (circle.contains(userId)) {
            return posts.findByUserIdAndIdLessThanAndDeletedAtIsNullOrderByIdDesc(userId, before, limit);
        }
        access.activeUser(userId).orElseThrow(() -> new NotFoundException("User not found"));
        return posts.findByUserIdAndVisibilityAndIdLessThanAndDeletedAtIsNullOrderByIdDesc(
                userId, FeedPostVisibility.PUBLIC, before, limit);
    }

    private void addOthers(List<FeedPost> shown, Long me, Map<Long, FeedAuthorDto> authors,
                           Map<Long, RelationDto> relations) {
        Set<Long> others = shown.stream()
                .map(FeedPost::getUserId)
                .filter(id -> !authors.containsKey(id))
                .collect(Collectors.toSet());
        if (others.isEmpty()) {
            return;
        }
        users.findAllById(others).forEach(user -> authors.put(user.getId(), FeedAuthorDto.from(user, flairs)));
        for (FriendRequest request : friendRequests.findBetweenAny(me, others)) {
            Long requester = request.getRequester().getId();
            relations.put(requester.equals(me) ? request.getAddressee().getId() : requester,
                    RelationDto.of(request, me));
        }
    }

    private Map<Long, FeedReactions> reactions(List<FeedPost> shown, Long viewerId) {
        if (shown.isEmpty()) {
            return Map.of();
        }
        List<Long> ids = shown.stream().map(FeedPost::getId).toList();
        Instant now = clock.instant();
        Map<Long, LikeCount> liked = likes.countByPost(ids, viewerId, now).stream()
                .collect(Collectors.toMap(LikeCount::postId, Function.identity()));
        Map<Long, Long> commented = comments.countByPost(ids, now).stream()
                .collect(Collectors.toMap(CommentCount::postId, CommentCount::total));
        Map<Long, FeedReactions> reactions = new HashMap<>();
        for (Long id : ids) {
            LikeCount count = liked.get(id);
            reactions.put(id, new FeedReactions(count == null ? 0 : count.total(),
                    count != null && count.mine() > 0, commented.getOrDefault(id, 0L)));
        }
        return reactions;
    }

    private StudySession postableSession(Long sessionId, Long userId) {
        StudySession session = sessionRepository.findByIdAndUserId(sessionId, userId)
                .orElseThrow(() -> new NotFoundException("Study session not found"));
        if (session.getRoom() != null) {
            throw new BadRequestException("Sessions in a study room can't be posted.");
        }
        if (!FINISHED.contains(session.getStatus())) {
            throw new BadRequestException("Finish this session before you post it.");
        }
        if (session.getCreditedMinutes() <= 0) {
            throw new BadRequestException("This session has no counted study time, so it can't be posted.");
        }
        return session;
    }

    private void requireNewPost(Long sessionId, Long userId) {
        if (posts.existsBySessionId(sessionId)) {
            throw new ConflictException(REPEAT);
        }
        if (posts.countByUserIdAndCreatedAtAfter(userId, clock.instant().minus(Duration.ofDays(1))) >= POSTS_PER_DAY) {
            throw new TooManyRequestsException("You can post " + POSTS_PER_DAY + " times a day. Try again later.");
        }
    }

    private PostRewardDto store(FeedPost post, List<Stored> files, User author) {
        List<String> keys = Stream.of(post.getVideoKey(), post.getPosterKey(), post.getPhotoKey())
                .filter(Objects::nonNull)
                .toList();
        boolean saved = false;
        uploads.reserve(keys);
        try {
            for (Stored file : files) {
                file.put();
            }
            PostRewardDto reward = transactions.execute(status -> {
                jdbc.queryForObject("SELECT pg_advisory_xact_lock(?)", Object.class, post.getUserId());
                requireNewPost(post.getSessionId(), post.getUserId());
                uploads.claim(keys);
                post.setCreatedAt(clock.instant());
                posts.saveAndFlush(post);
                return postRewards.recordPost(author, post.getSessionId()).orElse(null);
            });
            saved = true;
            return reward;
        } catch (IOException e) {
            throw new BadRequestException("That upload could not be read.");
        } finally {
            if (!saved) {
                uploads.discard(keys);
            }
        }
    }

    private static String videoType(MultipartFile video) {
        if (video.getSize() > MAX_VIDEO_BYTES) {
            throw new BadRequestException("Clips must be 25 MB or smaller.");
        }
        try (InputStream in = video.getInputStream()) {
            String type = FeedMediaTypes.video(in.readNBytes(FeedMediaTypes.HEADER_BYTES));
            if (type == null) {
                throw new BadRequestException("That clip isn't an MP4 or WebM video.");
            }
            return type;
        } catch (IOException e) {
            throw new BadRequestException("That clip could not be read.");
        }
    }

    private Processed image(MultipartFile file) {
        if (file.getSize() > AttachmentProcessor.MAX_BYTES) {
            throw new BadRequestException("Photos must be 10 MB or smaller.");
        }
        acquireImageSlot();
        try {
            byte[] bytes = file.getBytes();
            String type = FeedMediaTypes.image(bytes);
            if (type == null) {
                throw new BadRequestException("That photo isn't a JPEG or PNG picture.");
            }
            return images.processBytes(type, bytes, MAX_IMAGE_EDGE);
        } catch (IOException e) {
            throw new BadRequestException("That photo could not be read.");
        } finally {
            imageSlots.release();
        }
    }

    private void acquireImageSlot() {
        try {
            if (imageSlots.tryAcquire(IMAGE_WAIT_SECONDS, TimeUnit.SECONDS)) {
                return;
            }
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
        throw new ServiceUnavailableException("A lot of people are posting right now. Try again in a minute.");
    }

    private static void setSize(FeedPost post, Processed image) {
        post.setWidth(image.width());
        post.setHeight(image.height());
    }

    private static boolean present(MultipartFile file) {
        return file != null && !file.isEmpty();
    }

    private static String newKey(Long userId) {
        return "feed/" + userId + "/" + UUID.randomUUID();
    }

    private interface Stored {
        void put() throws IOException;
    }
}
