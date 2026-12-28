import UIKit
import AVFoundation
import CoreVideo

enum Movie {
    private struct Project: Decodable {
        struct Timeline: Decodable {
            let portrait: Bool
            let frames: [Frame]
        }
        let category: String
        let data: Timeline
    }
    private struct Frame: Decodable {
        let art: String
        let x: Double
        let y: Double
        let seconds: Double
        let text: String
        let photo: String
    }
    private enum Failure: Error { case media }

    static func render(_ text: String, to url: URL, done: @escaping (Bool) -> Void) {
        DispatchQueue.global(qos: .userInitiated).async {
            do {
                let project = try JSONDecoder().decode(Project.self, from: Data(text.utf8))
                try write(project, to: url)
                DispatchQueue.main.async { done(true) }
            } catch {
                DispatchQueue.main.async { done(false) }
            }
        }
    }

    private static func write(_ project: Project, to url: URL) throws {
        let frames = project.data.frames
        let length = frames.reduce(0.0) { $0 + $1.seconds }
        guard ["Animation", "Storyboard"].contains(project.category), (1...48).contains(frames.count),
              length <= 90.0001, frames.allSatisfy({ (0.2...12.0).contains($0.seconds) }) else {
            throw Failure.media
        }
        let tall = project.data.portrait
        let width = tall ? 720 : 1280
        let height = tall ? 1280 : 720
        let rect = CGRect(x: 0, y: 0, width: CGFloat(width), height: CGFloat(height))
        let writer = try AVAssetWriter(outputURL: url, fileType: .mp4)
        let settings: [String:Any] = [AVVideoCodecKey: AVVideoCodecType.h264,
                                      AVVideoWidthKey: width, AVVideoHeightKey: height]
        let input = AVAssetWriterInput(mediaType: .video, outputSettings: settings)
        input.expectsMediaDataInRealTime = false
        let attributes: [String:Any] = [
            kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA,
            kCVPixelBufferWidthKey as String: width,
            kCVPixelBufferHeightKey as String: height,
            kCVPixelBufferCGBitmapContextCompatibilityKey as String: true,
            kCVPixelBufferCGImageCompatibilityKey as String: true
        ]
        let adaptor = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: input, sourcePixelBufferAttributes: attributes)
        guard writer.canAdd(input) else { throw Failure.media }
        writer.add(input)
        guard writer.startWriting() else { throw Failure.media }
        writer.startSession(atSourceTime: .zero)
        defer { if writer.status == .writing { writer.cancelWriting() } }
        guard let pool = adaptor.pixelBufferPool else { throw Failure.media }
        let fps: Int32 = 30
        let count = Int((length * Double(fps)).rounded())
        var index = 0
        var start = 0.0
        var background = try image(for: frames[0])
        for step in 0..<count {
            let time = Double(step) / Double(fps)
            if index + 1 < frames.count && time + 0.000001 >= start + frames[index].seconds {
                start += frames[index].seconds
                index += 1
                background = try image(for: frames[index])
            }
            let frame = frames[index]
            let next = frames[min(index + 1, frames.count - 1)]
            let t = max(0.0, min(1.0, (time - start) / frame.seconds))
            let f = t * t * (3 - 2 * t)
            let x = frame.x + (next.x - frame.x) * f
            let y = frame.y + (next.y - frame.y) * f
            let point = CGPoint(x: rect.width * CGFloat(x / 100), y: rect.height * CGFloat(y / 100))
            var tries = 0
            while !input.isReadyForMoreMediaData {
                guard writer.status == .writing, tries < 2000 else { throw Failure.media }
                Thread.sleep(forTimeInterval: 0.005)
                tries += 1
            }
            try autoreleasepool {
                var optionalBuffer: CVPixelBuffer?
                guard CVPixelBufferPoolCreatePixelBuffer(nil, pool, &optionalBuffer) == kCVReturnSuccess,
                      let buffer = optionalBuffer else { throw Failure.media }
                try draw(buffer, rect: rect, background: background, caption: frame.text,
                         point: project.category == "Animation" ? point : nil)
                let stamp = CMTime(value: Int64(step), timescale: fps)
                guard adaptor.append(buffer, withPresentationTime: stamp) else { throw Failure.media }
            }
        }
        writer.endSession(atSourceTime: CMTime(value: Int64(count), timescale: fps))
        input.markAsFinished()
        let finished = DispatchSemaphore(value: 0)
        writer.finishWriting { finished.signal() }
        guard finished.wait(timeout: .now() + 40) == .success, writer.status == .completed else {
            throw Failure.media
        }
    }

    private static func image(for frame: Frame) throws -> UIImage {
        if !frame.photo.isEmpty {
            let prefix = "data:image/jpeg;base64,"
            guard frame.photo.hasPrefix(prefix), frame.photo.utf8.count <= 1_800_000,
                  let data = Data(base64Encoded: String(frame.photo.dropFirst(prefix.count))),
                  let image = UIImage(data: data), image.size.width <= 4096, image.size.height <= 4096 else {
                throw Failure.media
            }
            return image
        }
        let atlas = ["a", "b", "c", "d"].contains(frame.art)
        guard atlas || frame.art == "sky" || frame.art == "tide",
              let url = Bundle.main.url(forResource: atlas ? "worlds" : frame.art, withExtension: "webp"),
              let art = UIImage(contentsOfFile: url.path) else { throw Failure.media }
        guard atlas else { return art }
        let crop = CGRect(x: ["b","d"].contains(frame.art) ? 770 : 2,
                          y: ["c","d"].contains(frame.art) ? 514 : 2, width: 764, height: 508)
        guard let sub = art.cgImage?.cropping(to: crop) else { throw Failure.media }
        return UIImage(cgImage: sub)
    }

    private static func draw(_ buffer: CVPixelBuffer, rect: CGRect, background: UIImage,
                             caption: String, point: CGPoint?) throws {
        guard CVPixelBufferLockBaseAddress(buffer, []) == kCVReturnSuccess else { throw Failure.media }
        defer { CVPixelBufferUnlockBaseAddress(buffer, []) }
        let bitmap = CGBitmapInfo.byteOrder32Little.rawValue | CGImageAlphaInfo.premultipliedFirst.rawValue
        guard let ctx = CGContext(data: CVPixelBufferGetBaseAddress(buffer), width: CVPixelBufferGetWidth(buffer),
                                  height: CVPixelBufferGetHeight(buffer), bitsPerComponent: 8,
                                  bytesPerRow: CVPixelBufferGetBytesPerRow(buffer),
                                  space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: bitmap) else { throw Failure.media }
        ctx.translateBy(x: 0, y: rect.height)
        ctx.scaleBy(x: 1, y: -1)
        UIGraphicsPushContext(ctx)
        defer { UIGraphicsPopContext() }
        let scale = max(rect.width / background.size.width, rect.height / background.size.height)
        let w = background.size.width * scale
        let h = background.size.height * scale
        background.draw(in: CGRect(x: (rect.width-w)/2, y: (rect.height-h)/2, width: w, height: h))
        if let gradient = CGGradient(colorsSpace: CGColorSpaceCreateDeviceRGB(),
                                     colors: [UIColor.clear.cgColor, UIColor.black.withAlphaComponent(0.62).cgColor] as CFArray,
                                     locations: nil) {
            ctx.drawLinearGradient(gradient, start: CGPoint(x: 0, y: rect.midY), end: CGPoint(x: 0, y: rect.height), options: [])
        }
        if let point {
            let r = rect.width * 0.0335
            ctx.saveGState()
            ctx.setShadow(offset: .zero, blur: 38, color: UIColor(red: 0.83, green: 1, blue: 0.36, alpha: 1).cgColor)
            ctx.setFillColor(UIColor.white.cgColor)
            ctx.fillEllipse(in: CGRect(x: point.x-r, y: point.y-r, width: 2*r, height: 2*r))
            ctx.restoreGState()
        }
        if !caption.isEmpty {
            let style = NSMutableParagraphStyle()
            style.alignment = .center
            style.lineBreakMode = .byWordWrapping
            let font = UIFont.boldSystemFont(ofSize: rect.width < rect.height ? 44 : 48)
            let attrs: [NSAttributedString.Key: Any] = [.font: font, .foregroundColor: UIColor.white, .paragraphStyle: style]
            let size = CGSize(width: rect.width * 0.9, height: rect.height * 0.80)
            let options: NSStringDrawingOptions = [.usesLineFragmentOrigin, .usesFontLeading, .truncatesLastVisibleLine]
            let text = caption as NSString
            let height = min(ceil(text.boundingRect(with: size, options: options, attributes: attrs, context: nil).height), size.height)
            ctx.setShadow(offset: CGSize(width: 0, height: 2), blur: 12, color: UIColor.black.cgColor)
            text.draw(with: CGRect(x: rect.width * 0.05, y: rect.height * 0.91 - height,
                                    width: size.width, height: height), options: options, attributes: attrs, context: nil)
        }
    }
}
