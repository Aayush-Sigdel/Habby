import WidgetKit
import SwiftUI

private let appGroupIdentifier = "group.com.habby.app"
private let widgetDataKey = "habby.home.widgets.snapshot"

private struct HabbyWidgetSnapshot: Codable {
    let updatedAt: String
    let streakDays: Int
    let habitsDoneToday: Int
    let habitsTotalToday: Int
    let nextHabitTitle: String
    let taskWidgetTitle: String
    let pendingTaskCount: Int
    let nextTasks: [String]
}

private let defaultSnapshot = HabbyWidgetSnapshot(
    updatedAt: "",
    streakDays: 0,
    habitsDoneToday: 0,
    habitsTotalToday: 0,
    nextHabitTitle: "Open Habby to select habits",
    taskWidgetTitle: "Tasks",
    pendingTaskCount: 0,
    nextTasks: ["Open Habby to sync tasks"]
)

private func loadSnapshot() -> HabbyWidgetSnapshot {
    let defaults = UserDefaults(suiteName: appGroupIdentifier) ?? UserDefaults.standard

    guard let json = defaults.string(forKey: widgetDataKey),
          let data = json.data(using: .utf8),
          let decoded = try? JSONDecoder().decode(HabbyWidgetSnapshot.self, from: data) else {
        return defaultSnapshot
    }

    return decoded
}

private struct HabbyEntry: TimelineEntry {
    let date: Date
    let snapshot: HabbyWidgetSnapshot
}

private struct HabbyProvider: TimelineProvider {
    func placeholder(in context: Context) -> HabbyEntry {
        HabbyEntry(date: Date(), snapshot: defaultSnapshot)
    }

    func getSnapshot(in context: Context, completion: @escaping (HabbyEntry) -> Void) {
        completion(HabbyEntry(date: Date(), snapshot: loadSnapshot()))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<HabbyEntry>) -> Void) {
        let entry = HabbyEntry(date: Date(), snapshot: loadSnapshot())
        let refreshDate = Calendar.current.date(byAdding: .minute, value: 15, to: Date()) ?? Date().addingTimeInterval(900)
        completion(Timeline(entries: [entry], policy: .after(refreshDate)))
    }
}

private struct StreakWidgetView: View {
    let entry: HabbyEntry

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("STREAK")
                .font(.system(size: 14, weight: .black))
                .foregroundColor(Color.black)
                .tracking(1.5)

            Text("\(entry.snapshot.streakDays) DAY\(entry.snapshot.streakDays == 1 ? "" : "S")")
                .font(.system(size: 26, weight: .black))
                .foregroundColor(Color.black)
                .tracking(-0.5)

            Text("\(entry.snapshot.habitsDoneToday)/\(entry.snapshot.habitsTotalToday) HABITS")
                .font(.system(size: 13, weight: .bold))
                .foregroundColor(Color.black)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
        .padding(16)
        .background(Color(red: 1.0, green: 0.85, blue: 0.4)) // Accent/Warning color
        .overlay(
            RoundedRectangle(cornerRadius: 16)
                .stroke(Color.black, lineWidth: 4)
        )
        .cornerRadius(16)
    }
}

private struct HabitWidgetView: View {
    let entry: HabbyEntry

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("HABIT")
                .font(.system(size: 14, weight: .black))
                .foregroundColor(Color.black)
                .tracking(1.5)

            Text(entry.snapshot.nextHabitTitle.uppercased())
                .font(.system(size: 18, weight: .black))
                .lineLimit(2)
                .foregroundColor(Color.black)
                .tracking(-0.5)

            Text("\(entry.snapshot.habitsDoneToday)/\(entry.snapshot.habitsTotalToday) COMPLETED")
                .font(.system(size: 12, weight: .bold))
                .foregroundColor(Color.black)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
        .padding(16)
        .background(Color.white)
        .overlay(
            RoundedRectangle(cornerRadius: 16)
                .stroke(Color.black, lineWidth: 4)
        )
        .cornerRadius(16)
    }
}

private struct TaskWidgetView: View {
    let entry: HabbyEntry

    private var rows: [String] {
        let items = Array(entry.snapshot.nextTasks.prefix(3))
        return items.isEmpty ? ["NO PENDING TASKS"] : items
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack {
                Text(entry.snapshot.taskWidgetTitle.uppercased())
                    .font(.system(size: 14, weight: .black))
                    .foregroundColor(Color.black)
                    .tracking(1.5)
                Spacer()
                Text("\(entry.snapshot.pendingTaskCount)")
                    .font(.system(size: 16, weight: .black))
                    .foregroundColor(Color.black)
            }

            VStack(alignment: .leading, spacing: 6) {
                ForEach(Array(rows.enumerated()), id: \.offset) { _, item in
                    Text("• \(item.uppercased())")
                        .font(.system(size: 13, weight: .bold))
                        .lineLimit(1)
                        .foregroundColor(Color.black)
                }
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .padding(16)
        .background(Color(red: 0.25, green: 0.76, blue: 0.79)) // Primary cyan
        .overlay(
            RoundedRectangle(cornerRadius: 16)
                .stroke(Color.black, lineWidth: 4)
        )
        .cornerRadius(16)
    }
}

struct StreakHomeWidget: Widget {
    let kind: String = "StreakWidget"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: HabbyProvider()) { entry in
            StreakWidgetView(entry: entry)
        }
        .configurationDisplayName("Streak")
        .description("Current streak and today's habit progress.")
        .supportedFamilies([.systemSmall, .systemMedium])
    }
}

struct HabitHomeWidget: Widget {
    let kind: String = "HabitWidget"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: HabbyProvider()) { entry in
            HabitWidgetView(entry: entry)
        }
        .configurationDisplayName("Habbit")
        .description("Next habit to complete and completion status.")
        .supportedFamilies([.systemSmall, .systemMedium])
    }
}

struct TaskHomeWidget: Widget {
    let kind: String = "TaskWidget"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: HabbyProvider()) { entry in
            TaskWidgetView(entry: entry)
        }
        .configurationDisplayName("Task")
        .description("Pending tasks from your pinned list widget.")
        .supportedFamilies([.systemMedium, .systemLarge])
    }
}

@main
struct HabbyWidgetsBundle: WidgetBundle {
    var body: some Widget {
        StreakHomeWidget()
        HabitHomeWidget()
        TaskHomeWidget()
    }
}
