#!/usr/bin/env bash
# Regenerates the ISO BMFF fixtures used by IsoBmffReaderTest.cpp (needs ffmpeg with libx264, libx265, libmp3lame).
set -euo pipefail
cd "$(dirname "$0")/fixtures"
q=(-hide_banner -loglevel error -y)
av=(-f lavfi -i testsrc2=size=64x48:rate=30 -f lavfi -i sine=frequency=440:sample_rate=44100)
h264=(-c:v libx264 -preset ultrafast -pix_fmt yuv420p)

# faststart MP4, rotated 90° clockwise, iTunes title/artist, creation time in mvhd
ffmpeg "${q[@]}" "${av[@]}" -t 0.5 "${h264[@]}" -c:a aac -ac 2 unrotated.tmp.mp4
# display_rotation is an input option; a stream copy keeps the frames and adds the matrix.
ffmpeg "${q[@]}" -display_rotation:v:0 -90 -i unrotated.tmp.mp4 -c copy \
  -metadata title="Fixture clip" -metadata artist="Media Meta" -metadata creation_time=2024-05-01T10:15:00Z \
  -movflags +faststart rotated-faststart.mp4
rm unrotated.tmp.mp4
# moov after mdat, no creation time (mvhd stores 0 = 1904)
ffmpeg "${q[@]}" "${av[@]}" -t 0.5 "${h264[@]}" -c:a aac -ac 1 moov-at-end.mp4
# iPhone-style MOV: HEVC tagged hvc1, LPCM, QuickTime mdta keys
ffmpeg "${q[@]}" "${av[@]}" -t 0.5 -c:v libx265 -x265-params log-level=none -tag:v hvc1 -pix_fmt yuv420p \
  -c:a pcm_s16le -ac 2 -ar 48000 -movflags use_metadata_tags \
  -metadata com.apple.quicktime.make=Apple -metadata "com.apple.quicktime.model=iPhone 15 Pro" \
  -metadata com.apple.quicktime.software=17.4 \
  -metadata "com.apple.quicktime.location.ISO6709=+37.3349-122.0090+010.000/" \
  -metadata com.apple.quicktime.creationdate=2024-05-01T12:30:00+0200 iphone-style.mov
# audio only
ffmpeg "${q[@]}" -f lavfi -i sine=frequency=440:sample_rate=22050 -t 0.5 -c:a aac -ac 1 audio.m4a
ffmpeg "${q[@]}" -f lavfi -i sine=frequency=440:sample_rate=44100 -t 0.5 -c:a libmp3lame -ac 2 mp3-in.mp4
# fragmented (empty moov): samples and durations come from the moof boxes
ffmpeg "${q[@]}" "${av[@]}" -t 0.5 "${h264[@]}" -c:a aac -movflags frag_keyframe+empty_moov fragmented.mp4
# 96 kHz: more than the sample entry can state, so the rate comes from esds, alac and dfLa
hires=(-f lavfi -i sine=frequency=440:sample_rate=96000 -t 0.3 -ac 2)
ffmpeg "${q[@]}" "${hires[@]}" -c:a aac aac96.m4a
ffmpeg "${q[@]}" "${hires[@]}" -c:a alac alac96.m4a
ffmpeg "${q[@]}" "${hires[@]}" -c:a flac -strict -2 flac96.mp4
