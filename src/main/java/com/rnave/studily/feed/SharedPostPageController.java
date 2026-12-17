package com.rnave.studily.feed;

import com.rnave.studily.config.SpaPages;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.ResponseBody;

import java.nio.charset.StandardCharsets;
import java.util.Locale;

@Controller
public class SharedPostPageController {

    private final FeedShareService shareService;
    private final SpaPages spaPages;

    public SharedPostPageController(FeedShareService shareService, SpaPages spaPages) {
        this.shareService = shareService;
        this.spaPages = spaPages;
    }

    @GetMapping(value = "/share/{token}", produces = MediaType.TEXT_HTML_VALUE)
    @ResponseBody
    public ResponseEntity<String> page(@PathVariable String token) {
        String html = spaPages.shell().orElse(null);
        if (html == null) {
            return ResponseEntity.notFound().build();
        }
        String body = shareService.preview(token)
                .map(post -> SharedPostMeta.render(html, post, spaPages.baseUrl() + "/share/" + token,
                        imageUrl(token, post)))
                .orElse(html);
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noCache())
                .contentType(new MediaType(MediaType.TEXT_HTML, StandardCharsets.UTF_8))
                .body(body);
    }

    private String imageUrl(String token, SharedPostPreview post) {
        return post.image() == null ? null
                : spaPages.baseUrl() + "/api/public/posts/" + token + "/" + post.image().name().toLowerCase(Locale.ROOT);
    }
}
