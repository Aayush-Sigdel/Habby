import ExpoModulesCore
import Foundation
import WidgetKit

public class ReactNativeWidgetExtensionModule: Module {
    private let appGroupIdentifier = "group.com.habby.app"
    private let widgetDataKey = "habby.home.widgets.snapshot"

    public func definition() -> ModuleDefinition {
        Name("ReactNativeWidgetExtension")

        Function("areActivitiesEnabled") { () -> Bool in
            return false
        }

        Function("startActivity") { (_: Int, _: Int, _: Int, _: String) -> Void in
            return
        }

        Function("updateActivity") { (_: Int, _: Int, _: Int, _: String) -> Void in
            return
        }

        Function("endActivity") { (_: Int, _: Int, _: Int, _: String) -> Void in
            return
        }

        Function("setHomeWidgetData") { (jsonPayload: String) -> Bool in
            let defaults = UserDefaults(suiteName: self.appGroupIdentifier) ?? UserDefaults.standard
            defaults.set(jsonPayload, forKey: self.widgetDataKey)

            if #available(iOS 14.0, *) {
                WidgetCenter.shared.reloadAllTimelines()
            }

            return true
        }
    }
}
