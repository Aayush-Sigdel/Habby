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
                .font(.system(size: 11, weight: .bold))
                .foregroundColor(.gray)

            Text("\(entry.snapshot.streakDays) day\(entry.snapshot.streakDays == 1 ? "" : "s")")
                .font(.system(size: 24, weight: .heavy))
                .foregroundColor(.white)

            Text("\(entry.snapshot.habitsDoneToday)/\(entry.snapshot.habitsTotalToday) habits")
                .font(.system(size: 12, weight: .medium))
                .foregroundColor(.white.opacity(0.88))
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
        .padding(14)
        .background(Color(red: 0.12, green: 0.16, blue: 0.21))
    }
}

private struct HabitWidgetView: View {
    let entry: HabbyEntry

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("HABBIT")
                .font(.system(size: 11, weight: .bold))
                .foregroundColor(.gray)

            Text(entry.snapshot.nextHabitTitle)
                .font(.system(size: 16, weight: .bold))
                .lineLimit(2)
                .foregroundColor(.black)

            Text("\(entry.snapshot.habitsDoneToday)/\(entry.snapshot.habitsTotalToday) completed")
                .font(.system(size: 12, weight: .medium))
                .foregroundColor(.gray)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
        .padding(14)
        .background(Color.white)
    }
}

private struct TaskWidgetView: View {
    let entry: HabbyEntry

    private var rows: [String] {
        let items = Array(entry.snapshot.nextTasks.prefix(3))
        return items.isEmpty ? ["No pending tasks"] : items
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack {
                Text(entry.snapshot.taskWidgetTitle.uppercased())
                    .font(.system(size: 11, weight: .heavy))
                    .foregroundColor(Color(red: 0.11, green: 0.25, blue: 0.69))
                Spacer()
                Text("\(entry.snapshot.pendingTaskCount)")
                    .font(.system(size: 14, weight: .heavy))
                    .foregroundColor(Color(red: 0.11, green: 0.25, blue: 0.69))
            }

            ForEach(Array(rows.enumerated()), id: \.offset) { _, item in
                Text("• \(item)")
                    .font(.system(size: 13, weight: .medium))
                    .lineLimit(1)
                    .foregroundColor(.black)
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .padding(12)
        .background(Color(red: 0.94, green: 0.97, blue: 1.0))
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
