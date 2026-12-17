package com.rnave.studily.feed;

import org.junit.jupiter.api.Test;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.ZoneId;
import java.time.ZonedDateTime;

import static org.assertj.core.api.Assertions.assertThat;

class SharedPostMetaTest {

    private static final String URL = "https://studily.ca/share/abc";
    private static final String IMAGE = "https://studily.ca/api/public/posts/abc/poster";

    private static String html() throws IOException {
        return Files.readString(Path.of("frontend/index.html"));
    }

    private static SharedPostPreview post(String author, int minutes, boolean video, FeedMediaKind image) {
        ZonedDateTime started = ZonedDateTime.of(2026, 12, 16, 19, 4, 0, 0, ZoneId.of("America/Edmonton"));
        return new SharedPostPreview(author, started, minutes, video, image, 1280, 720);
    }

    @Test
    void describesThePostWithItsThumbnailAndText() throws IOException {
        String out = SharedPostMeta.render(html(), post("Ryan", 85, true, FeedMediaKind.POSTER), URL, IMAGE);

        assertThat(out)
                .contains("<title>Ryan studied for 1h 25m on Studily</title>")
                .contains("<meta property=\"og:title\" content=\"Ryan studied for 1h 25m on Studily\" />")
                .contains("<meta property=\"og:description\" content=\"Started Dec 16, 2026, 7:04 PM. Watch the study timelapse.\" />")
                .contains("<meta property=\"og:url\" content=\"" + URL + "\" />")
                .contains("<meta property=\"og:image\" content=\"" + IMAGE + "\" />")
                .contains("<meta property=\"og:image:width\" content=\"1280\" />")
                .contains("<meta property=\"og:image:height\" content=\"720\" />")
                .contains("<meta name=\"twitter:image\" content=\"" + IMAGE + "\" />")
                .contains("<meta name=\"robots\" content=\"noindex\" />")
                .doesNotContain("og-image.png")
                .doesNotContain("Your whole semester");
    }

    @Test
    void keepsTheDefaultPictureWhenThePostHasNone() throws IOException {
        String out = SharedPostMeta.render(html(), post("Ryan", 25, true, null), URL, null);

        assertThat(out).contains("Ryan studied for 25m on Studily").contains("og-image.png")
                .contains("<meta property=\"og:image:width\" content=\"1200\" />");
    }

    @Test
    void escapesTheAuthorsName() throws IOException {
        String out = SharedPostMeta.render(html(),
                post("\"><script>alert(1)</script> $1", 60, false, FeedMediaKind.PHOTO), URL, IMAGE);

        assertThat(out).doesNotContain("<script>alert")
                .contains("&quot;&gt;&lt;script&gt;alert(1)&lt;/script&gt; $1 studied for 1h on Studily");
    }
}
