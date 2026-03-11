import Foundation

#if canImport(ActivityKit)
import ActivityKit

@available(iOS 16.1, *)
struct HabbyLiveActivityAttributes: ActivityAttributes {
    public struct ContentState: Codable, Hashable {
        var summary: String
    }

    var title: String
}
#endif
