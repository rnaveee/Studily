package com.rnave.studily.config;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class SecurityHeadersIntegrationTest {

    private static final Path PAGES = createPages();

    @LocalServerPort
    private int port;

    private final HttpClient client = HttpClient.newBuilder().followRedirects(HttpClient.Redirect.NEVER).build();

    private static Path createPages() {
        try {
            Path dir = Files.createTempDirectory("studily-headers-pages");
            dir.toFile().deleteOnExit();
            Files.writeString(dir.resolve("routes.json"), Files.readString(Path.of("frontend/src/routes.json")));
            Files.writeString(dir.resolve("index.html"), "<html>HOME</html>");
            Files.writeString(dir.resolve("404.html"), "<html>NOTFOUND</html>");
            Files.writeString(dir.resolve("app.html"), "<html><head></head><body>SHELL</body></html>");
            return dir;
        } catch (IOException e) {
            throw new IllegalStateException(e);
        }
    }

    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry registry) {
        registry.add("app.spa.pages", () -> "file:" + PAGES + "/");
    }

    private HttpResponse<String> get(String path) throws Exception {
        HttpRequest request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + path)).GET().build();
        return client.send(request, HttpResponse.BodyHandlers.ofString());
    }

    private static Map<String, String> directives(String policy) {
        Map<String, String> result = new LinkedHashMap<>();
        for (String part : policy.split(";")) {
            String trimmed = part.trim();
            if (trimmed.isEmpty()) {
                continue;
            }
            int space = trimmed.indexOf(' ');
            result.put(space < 0 ? trimmed : trimmed.substring(0, space), space < 0 ? "" : trimmed.substring(space + 1));
        }
        return result;
    }

    private static List<String> sources(Map<String, String> csp, String directive) {
        return Arrays.asList(csp.get(directive).split(" "));
    }

    private Map<String, String> csp(String path) throws Exception {
        return directives(get(path).headers().firstValue("Content-Security-Policy").orElseThrow());
    }

    private Map<String, String> permissions(String path) throws Exception {
        Map<String, String> result = new LinkedHashMap<>();
        for (String part : get(path).headers().firstValue("Permissions-Policy").orElseThrow().split(",")) {
            String[] pair = part.trim().split("=", 2);
            result.put(pair[0], pair[1]);
        }
        return result;
    }

    @Test
    void cameraIsAllowedForOwnOriginOnly() throws Exception {
        assertThat(permissions("/api/public/does-not-exist")).containsEntry("camera", "(self)");
    }

    @Test
    void everythingElseStaysDenied() throws Exception {
        Map<String, String> policy = permissions("/api/public/does-not-exist");
        assertThat(policy).containsOnlyKeys(
                "accelerometer", "camera", "geolocation", "gyroscope", "magnetometer", "microphone", "payment", "usb");
        policy.forEach((feature, allowlist) -> {
            if (!feature.equals("camera")) {
                assertThat(allowlist).as(feature).isEqualTo("()");
            }
        });
        assertThat(policy).containsEntry("microphone", "()")
                .containsEntry("geolocation", "()")
                .containsEntry("payment", "()");
    }

    @Test
    void cameraIsNotOpenedToAnyOrigin() throws Exception {
        String header = get("/").headers().firstValue("Permissions-Policy").orElseThrow();
        assertThat(header).doesNotContain("camera=*").doesNotContain("camera=()").doesNotContain("microphone=(self)");
    }

    @Test
    void cspAllowsBlobAndSelfMedia() throws Exception {
        assertThat(csp("/").get("media-src")).isEqualTo("'self' blob:");
    }

    @Test
    void otherCspDirectivesAreUnchanged() throws Exception {
        Map<String, String> csp = csp("/");
        assertThat(csp).containsOnlyKeys(
                "default-src", "script-src", "style-src", "img-src", "media-src", "connect-src", "base-uri",
                "frame-ancestors");
        assertThat(csp.get("default-src")).isEqualTo("'self'");
        assertThat(csp.get("script-src")).isEqualTo("'self'");
        assertThat(csp.get("style-src")).isEqualTo("'self' 'unsafe-inline'");
        assertThat(csp.get("img-src")).isEqualTo("'self' data: blob: https://badges.studily.ca");
        assertThat(csp.get("connect-src")).isEqualTo(
                "'self' wss: https://*.ingest.sentry.io https://*.ingest.us.sentry.io https://*.ingest.de.sentry.io");
        assertThat(csp.get("base-uri")).isEqualTo("'self'");
        assertThat(csp.get("frame-ancestors")).isEqualTo("'none'");
    }

    @Test
    void cspHasNoWildcardOrUnsafeEval() throws Exception {
        String policy = get("/").headers().firstValue("Content-Security-Policy").orElseThrow();
        assertThat(policy).doesNotContain("unsafe-eval");
        csp("/").forEach((directive, value) -> {
            assertThat(Arrays.asList(value.split(" "))).as(directive).doesNotContain("*", "http:", "https:");
        });
        assertThat(sources(csp("/"), "script-src")).containsExactly("'self'");
        assertThat(sources(csp("/"), "media-src")).containsExactly("'self'", "blob:");
    }

    @Test
    void headersArePresentOnAnApiResponse() throws Exception {
        HttpResponse<String> response = get("/api/donations/config");
        assertThat(response.statusCode()).isEqualTo(200);
        assertThat(response.headers().firstValue("Permissions-Policy").orElseThrow()).contains("camera=(self)");
        assertThat(response.headers().firstValue("Content-Security-Policy").orElseThrow())
                .contains("media-src 'self' blob:");
    }

    @Test
    void headersArePresentOnAnUnauthorizedResponse() throws Exception {
        HttpResponse<String> response = get("/api/study-sessions/current");
        assertThat(response.statusCode()).isEqualTo(401);
        assertThat(response.headers().firstValue("Permissions-Policy").orElseThrow()).contains("camera=(self)");
        assertThat(response.headers().firstValue("Content-Security-Policy").orElseThrow())
                .contains("media-src 'self' blob:").contains("frame-ancestors 'none'");
    }

    @Test
    void headersArePresentOnAnErrorResponse() throws Exception {
        HttpResponse<String> response = get("/api/public/does-not-exist");
        assertThat(response.statusCode()).isEqualTo(404);
        assertThat(response.headers().firstValue("Permissions-Policy").orElseThrow()).contains("camera=(self)");
        assertThat(response.headers().firstValue("Content-Security-Policy").orElseThrow())
                .contains("media-src 'self' blob:");
    }

    @Test
    void headersArePresentOnAnAppPage() throws Exception {
        for (String path : new String[]{"/", "/courses/42", "/made-up"}) {
            HttpResponse<String> response = get(path);
            assertThat(response.headers().firstValue("Permissions-Policy").orElseThrow()).as(path)
                    .contains("camera=(self)");
            assertThat(response.headers().firstValue("Content-Security-Policy").orElseThrow()).as(path)
                    .contains("media-src 'self' blob:");
        }
    }

    @Test
    void policiesAreIdenticalAcrossResponseKinds() throws Exception {
        String csp = get("/").headers().firstValue("Content-Security-Policy").orElseThrow();
        String permissions = get("/").headers().firstValue("Permissions-Policy").orElseThrow();
        for (String path : new String[]{"/api/donations/config", "/api/study-sessions/current", "/api/public/nope", "/made-up"}) {
            HttpResponse<String> response = get(path);
            assertThat(response.headers().firstValue("Content-Security-Policy").orElseThrow()).as(path).isEqualTo(csp);
            assertThat(response.headers().firstValue("Permissions-Policy").orElseThrow()).as(path).isEqualTo(permissions);
        }
    }
}
