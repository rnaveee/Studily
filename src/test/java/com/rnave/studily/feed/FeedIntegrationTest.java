package com.rnave.studily.feed;

import com.rnave.studily.config.JwtService;
import com.rnave.studily.feed.FeedDtos.FeedPostDto;
import com.rnave.studily.friend.FriendRequest;
import com.rnave.studily.friend.FriendRequestRepository;
import com.rnave.studily.friend.FriendRequestStatus;
import com.rnave.studily.notification.NotificationRepository;
import com.rnave.studily.push.WebPushSender;
import com.rnave.studily.filebank.StorageJanitor;
import com.rnave.studily.filebank.StorageSweeps;
import com.rnave.studily.studyroom.StudyRoom;
import com.rnave.studily.studyroom.StudyRoomRepository;
import com.rnave.studily.studysession.StudySession;
import com.rnave.studily.studysession.StudySessionMode;
import com.rnave.studily.studysession.StudySessionRepository;
import com.rnave.studily.studysession.StudySessionStatus;
import com.rnave.studily.user.User;
import com.rnave.studily.user.UserRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.web.multipart.MultipartFile;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Import(FeedTestConfig.class)
abstract class FeedIntegrationTest {

    static final Instant T0 = Instant.parse("2026-12-15T17:00:00Z");

    @MockitoBean
    FeedJanitor scheduledFeedJanitor;

    @MockitoBean
    StorageJanitor scheduledStorageJanitor;

    @MockitoBean
    WebPushSender webPushSender;

    @Autowired
    MutableClock clock;

    @Autowired
    FakeStorage storage;

    @Autowired
    JdbcTemplate jdbc;

    @Autowired
    JwtService jwtService;

    @Autowired
    FeedService feed;

    @Autowired
    FeedReactionService reactions;

    @Autowired
    FeedPostRepository posts;

    @Autowired
    FeedLikeRepository likes;

    @Autowired
    FeedCommentRepository comments;

    @Autowired
    UserRepository userRepository;

    @Autowired
    FriendRequestRepository friendRequestRepository;

    @Autowired
    StudySessionRepository sessionRepository;

    @Autowired
    StudyRoomRepository roomRepository;

    @Autowired
    NotificationRepository notificationRepository;

    final List<User> users = new ArrayList<>();
    final List<StudyRoom> rooms = new ArrayList<>();

    @BeforeEach
    void resetState() {
        clock.set(T0);
        storage.reset();
    }

    @AfterEach
    void cleanUp() {
        SecurityContextHolder.clearContext();
        jdbc.update("DELETE FROM reports WHERE kind IN ('POST', 'COMMENT')");
        jdbc.update("DELETE FROM feed_posts");
        jdbc.update("DELETE FROM storage_trash");
        for (User user : users) {
            userRepository.findById(user.getId()).ifPresent(userRepository::delete);
        }
        users.clear();
        for (StudyRoom room : rooms) {
            roomRepository.deleteById(room.getId());
        }
        rooms.clear();
    }

    User newUser(String prefix) {
        String tag = UUID.randomUUID().toString().substring(0, 8);
        User user = new User();
        user.setEmail(prefix + "-" + tag + "@example.test");
        user.setUsername(prefix + tag);
        user.setName(prefix + " " + tag);
        user.setPasswordHash("x");
        user.setEmailVerified(true);
        user.setTimezone("UTC");
        User saved = userRepository.save(user);
        users.add(saved);
        return saved;
    }

    User friendOf(User user) {
        User friend = newUser("friend");
        befriend(user, friend);
        return friend;
    }

    FriendRequest befriend(User requester, User addressee) {
        return request(requester, addressee, FriendRequestStatus.ACCEPTED);
    }

    FriendRequest request(User requester, User addressee, FriendRequestStatus status) {
        FriendRequest request = new FriendRequest();
        request.setRequester(requester);
        request.setAddressee(addressee);
        request.setStatus(status);
        return friendRequestRepository.save(request);
    }

    void as(User user) {
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(user.getId(), null, List.of()));
    }

    String tokenFor(User user) {
        return jwtService.generateToken(user.getId(), user.getTokenVersion());
    }

    StudySession endedSession(User user, int minutes) {
        return session(user, StudySessionStatus.ENDED, minutes, null);
    }

    StudySession session(User user, StudySessionStatus status, int minutes, StudyRoom room) {
        StudySession session = new StudySession();
        session.setUser(user);
        session.setRoom(room);
        session.setMode(StudySessionMode.POMODORO);
        session.setPlannedBlocks(2);
        session.setBlockMinutes(25);
        session.setBreakMinutes(5);
        session.setPlannedMinutes(50);
        session.setStatus(status);
        session.setStartedAt(T0.minusSeconds(7200));
        session.setEndedAt(status == StudySessionStatus.ACTIVE ? null : T0.minusSeconds(3600));
        session.setLocalDate(LocalDate.of(2026, 12, 15));
        session.setCreditedMinutes(minutes);
        return sessionRepository.save(session);
    }

    StudyRoom room() {
        StudyRoom room = new StudyRoom();
        room.setCode(UUID.randomUUID().toString().substring(0, 8).toUpperCase());
        room.setMode(StudySessionMode.POMODORO);
        room.setPlannedBlocks(2);
        room.setCreatedAt(T0);
        room.setLastActiveAt(T0);
        StudyRoom saved = roomRepository.save(room);
        rooms.add(saved);
        return saved;
    }

    FeedPostDto postPhoto(User author) {
        as(author);
        return feed.create(endedSession(author, 30).getId(), FeedPostVisibility.FRIENDS, null, null, photo()).post();
    }

    FeedPostDto postVideo(User author) {
        as(author);
        return feed.create(endedSession(author, 30).getId(), FeedPostVisibility.FRIENDS, video(), poster(), null).post();
    }

    FeedPostDto postPublic(User author) {
        as(author);
        return feed.create(endedSession(author, 30).getId(), FeedPostVisibility.PUBLIC, video(), poster(), null).post();
    }

    FeedPost stored(Long id) {
        return posts.findById(id).orElseThrow();
    }

    void sweepStorage() {
        StorageSweeps.run(jdbc, storage);
    }

    int trashCount() {
        return jdbc.queryForObject("SELECT count(*) FROM storage_trash", Integer.class);
    }

    boolean trashed(String key) {
        return jdbc.queryForObject("SELECT count(*) FROM storage_trash WHERE storage_key = ?", Integer.class, key) > 0;
    }

    int notificationCount(User user) {
        return notificationRepository.findAll().stream().filter(n -> n.getUser().getId().equals(user.getId())).toList().size();
    }

    static MultipartFile video() {
        return new MockMultipartFile("video", "clip.mp4", "video/mp4", mp4());
    }

    static MultipartFile poster() {
        return new MockMultipartFile("poster", "poster.jpg", "image/jpeg", jpeg(64, 48));
    }

    static MultipartFile photo() {
        return new MockMultipartFile("photo", "photo.jpg", "image/jpeg", jpeg(64, 48));
    }

    static byte[] mp4() {
        byte[] body = new byte[4096];
        byte[] head = {0, 0, 0, 0x20, 'f', 't', 'y', 'p', 'i', 's', 'o', 'm'};
        System.arraycopy(head, 0, body, 0, head.length);
        return body;
    }

    static byte[] webm() {
        byte[] body = new byte[2048];
        byte[] head = {0x1A, 0x45, (byte) 0xDF, (byte) 0xA3, (byte) 0x9F, 0x42, (byte) 0x82, (byte) 0x84,
                'w', 'e', 'b', 'm'};
        System.arraycopy(head, 0, body, 0, head.length);
        return body;
    }

    static byte[] jpeg(int width, int height) {
        return encode(width, height, "jpg", BufferedImage.TYPE_INT_RGB);
    }

    static byte[] png(int width, int height) {
        return encode(width, height, "png", BufferedImage.TYPE_INT_ARGB);
    }

    static byte[] encode(int width, int height, String format, int type) {
        BufferedImage image = new BufferedImage(width, height, type);
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        try {
            ImageIO.write(image, format, out);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
        return out.toByteArray();
    }

    static byte[] jpegWithGps(String marker) {
        byte[] plain = jpeg(40, 30);
        byte[] payload = ("Exif\0\0" + marker).getBytes(StandardCharsets.ISO_8859_1);
        int length = payload.length + 2;
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        out.write(plain, 0, 2);
        out.write(0xFF);
        out.write(0xE1);
        out.write(length >> 8);
        out.write(length & 0xFF);
        out.writeBytes(payload);
        out.write(plain, 2, plain.length - 2);
        return out.toByteArray();
    }

    static boolean contains(byte[] data, String text) {
        return new String(data, StandardCharsets.ISO_8859_1).contains(text);
    }
}
