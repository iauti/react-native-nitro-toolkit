package com.margelo.nitro.mediameta

import android.media.MediaCodecInfo.CodecProfileLevel
import java.time.Instant
import java.util.TimeZone
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class MetadataParsersTest {
  @Test
  fun exifDateUsesItsOffsetOrTheDeviceZone() {
    assertEquals(
      Instant.parse("2024-05-01T10:30:00Z"),
      MetadataDates.parseExif("2024:05:01 12:30:00", "+02:00"),
    )
    val saved = TimeZone.getDefault()
    try {
      TimeZone.setDefault(TimeZone.getTimeZone("UTC"))
      assertEquals(Instant.parse("2024-05-01T12:30:00Z"), MetadataDates.parseExif("2024:05:01 12:30:00", null))
      assertEquals(Instant.parse("2024-05-01T12:30:00Z"), MetadataDates.parseExif("2024:05:01 12:30:00", "bogus"))
      assertEquals(Instant.parse("2024-05-01T12:30:00Z"), MetadataDates.parseExif("2024:05:01 12:30:00", "+99:99"))
    } finally {
      TimeZone.setDefault(saved)
    }
  }

  @Test
  fun exifDateDropsPlaceholders() {
    assertNull(MetadataDates.parseExif("1970:01:01 00:00:00", "+00:00"))
    assertNull(MetadataDates.parseExif("0000:00:00 00:00:00", null))
  }

  @Test
  fun retrieverDateDropsContainerPlaceholders() {
    assertEquals(Instant.parse("2024-05-01T10:15:00Z"), MetadataDates.parseRetriever("20240501T101500.000Z"))
    assertEquals(Instant.parse("2024-05-01T10:15:00Z"), MetadataDates.parseRetriever("20240501T101500Z"))
    assertNull(MetadataDates.parseRetriever("19040101T000000.000Z"))
    assertNull(MetadataDates.parseRetriever("19700101T000000.000Z"))
  }

  @Test
  fun iso6709ReadsDecimalDegreesOnly() {
    assertEquals(GeoLocation(37.4219, -122.084, 10.0), GeoLocation.fromIso6709("+37.4219-122.0840+010.000/"))
    assertEquals(GeoLocation(37.4219, -122.084, 10.0), GeoLocation.fromIso6709("+37.4219-122.0840+010.000CRSWGS_84/"))
    assertEquals(GeoLocation(37.4219, -122.084, null), GeoLocation.fromIso6709("+37.4219-122.0840/"))
    assertNull(GeoLocation.fromIso6709("+4041.78-07400.38/"))
    assertNull(GeoLocation.fromIso6709("+37.4219/"))
  }

  @Test
  fun dolbyVisionMapsToItsBaseLayerCodec() {
    assertEquals(VideoCodec.H264, VideoCodec.fromMime("video/dolby-vision", CodecProfileLevel.DolbyVisionProfileDvavSe))
    assertEquals(VideoCodec.AV1, VideoCodec.fromMime("video/dolby-vision", CodecProfileLevel.DolbyVisionProfileDvav110))
    assertEquals(VideoCodec.HEVC, VideoCodec.fromMime("video/dolby-vision", null))
    assertEquals(VideoCodec.HEVC, VideoCodec.fromMime("video/hevc", null))
    assertEquals(VideoCodec.OTHER, VideoCodec.fromMime("video/x-unknown", null))
  }

  @Test
  fun atmosIsEnhancedAc3() {
    assertEquals(AudioCodec.EAC3, AudioCodec.fromMime("audio/eac3-joc"))
    assertEquals(AudioCodec.AMR, AudioCodec.fromMime("audio/3gpp"))
    assertEquals(AudioCodec.OTHER, AudioCodec.fromMime("audio/x-unknown"))
  }
}
