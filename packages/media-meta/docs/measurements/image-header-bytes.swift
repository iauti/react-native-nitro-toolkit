// Finds how many leading bytes ImageIO needs before it reports size + EXIF + GPS.
import Foundation
import ImageIO
import UniformTypeIdentifiers

func writeWithGPS(_ src: String, _ dst: String, _ type: UTType) {
    let s = CGImageSourceCreateWithURL(URL(fileURLWithPath: src) as CFURL, nil)!
    let d = CGImageDestinationCreateWithURL(URL(fileURLWithPath: dst) as CFURL, type.identifier as CFString, 1, nil)!
    let props: [CFString: Any] = [
        kCGImagePropertyExifDictionary: [kCGImagePropertyExifDateTimeOriginal: "2026:01:02 03:04:05"],
        kCGImagePropertyTIFFDictionary: [kCGImagePropertyTIFFMake: "Probe", kCGImagePropertyTIFFModel: "One"],
        kCGImagePropertyGPSDictionary: [kCGImagePropertyGPSLatitude: 37.7749, kCGImagePropertyGPSLatitudeRef: "N",
                                        kCGImagePropertyGPSLongitude: 122.4194, kCGImagePropertyGPSLongitudeRef: "W"],
        kCGImageDestinationLossyCompressionQuality: 0.95,
    ]
    CGImageDestinationAddImageFromSource(d, s, 0, props as CFDictionary)
    precondition(CGImageDestinationFinalize(d))
}

func firstComplete(_ path: String) {
    let data = try! Data(contentsOf: URL(fileURLWithPath: path))
    var n = 256
    while true {
        let src = CGImageSourceCreateIncremental(nil)
        CGImageSourceUpdateData(src, data.prefix(n) as CFData, n >= data.count)
        let p = CGImageSourceCopyPropertiesAtIndex(src, 0, [kCGImageSourceShouldCache: false] as CFDictionary) as? [CFString: Any]
        let ok = p?[kCGImagePropertyPixelWidth] != nil && p?[kCGImagePropertyExifDictionary] != nil && p?[kCGImagePropertyGPSDictionary] != nil
        if ok || n >= data.count {
            print("\(path.split(separator: "/").last!) total=\(data.count) B; size+EXIF+GPS available after \(n) B (\(String(format: "%.2f", Double(n) / Double(data.count) * 100))%) ok=\(ok)")
            return
        }
        n = min(data.count, n * 2)
    }
}

let dir = CommandLine.arguments[1]
writeWithGPS("\(dir)/big.png", "\(dir)/gps.jpg", .jpeg)
writeWithGPS("\(dir)/big.png", "\(dir)/gps.heic", .heic)
for f in ["gps.jpg", "gps.heic"] { firstComplete("\(dir)/\(f)") }
