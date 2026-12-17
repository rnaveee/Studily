package com.rnave.studily.feed;

import com.rnave.studily.admin.AdminSessionService;
import com.rnave.studily.feed.FeedDtos.FeedPostDto;
import com.rnave.studily.moderation.ReportController.CreateReportRequest;
import com.rnave.studily.moderation.ReportKind;
import com.rnave.studily.moderation.ReportReason;
import com.rnave.studily.moderation.ReportRepository;
import com.rnave.studily.moderation.ReportService;
import com.rnave.studily.moderation.ReportStatus;
import com.rnave.studily.studysession.StudySession;
import com.rnave.studily.user.User;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

import java.io.ByteArrayOutputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

class FeedHttpIntegrationTest extends FeedIntegrationTest {

    private static final String ADMIN_NAME = "feedhttpadmin";

    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry registry) {
        registry.add("app.admin.username", () -> ADMIN_NAME);
    }

    @LocalServerPort
    int port;

    @Autowired
    AdminSessionService adminSessions;

    @Autowired
    ReportService reportService;

    @Autowired
    ReportRepository reportRepository;

    private final HttpClient client = HttpClient.newHttpClient();

    private HttpResponse<byte[]> send(String method, String path, String token, Map<String, String> headers,
                                      HttpRequest.BodyPublisher body, String contentType) throws Exception {
        HttpRequest.Builder request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + path))
                .method(method, body);
        if (token != null) {
            request.header("Authorization", "Bearer " + token);
        }
        if (contentType != null) {
            request.header("Content-Type", contentType);
        }
        headers.forEach(request::header);
        return client.send(request.build(), HttpResponse.BodyHandlers.ofByteArray());
    }

    private HttpResponse<byte[]> get(String path, User user) throws Exception {
        return send("GET", path, user == null ? null : tokenFor(user), Map.of(),
                HttpRequest.BodyPublishers.noBody(), null);
    }

    private HttpResponse<byte[]> call(String method, String path, User user) throws Exception {
        return send(method, path, user == null ? null : tokenFor(user), Map.of(),
                HttpRequest.BodyPublishers.noBody(), null);
    }

    private HttpResponse<byte[]> json(String method, String path, User user, String body) throws Exception {
        return send(method, path, tokenFor(user), Map.of(),
                HttpRequest.BodyPublishers.ofString(body), "application/json");
    }

    private HttpResponse<byte[]> upload(User user, Long sessionId, Map<String, FilePart> parts) throws Exception {
        String boundary = "----feed" + UUID.randomUUID();
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        out.writeBytes(("--" + boundary + "\r\nContent-Disposition: form-data; name=\"sessionId\"\r\n\r\n"
                + sessionId + "\r\n").getBytes(StandardCharsets.UTF_8));
        for (var part : parts.entrySet()) {
            out.writeBytes(("--" + boundary + "\r\nContent-Disposition: form-data; name=\"" + part.getKey()
                    + "\"; filename=\"f\"\r\nContent-Type: " + part.getValue().type() + "\r\n\r\n")
                    .getBytes(StandardCharsets.UTF_8));
            out.writeBytes(part.getValue().bytes());
            out.writeBytes("\r\n".getBytes(StandardCharsets.UTF_8));
        }
        out.writeBytes(("--" + boundary + "--\r\n").getBytes(StandardCharsets.UTF_8));
        return send("POST", "/api/feed/posts", tokenFor(user), Map.of(),
                HttpRequest.BodyPublishers.ofByteArray(out.toByteArray()), "multipart/form-data; boundary=" + boundary);
    }

    private static Map<String, FilePart> parts(String name, String type, byte[] bytes) {
        Map<String, FilePart> parts = new LinkedHashMap<>();
        parts.put(name, new FilePart(type, bytes));
        return parts;
    }

    private record FilePart(String type, byte[] bytes) {
    }

    private static String body(HttpResponse<byte[]> response) {
        return new String(response.body(), StandardCharsets.UTF_8);
    }

    private List<String[]> everyEndpoint(Long postId, Long commentId) {
        return List.of(
                new String[]{"GET", "/api/feed/posts"},
                new String[]{"GET", "/api/feed/posts/" + postId},
                new String[]{"GET", "/api/feed/posts/" + postId + "/video"},
                new String[]{"GET", "/api/feed/posts/" + postId + "/poster"},
                new String[]{"GET", "/api/feed/posts/" + postId + "/photo"},
                new String[]{"PUT", "/api/feed/posts/" + postId + "/like"},
                new String[]{"DELETE", "/api/feed/posts/" + postId + "/like"},
                new String[]{"GET", "/api/feed/posts/" + postId + "/comments"},
                new String[]{"DELETE", "/api/feed/posts/" + postId + "/comments/" + commentId},
                new String[]{"DELETE", "/api/feed/posts/" + postId});
    }

    @Test
    void guestsAreRefusedOnEveryFeedEndpoint() throws Exception {
        User author = newUser("author");
        FeedPostDto post = postVideo(author);

        for (String[] endpoint : everyEndpoint(post.id(), 1L)) {
            HttpResponse<byte[]> response = call(endpoint[0], endpoint[1], null);
            assertThat(response.statusCode()).as(endpoint[0] + " " + endpoint[1]).isEqualTo(401);
            assertThat(response.body()).as("no media leaked").hasSizeLessThan(1000);
        }
        assertThat(json("POST", "/api/feed/posts/" + post.id() + "/comments", author, "{\"content\":\"x\"}")
                .statusCode()).isEqualTo(201);
        HttpResponse<byte[]> guestComment = send("POST", "/api/feed/posts/" + post.id() + "/comments", null, Map.of(),
                HttpRequest.BodyPublishers.ofString("{\"content\":\"x\"}"), "application/json");
        HttpResponse<byte[]> guestUpload = send("POST", "/api/feed/posts", null, Map.of(),
                HttpRequest.BodyPublishers.ofString("x"), "multipart/form-data; boundary=x");
        assertThat(guestComment.statusCode()).isEqualTo(401);
        assertThat(guestUpload.statusCode()).isEqualTo(401);
        assertThat(comments.count()).isEqualTo(1);
    }

    @Test
    void unverifiedUsersAreRefusedOnEveryFeedEndpointEvenForAFriendsPost() throws Exception {
        User author = newUser("author");
        User unverified = friendOf(author);
        unverified.setEmailVerified(false);
        userRepository.save(unverified);
        FeedPostDto post = postVideo(author);

        for (String[] endpoint : everyEndpoint(post.id(), 1L)) {
            HttpResponse<byte[]> response = call(endpoint[0], endpoint[1], unverified);
            assertThat(response.statusCode()).as(endpoint[0] + " " + endpoint[1]).isEqualTo(403);
            assertThat(body(response)).contains("EMAIL_UNVERIFIED");
        }
        HttpResponse<byte[]> comment = json("POST", "/api/feed/posts/" + post.id() + "/comments", unverified,
                "{\"content\":\"hi\"}");
        HttpResponse<byte[]> posting = upload(unverified, endedSession(unverified, 20).getId(),
                parts("photo", "image/jpeg", jpeg(10, 10)));
        assertThat(comment.statusCode()).isEqualTo(403);
        assertThat(posting.statusCode()).isEqualTo(403);
        assertThat(comments.count()).isZero();
        assertThat(posts.count()).isEqualTo(1);
    }

    @Test
    void anUploadCanPickWhoSeesItAndLeavingItOutMeansFriendsOnly() throws Exception {
        User author = newUser("author");
        Map<String, FilePart> photo = parts("photo", "image/jpeg", jpeg(10, 10));

        HttpResponse<byte[]> open = send("POST", "/api/feed/posts?visibility=PUBLIC&sessionId="
                        + endedSession(author, 20).getId(), tokenFor(author), Map.of(),
                HttpRequest.BodyPublishers.ofString("--b\r\nContent-Disposition: form-data; name=\"photo\"; "
                        + "filename=\"f\"\r\nContent-Type: image/jpeg\r\n\r\n"
                        + new String(jpeg(10, 10), StandardCharsets.ISO_8859_1) + "\r\n--b--\r\n",
                        StandardCharsets.ISO_8859_1), "multipart/form-data; boundary=b");
        HttpResponse<byte[]> unset = upload(author, endedSession(author, 20).getId(), photo);

        assertThat(open.statusCode()).isEqualTo(201);
        assertThat(body(open)).contains("\"visibility\":\"PUBLIC\"");
        assertThat(unset.statusCode()).isEqualTo(201);
        assertThat(body(unset)).contains("\"visibility\":\"FRIENDS\"");
    }

    @Test
    void changingWhoSeesAPostNeedsAVerifiedAuthorAndARealChoice() throws Exception {
        User author = newUser("author");
        User friend = friendOf(author);
        User unverified = newUser("unverified");
        unverified.setEmailVerified(false);
        userRepository.save(unverified);
        FeedPostDto post = postVideo(author);
        String path = "/api/feed/posts/" + post.id() + "/visibility";
        String open = "{\"visibility\":\"PUBLIC\"}";

        assertThat(send("PUT", path, null, Map.of(), HttpRequest.BodyPublishers.ofString(open), "application/json")
                .statusCode()).isEqualTo(401);
        assertThat(json("PUT", path, unverified, open).statusCode()).isEqualTo(403);
        assertThat(json("PUT", path, friend, open).statusCode()).isEqualTo(404);
        assertThat(json("PUT", path, author, "{}").statusCode()).isEqualTo(400);
        assertThat(json("PUT", path, author, "{\"visibility\":\"EVERYONE\"}").statusCode()).isEqualTo(400);
        assertThat(stored(post.id()).getVisibility()).isEqualTo(FeedPostVisibility.FRIENDS);

        HttpResponse<byte[]> changed = json("PUT", path, author, open);
        assertThat(changed.statusCode()).isEqualTo(200);
        assertThat(body(changed)).contains("\"visibility\":\"PUBLIC\"");
    }

    @Test
    void suspendedViewersAreRefusedEvenForAFriendsPost() throws Exception {
        User author = newUser("author");
        User friend = friendOf(author);
        FeedPostDto post = postVideo(author);
        friend.setSuspendedUntil(T0.plusSeconds(3600));
        userRepository.save(friend);

        assertThat(get("/api/feed/posts", friend).statusCode()).isEqualTo(403);
        assertThat(get("/api/feed/posts/" + post.id() + "/video", friend).statusCode()).isEqualTo(403);
        assertThat(call("PUT", "/api/feed/posts/" + post.id() + "/like", friend).statusCode()).isEqualTo(403);
        assertThat(likes.count()).isZero();
    }

    @Test
    void mediaForAFriendCarriesPrivateNoSniffAndTheStoredType() throws Exception {
        User author = newUser("author");
        User friend = friendOf(author);
        FeedPostDto post = postVideo(author);

        for (String kind : List.of("video", "poster")) {
            HttpResponse<byte[]> response = get("/api/feed/posts/" + post.id() + "/" + kind, friend);
            assertThat(response.statusCode()).isEqualTo(200);
            String expected = kind.equals("video") ? "video/mp4" : "image/jpeg";
            assertThat(response.headers().firstValue("Content-Type")).hasValue(expected);
            assertThat(response.headers().firstValue("X-Content-Type-Options")).hasValue("nosniff");
            assertThat(response.headers().firstValue("Content-Disposition")).hasValue("inline");
            String cache = response.headers().firstValue("Cache-Control").orElse("");
            assertThat(cache).contains("private").doesNotContain("public").doesNotContain("max-age=");
            assertThat(response.headers().firstValue("ETag")).isPresent();
            assertThat(response.headers().firstValue("Content-Length")).hasValue(String.valueOf(response.body().length));
        }
        assertThat(get("/api/feed/posts/" + post.id() + "/video", friend).body()).hasSize(mp4().length);
    }

    @Test
    void aPhotoIsServedAsImageJpegAndAWebmAsWebm() throws Exception {
        User author = newUser("author");
        as(author);
        FeedPostDto photo = feed.create(endedSession(author, 20).getId(), FeedPostVisibility.FRIENDS, null, null, photo()).post();
        FeedPostDto clip = feed.create(endedSession(author, 20).getId(), FeedPostVisibility.FRIENDS,
                new org.springframework.mock.web.MockMultipartFile("video", "c.webm", "video/webm", webm()), null, null).post();

        HttpResponse<byte[]> picture = get("/api/feed/posts/" + photo.id() + "/photo", author);
        HttpResponse<byte[]> webm = get("/api/feed/posts/" + clip.id() + "/video", author);

        assertThat(picture.headers().firstValue("Content-Type")).hasValue("image/jpeg");
        assertThat(picture.headers().firstValue("X-Content-Type-Options")).hasValue("nosniff");
        assertThat(webm.headers().firstValue("Content-Type")).hasValue("video/webm");
        assertThat(get("/api/feed/posts/" + photo.id() + "/video", author).statusCode()).isEqualTo(404);
    }

    @Test
    void conditionalRequestsAnswerNotModifiedOnlyToPeopleWhoMayStillSeeThePost() throws Exception {
        User author = newUser("author");
        User friend = friendOf(author);
        User stranger = newUser("stranger");
        FeedPostDto post = postVideo(author);
        String path = "/api/feed/posts/" + post.id() + "/poster";
        String etag = get(path, friend).headers().firstValue("ETag").orElseThrow();

        HttpResponse<byte[]> friendRepeat = send("GET", path, tokenFor(friend), Map.of("If-None-Match", etag),
                HttpRequest.BodyPublishers.noBody(), null);
        HttpResponse<byte[]> strangerGuess = send("GET", path, tokenFor(stranger), Map.of("If-None-Match", etag),
                HttpRequest.BodyPublishers.noBody(), null);

        assertThat(friendRepeat.statusCode()).isEqualTo(304);
        assertThat(strangerGuess.statusCode()).isEqualTo(404);
    }

    @Test
    void rangeRequestsAreNotSupportedSoTheWholeFileComesBackAndNothingBreaks() throws Exception {
        User author = newUser("author");
        User friend = friendOf(author);
        FeedPostDto post = postVideo(author);

        HttpResponse<byte[]> response = send("GET", "/api/feed/posts/" + post.id() + "/video", tokenFor(friend),
                Map.of("Range", "bytes=0-99"), HttpRequest.BodyPublishers.noBody(), null);

        assertThat(response.statusCode()).isEqualTo(200);
        assertThat(response.body()).hasSize(mp4().length);
        assertThat(response.headers().firstValue("Content-Range")).isEmpty();
        assertThat(response.headers().firstValue("Accept-Ranges")).isEmpty();
        assertThat(response.headers().firstValue("Content-Length")).hasValue(String.valueOf(mp4().length));
    }

    @Test
    void rangeRequestsDoNotBypassTheFriendCheck() throws Exception {
        User author = newUser("author");
        User stranger = newUser("stranger");
        FeedPostDto post = postVideo(author);

        HttpResponse<byte[]> response = send("GET", "/api/feed/posts/" + post.id() + "/video", tokenFor(stranger),
                Map.of("Range", "bytes=0-99"), HttpRequest.BodyPublishers.noBody(), null);

        assertThat(response.statusCode()).isEqualTo(404);
        assertThat(response.body()).hasSizeLessThan(500);
    }

    @Test
    void strangersAndExFriendsGetNotFoundWithNoMediaOnEveryEndpoint() throws Exception {
        User author = newUser("author");
        User stranger = newUser("stranger");
        FeedPostDto post = postVideo(author);

        for (String[] endpoint : everyEndpoint(post.id(), 1L)) {
            if (endpoint[1].equals("/api/feed/posts")) {
                continue;
            }
            HttpResponse<byte[]> response = call(endpoint[0], endpoint[1], stranger);
            assertThat(response.statusCode()).as(endpoint[0] + " " + endpoint[1]).isEqualTo(404);
            assertThat(response.headers().firstValue("Content-Type").orElse("")).doesNotStartWith("video/")
                    .doesNotStartWith("image/");
        }
        assertThat(json("POST", "/api/feed/posts/" + post.id() + "/comments", stranger, "{\"content\":\"hi\"}")
                .statusCode()).isEqualTo(404);
        assertThat(comments.count()).isZero();
        assertThat(posts.findById(post.id())).isPresent();
        assertThat(body(get("/api/feed/posts", stranger))).contains("\"items\":[]");
    }

    @Test
    void commentsAreValidatedForBlankLengthAndMissingBody() throws Exception {
        User author = newUser("author");
        User friend = friendOf(author);
        FeedPostDto post = postVideo(author);
        String path = "/api/feed/posts/" + post.id() + "/comments";

        assertThat(json("POST", path, friend, "{\"content\":\"\"}").statusCode()).isEqualTo(400);
        assertThat(json("POST", path, friend, "{\"content\":\"   \\n\\t \"}").statusCode()).isEqualTo(400);
        assertThat(json("POST", path, friend, "{\"content\":null}").statusCode()).isEqualTo(400);
        assertThat(json("POST", path, friend, "{}").statusCode()).isEqualTo(400);
        assertThat(json("POST", path, friend, "{\"content\":\"" + "a".repeat(501) + "\"}").statusCode()).isEqualTo(400);
        assertThat(json("POST", path, friend, "not json").statusCode()).isEqualTo(400);
        assertThat(comments.count()).isZero();
        assertThat(json("POST", path, friend, "{\"content\":\"" + "a".repeat(500) + "\"}").statusCode()).isEqualTo(201);
        assertThat(json("POST", path, friend, "{\"content\":\"  hi  \"}").statusCode()).isEqualTo(201);
        assertThat(comments.count()).isEqualTo(2);
    }

    @Test
    void theEleventhCommentInAMinuteGetsTooManyRequests() throws Exception {
        User author = newUser("author");
        User friend = friendOf(author);
        FeedPostDto post = postVideo(author);
        String path = "/api/feed/posts/" + post.id() + "/comments";
        for (int i = 0; i < FeedReactionService.COMMENTS_PER_MINUTE; i++) {
            assertThat(json("POST", path, friend, "{\"content\":\"c" + i + "\"}").statusCode()).isEqualTo(201);
        }

        assertThat(json("POST", path, friend, "{\"content\":\"more\"}").statusCode()).isEqualTo(429);
        assertThat(comments.count()).isEqualTo(FeedReactionService.COMMENTS_PER_MINUTE);
    }

    @Test
    void likeAndUnlikeOverHttpAreIdempotent() throws Exception {
        User author = newUser("author");
        User friend = friendOf(author);
        FeedPostDto post = postVideo(author);
        String path = "/api/feed/posts/" + post.id() + "/like";

        assertThat(body(call("PUT", path, friend))).contains("\"likeCount\":1").contains("\"liked\":true");
        assertThat(body(call("PUT", path, friend))).contains("\"likeCount\":1");
        assertThat(body(call("DELETE", path, friend))).contains("\"likeCount\":0").contains("\"liked\":false");
        assertThat(body(call("DELETE", path, friend))).contains("\"likeCount\":0");
    }

    @Test
    void postingOverHttpCreatesThePostAndAFriendSeesItInTheirFeed() throws Exception {
        User author = newUser("author");
        User friend = friendOf(author);
        StudySession session = endedSession(author, 33);

        HttpResponse<byte[]> created = upload(author, session.getId(), parts("photo", "image/jpeg", jpeg(40, 30)));

        assertThat(created.statusCode()).isEqualTo(201);
        assertThat(body(created)).contains("\"studiedMinutes\":33").contains("\"hasPhoto\":true")
                .contains("\"mine\":true");
        assertThat(body(get("/api/feed/posts", friend))).contains("\"studiedMinutes\":33").contains("\"mine\":false");
    }

    @Test
    void postingOverHttpRefusesRepeatsForeignSessionsDisguisedFilesAndEmptyPosts() throws Exception {
        User author = newUser("author");
        User friend = friendOf(author);
        StudySession session = endedSession(author, 33);
        assertThat(upload(author, session.getId(), parts("photo", "image/jpeg", jpeg(40, 30))).statusCode())
                .isEqualTo(201);

        assertThat(upload(author, session.getId(), parts("photo", "image/jpeg", jpeg(40, 30))).statusCode())
                .isEqualTo(409);
        assertThat(upload(friend, session.getId(), parts("photo", "image/jpeg", jpeg(40, 30))).statusCode())
                .isEqualTo(404);
        assertThat(upload(author, endedSession(author, 10).getId(),
                parts("video", "video/mp4", "<html><script>x</script></html>".getBytes(StandardCharsets.UTF_8)))
                .statusCode()).isEqualTo(400);
        assertThat(upload(author, endedSession(author, 10).getId(), parts("poster", "image/jpeg", jpeg(10, 10)))
                .statusCode()).isEqualTo(400);
        assertThat(posts.count()).isEqualTo(1);
    }

    @Test
    void aUserCanOnlyStartTwentyUploadsAnHourAndTheNextOneIsTooManyRequests() throws Exception {
        User author = newUser("author");
        StudySession session = endedSession(author, 10);
        for (int i = 0; i < FeedUploadFilter.ATTEMPTS_PER_HOUR; i++) {
            assertThat(upload(author, session.getId(), parts("poster", "image/jpeg", jpeg(10, 10))).statusCode())
                    .isEqualTo(400);
        }

        HttpResponse<byte[]> blocked = upload(author, session.getId(), parts("photo", "image/jpeg", jpeg(10, 10)));

        assertThat(blocked.statusCode()).isEqualTo(429);
        assertThat(posts.count()).isZero();
        User other = newUser("other");
        assertThat(upload(other, endedSession(other, 10).getId(), parts("photo", "image/jpeg", jpeg(10, 10)))
                .statusCode()).isEqualTo(201);
    }

    @Test
    void adminRoutesForReportedPostsAreNotFoundForEveryoneButTheAdmin() throws Exception {
        User author = newUser("author");
        User friend = friendOf(author);
        FeedPostDto post = postVideo(author);
        as(friend);
        reportService.create(new CreateReportRequest(ReportKind.POST, null, null, post.id(), null, ReportReason.SPAM, null));
        Long reportId = reportRepository.findAll().stream().filter(r -> post.id().equals(r.getPostId()))
                .findFirst().orElseThrow().getId();

        for (User user : List.of(author, friend, newUser("stranger"))) {
            assertThat(call("DELETE", "/api/admin/reports/" + reportId + "/post", user).statusCode()).isEqualTo(404);
            assertThat(call("GET", "/api/admin/reports/" + reportId + "/post/video", user).statusCode()).isEqualTo(404);
            assertThat(call("GET", "/api/admin/reports/deleted-accounts", user).statusCode()).isEqualTo(404);
        }
        assertThat(call("DELETE", "/api/admin/reports/" + reportId + "/post", null).statusCode()).isEqualTo(404);
        assertThat(posts.findById(post.id())).isPresent();
        assertThat(reportRepository.findById(reportId).orElseThrow().getStatus()).isEqualTo(ReportStatus.OPEN);
    }

    @Test
    void aCommentReportGoesInOverHttpAndOnlyAnUnlockedAdminCanRemoveTheComment() throws Exception {
        User author = newUser("author");
        User friend = friendOf(author);
        User admin = newUser("admin");
        admin.setUsername(ADMIN_NAME);
        userRepository.save(admin);
        FeedPostDto post = postVideo(author);
        as(friend);
        Long commentId = reactions.comment(post.id(), "mean words").id();

        HttpResponse<byte[]> reported = send("POST", "/api/reports", tokenFor(author), Map.of(),
                HttpRequest.BodyPublishers.ofString(
                        "{\"kind\":\"COMMENT\",\"commentId\":" + commentId + ",\"reason\":\"HARASSMENT\"}"),
                "application/json");

        assertThat(reported.statusCode()).isEqualTo(204);
        Long reportId = reportRepository.findByCommentIdAndStatus(commentId, ReportStatus.OPEN).get(0).getId();
        String path = "/api/admin/reports/" + reportId + "/comment";
        for (User user : List.of(author, friend)) {
            assertThat(call("DELETE", path, user).statusCode()).isEqualTo(404);
        }
        assertThat(call("DELETE", path, null).statusCode()).isEqualTo(404);
        assertThat(call("DELETE", path, admin).statusCode()).isEqualTo(401);
        assertThat(comments.findById(commentId)).isPresent();

        HttpResponse<byte[]> removed = send("DELETE", path, tokenFor(admin),
                Map.of("X-Admin-Token", adminSessions.issue(admin).token()), HttpRequest.BodyPublishers.noBody(), null);

        assertThat(removed.statusCode()).isEqualTo(204);
        assertThat(comments.findById(commentId)).isEmpty();
        assertThat(posts.findById(post.id())).isPresent();
        assertThat(reportRepository.findById(reportId).orElseThrow().getStatus()).isEqualTo(ReportStatus.ACTIONED);
    }

    @Test
    void anAdminNeedsTheUnlockedSessionAndThenCanViewAndRemoveAReportedPost() throws Exception {
        User author = newUser("author");
        User friend = friendOf(author);
        User admin = newUser("admin");
        admin.setUsername(ADMIN_NAME);
        userRepository.save(admin);
        FeedPostDto post = postVideo(author);
        List<String> keys = List.of(stored(post.id()).getVideoKey(), stored(post.id()).getPosterKey());
        as(friend);
        reportService.create(new CreateReportRequest(ReportKind.POST, null, null, post.id(), null, ReportReason.SPAM, null));
        Long reportId = reportRepository.findAll().stream().filter(r -> post.id().equals(r.getPostId()))
                .findFirst().orElseThrow().getId();
        String unlocked = adminSessions.issue(admin).token();
        String video = "/api/admin/reports/" + reportId + "/post/video";

        assertThat(call("GET", video, admin).statusCode()).isEqualTo(401);
        HttpResponse<byte[]> media = send("GET", video, tokenFor(admin), Map.of("X-Admin-Token", unlocked),
                HttpRequest.BodyPublishers.noBody(), null);
        assertThat(media.statusCode()).isEqualTo(200);
        assertThat(media.headers().firstValue("Content-Type")).hasValue("video/mp4");
        assertThat(media.headers().firstValue("X-Content-Type-Options")).hasValue("nosniff");
        assertThat(media.headers().firstValue("Cache-Control").orElse("")).contains("private");

        HttpResponse<byte[]> removed = send("DELETE", "/api/admin/reports/" + reportId + "/post", tokenFor(admin),
                Map.of("X-Admin-Token", unlocked), HttpRequest.BodyPublishers.noBody(), null);

        assertThat(removed.statusCode()).isEqualTo(204);
        assertThat(posts.findById(post.id())).isEmpty();
        assertThat(reportRepository.findById(reportId).orElseThrow().getStatus()).isEqualTo(ReportStatus.ACTIONED);
        sweepStorage();
        assertThat(keys).noneMatch(storage::has);
        assertThat(get("/api/feed/posts/" + post.id(), friend).statusCode()).isEqualTo(404);
    }
}
