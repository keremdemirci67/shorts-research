import Foundation
import Vision
func box(_ r: CGRect) -> [Double] {
    [r.midX,1-r.midY,r.width,r.height].map { round($0*1000)/1000 }
}
for path in CommandLine.arguments.dropFirst() {
    autoreleasepool {
        let request = VNRecognizeTextRequest()
        request.recognitionLevel = .fast
        request.usesLanguageCorrection = false
        let faces = VNDetectFaceRectanglesRequest()
        do {
            try VNImageRequestHandler(url: URL(fileURLWithPath:path)).perform([request,faces])
            let lines = (request.results ?? []).compactMap { item -> [String:Any]? in
                guard let candidate = item.topCandidates(1).first, candidate.confidence >= 0.5 else {return nil}
                return ["text":candidate.string,"box":box(item.boundingBox),"confidence":candidate.confidence]
            }
            let data:[String:Any] = ["text":lines,"faces":(faces.results ?? []).map{box($0.boundingBox)}]
            print(String(data: try JSONSerialization.data(withJSONObject:data), encoding:.utf8)!)
        } catch {print("{}")}
    }
}
