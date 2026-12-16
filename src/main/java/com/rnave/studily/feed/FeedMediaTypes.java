package com.rnave.studily.feed;

import java.nio.charset.StandardCharsets;
import java.util.regex.Pattern;

final class FeedMediaTypes {

    static final int HEADER_BYTES = 128;
    static final String MP4 = "video/mp4";
    static final String WEBM = "video/webm";

    private static final Pattern MP4_BRANDS = Pattern.compile("iso.|mp4.|avc1|M4V.|dash|cmf.|hlsf|msdh");
    private static final int[] EBML = {0x1A, 0x45, 0xDF, 0xA3};
    private static final int[] JPEG = {0xFF, 0xD8, 0xFF};
    private static final int[] PNG = {0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A};
    private static final String WEBM_DOC_TYPE = "B\u0082\u0084webm";

    private FeedMediaTypes() {
    }

    static String video(byte[] header) {
        String text = new String(header, 0, Math.min(header.length, HEADER_BYTES), StandardCharsets.ISO_8859_1);
        if (text.length() >= 12 && text.startsWith("ftyp", 4) && MP4_BRANDS.matcher(text.substring(8, 12)).matches()) {
            return MP4;
        }
        if (startsWith(header, EBML) && text.contains(WEBM_DOC_TYPE)) {
            return WEBM;
        }
        return null;
    }

    static String image(byte[] bytes) {
        if (startsWith(bytes, JPEG)) {
            return "image/jpeg";
        }
        return startsWith(bytes, PNG) ? "image/png" : null;
    }

    private static boolean startsWith(byte[] bytes, int[] magic) {
        if (bytes.length < magic.length) {
            return false;
        }
        for (int i = 0; i < magic.length; i++) {
            if ((bytes[i] & 0xFF) != magic[i]) {
                return false;
            }
        }
        return true;
    }
}
