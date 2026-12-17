import { BoxParser, createFile, MP4BoxBuffer } from "mp4box";

export interface EncodedFrame {
  data: Uint8Array;
  key: boolean;
}

export function muxMp4({
  frames,
  config,
  width,
  height,
  fps,
}: {
  frames: EncodedFrame[];
  config: ArrayBuffer;
  width: number;
  height: number;
  fps: number;
}): Blob {
  const scale = 1000;
  const total = frames.length * scale;
  const timescale = fps * scale;
  const file = createFile();
  file.init({ brands: ["isom", "iso2", "avc1", "mp41"], timescale, duration: total });
  const id = file.addTrack({
    type: "avc1",
    width,
    height,
    timescale,
    duration: total,
    media_duration: total,
    language: "und",
    name: "Studily",
    avcDecoderConfigRecord: config,
  });
  const { moov, ftyp } = file;
  const table = file.getTrackById(id).mdia.minf.stbl;
  moov.boxes = moov.boxes?.filter((box) => box.type !== "mvex");

  table.stts.sample_counts = [frames.length];
  table.stts.sample_deltas = [scale];
  table.stsc.first_chunk = [1];
  table.stsc.samples_per_chunk = [frames.length];
  table.stsc.sample_description_index = [1];
  table.stsz.sample_size = 0;
  table.stsz.sample_sizes = frames.map((frame) => frame.data.byteLength);
  const keys = table.addBox(new BoxParser.box.stss());
  keys.sample_numbers = frames.flatMap((frame, i) => (frame.key ? [i + 1] : []));
  table.stco.chunk_offsets = [0];

  const size = frames.reduce((sum, frame) => sum + frame.data.byteLength, 0);
  ftyp.computeSize();
  moov.computeSize();
  table.stco.chunk_offsets = [ftyp.size + moov.size + 8];
  file.boxes = [ftyp, moov];
  const header = file.getBuffer().buffer;

  const mdat = new DataView(new ArrayBuffer(8));
  mdat.setUint32(0, size + 8);
  mdat.setUint32(4, 0x6d646174);
  return new Blob([header, mdat, ...frames.map((frame) => frame.data as BlobPart)], { type: "video/mp4" });
}

export interface DemuxedClip {
  config: VideoDecoderConfig;
  chunks: EncodedVideoChunkInit[];
  seconds: number;
}

export function demuxMp4(buffer: ArrayBuffer): DemuxedClip | null {
  const file = createFile();
  file.appendBuffer(MP4BoxBuffer.fromArrayBuffer(buffer, 0), true);
  const track = file.getInfo()?.videoTracks?.[0];
  if (!track) return null;
  const samples = file.getTrackSamplesInfo(track.id);
  const entry = samples[0]?.description as unknown as { avcC?: { start: number; hdr_size: number; size: number } } | undefined;
  const avcC = entry?.avcC;
  if (!avcC) return null;

  const micros = (time: number) => Math.round((time * 1_000_000) / track.timescale);
  const first = samples.reduce((least, sample) => Math.min(least, sample.cts), Infinity);
  const end = samples.reduce((most, sample) => Math.max(most, sample.cts + sample.duration), 0);
  return {
    config: {
      codec: track.codec,
      codedWidth: track.video?.width,
      codedHeight: track.video?.height,
      description: buffer.slice(avcC.start + avcC.hdr_size, avcC.start + avcC.size),
    },
    chunks: samples.map((sample) => ({
      type: sample.is_sync ? "key" : "delta",
      timestamp: micros(sample.cts - first),
      duration: micros(sample.duration),
      data: new Uint8Array(buffer, sample.offset, sample.size),
    })),
    seconds: (end - first) / track.timescale,
  };
}
