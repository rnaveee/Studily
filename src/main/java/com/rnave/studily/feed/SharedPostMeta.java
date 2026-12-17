package com.rnave.studily.feed;

import org.springframework.web.util.HtmlUtils;

import java.time.format.DateTimeFormatter;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

public final class SharedPostMeta {

    private static final Pattern TITLE = Pattern.compile("<title>[^<]*</title>");
    private static final DateTimeFormatter STARTED = DateTimeFormatter.ofPattern("MMM d, yyyy, h:mm a", Locale.ENGLISH);

    private SharedPostMeta() {}

    public static String render(String html, SharedPostPreview post, String url, String imageUrl) {
        String title = post.author() + " studied for " + length(post.studiedMinutes()) + " on Studily";
        String description = "Started " + STARTED.format(post.startedAt()) + ". "
                + (post.hasVideo() ? "Watch the study timelapse." : "See the photo from this study session.");
        String out = TITLE.matcher(html)
                .replaceFirst(Matcher.quoteReplacement("<title>" + HtmlUtils.htmlEscape(title, "UTF-8") + "</title>"));
        out = meta(out, "name", "description", description);
        out = meta(out, "property", "og:title", title);
        out = meta(out, "property", "og:description", description);
        out = meta(out, "property", "og:url", url);
        out = meta(out, "name", "twitter:title", title);
        out = meta(out, "name", "twitter:description", description);
        if (imageUrl != null) {
            out = meta(out, "property", "og:image", imageUrl);
            out = meta(out, "property", "og:image:alt", title);
            out = meta(out, "name", "twitter:image", imageUrl);
            if (post.width() != null && post.height() != null) {
                out = meta(out, "property", "og:image:width", post.width().toString());
                out = meta(out, "property", "og:image:height", post.height().toString());
            }
        }
        return out;
    }

    static String length(int minutes) {
        int hours = minutes / 60;
        int rest = minutes % 60;
        if (hours == 0) {
            return rest + "m";
        }
        return rest == 0 ? hours + "h" : hours + "h " + rest + "m";
    }

    private static String meta(String html, String attr, String key, String value) {
        Pattern pattern = Pattern.compile("(<meta\\s+" + attr + "=\"" + Pattern.quote(key) + "\"\\s+content=\")[^\"]*(\")");
        return pattern.matcher(html).replaceFirst("$1" + Matcher.quoteReplacement(HtmlUtils.htmlEscape(value, "UTF-8")) + "$2");
    }
}
