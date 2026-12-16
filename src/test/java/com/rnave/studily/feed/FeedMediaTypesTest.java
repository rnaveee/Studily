package com.rnave.studily.feed;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import java.nio.charset.StandardCharsets;

import static org.assertj.core.api.Assertions.assertThat;

class FeedMediaTypesTest {

    private static byte[] mp4(String brand) {
        byte[] data = new byte[64];
        byte[] head = ("\0\0\0 ftyp" + brand).getBytes(StandardCharsets.ISO_8859_1);
        System.arraycopy(head, 0, data, 0, head.length);
        return data;
    }

    @ParameterizedTest
    @ValueSource(strings = {"isom", "iso2", "mp42", "mp41", "avc1", "M4V ", "dash", "cmfc", "hlsf", "msdh"})
    void video_acceptsKnownMp4Brands(String brand) {
        assertThat(FeedMediaTypes.video(mp4(brand))).isEqualTo(FeedMediaTypes.MP4);
    }

    @ParameterizedTest
    @ValueSource(strings = {"qt  ", "3gp4", "heic", "M4A ", "crx3", "abcd"})
    void video_rejectsOtherFtypBrands(String brand) {
        assertThat(FeedMediaTypes.video(mp4(brand))).isNull();
    }

    @Test
    void video_acceptsWebmOnlyWithTheWebmDocType() {
        byte[] webm = {0x1A, 0x45, (byte) 0xDF, (byte) 0xA3, (byte) 0x9F, 0x42, (byte) 0x82, (byte) 0x84,
                'w', 'e', 'b', 'm'};
        byte[] matroska = {0x1A, 0x45, (byte) 0xDF, (byte) 0xA3, (byte) 0x9F, 0x42, (byte) 0x82, (byte) 0x88,
                'm', 'a', 't', 'r', 'o', 's', 'k', 'a'};

        assertThat(FeedMediaTypes.video(webm)).isEqualTo(FeedMediaTypes.WEBM);
        assertThat(FeedMediaTypes.video(matroska)).isNull();
    }

    @Test
    void video_rejectsWebmDocTypeWithoutTheEbmlHeader() {
        byte[] disguised = ("<html>" + "B\u0082\u0084webm").getBytes(StandardCharsets.ISO_8859_1);

        assertThat(FeedMediaTypes.video(disguised)).isNull();
    }

    @Test
    void video_rejectsFtypNotAtOffsetFour() {
        byte[] shifted = ("\0\0\0\0\0ftypisom").getBytes(StandardCharsets.ISO_8859_1);

        assertThat(FeedMediaTypes.video(shifted)).isNull();
    }

    @Test
    void video_rejectsHtmlScriptsExecutablesAndImagesNamedAsVideo() {
        assertThat(FeedMediaTypes.video("<!doctype html><script>alert(1)</script>".getBytes(StandardCharsets.UTF_8)))
                .isNull();
        assertThat(FeedMediaTypes.video("MZ\u0090\u0000\u0003".getBytes(StandardCharsets.ISO_8859_1))).isNull();
        assertThat(FeedMediaTypes.video(new byte[]{(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, (byte) 0xE0})).isNull();
        assertThat(FeedMediaTypes.video("<svg xmlns='http://www.w3.org/2000/svg'/>".getBytes(StandardCharsets.UTF_8)))
                .isNull();
    }

    @Test
    void video_handlesEmptyAndTruncatedHeaders() {
        assertThat(FeedMediaTypes.video(new byte[0])).isNull();
        assertThat(FeedMediaTypes.video(new byte[]{0, 0, 0, 0x20, 'f', 't', 'y', 'p', 'i', 's'})).isNull();
        assertThat(FeedMediaTypes.video(new byte[]{0x1A, 0x45})).isNull();
    }

    @Test
    void video_onlyLooksAtTheFirstHeaderBytes() {
        byte[] data = new byte[FeedMediaTypes.HEADER_BYTES + 200];
        byte[] doc = "B\u0082\u0084webm".getBytes(StandardCharsets.ISO_8859_1);
        byte[] ebml = {0x1A, 0x45, (byte) 0xDF, (byte) 0xA3};
        System.arraycopy(ebml, 0, data, 0, ebml.length);
        System.arraycopy(doc, 0, data, FeedMediaTypes.HEADER_BYTES + 10, doc.length);

        assertThat(FeedMediaTypes.video(data)).isNull();
    }

    @Test
    void image_acceptsOnlyJpegAndPngByMagicBytes() {
        assertThat(FeedMediaTypes.image(new byte[]{(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, 0})).isEqualTo("image/jpeg");
        assertThat(FeedMediaTypes.image(new byte[]{(byte) 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A, 0}))
                .isEqualTo("image/png");
    }

    @Test
    void image_rejectsGifWebpSvgHtmlAndTruncatedMagic() {
        assertThat(FeedMediaTypes.image("GIF89a".getBytes(StandardCharsets.US_ASCII))).isNull();
        assertThat(FeedMediaTypes.image("RIFF....WEBPVP8 ".getBytes(StandardCharsets.US_ASCII))).isNull();
        assertThat(FeedMediaTypes.image("<svg onload=alert(1)>".getBytes(StandardCharsets.US_ASCII))).isNull();
        assertThat(FeedMediaTypes.image(new byte[]{(byte) 0xFF, (byte) 0xD8})).isNull();
        assertThat(FeedMediaTypes.image(new byte[]{(byte) 0x89, 'P', 'N', 'G'})).isNull();
        assertThat(FeedMediaTypes.image(new byte[0])).isNull();
    }
}
