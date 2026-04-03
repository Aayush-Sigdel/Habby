export const ENCOURAGING_MESSAGES = {
  MORNING: [
    "Ready to conquer the day?",
    "A fresh start. Let's make it count.",
    "Morning momentum starts now.",
    "Early bird gets the focus.",
  ],
  AFTERNOON: [
    "Keep that energy up!",
    "Mid-day check-in: You're doing great.",
    "Stay focused, the evening is near.",
    "Power through the afternoon slump.",
  ],
  EVENING: [
    "Winding down? Check your progress.",
    "Reflect on what you've achieved today.",
    "Evening consistency is key.",
    "Almost there. Finish strong.",
  ],
  STREAK: [
    "{} DAY STREAK! You're on fire!",
    "Unstoppable! {} days in a row.",
    "Keep the streak alive! Day {}.",
  ],
  COMPLETED: [
    "Perfect day! All habits checked.",
    "Mission accomplished. 100% completion.",
    "You crushed everything on the list!",
  ],
  MISSED: [
    "Missed a day? No worries, restart today.",
    "Tomorrow is a new opportunity.",
    "Consistency > Perfection. Keep going.",
  ],
};

export const getFeedbackMessage = (habits, streak, productivityScore) => {
  const hour = new Date().getHours();
  let timeOfDay = "MORNING";
  if (hour >= 12 && hour < 17) timeOfDay = "AFTERNOON";
  if (hour >= 17) timeOfDay = "EVENING";

  // Priority 1: High Streak
  if (streak > 2) {
    const msgs = ENCOURAGING_MESSAGES.STREAK;
    return msgs[Math.floor(Math.random() * msgs.length)].replace("{}", streak);
  }

  // Priority 2: 100% Completion
  if (productivityScore >= 100) {
    const msgs = ENCOURAGING_MESSAGES.COMPLETED;
    return msgs[Math.floor(Math.random() * msgs.length)];
  }

  // Priority 3: Time of Day
  const msgs = ENCOURAGING_MESSAGES[timeOfDay];
  return msgs[Math.floor(Math.random() * msgs.length)];
};

export const getSuggestedRoutines = (habits) => {
  // Simple logic: if user has no habits, suggest defaults
  // If they have some, suggest based on empty slots
  if (habits.length === 0) {
    return [
      { title: "Morning Stretch", icon: "activity", color: "#3FC1C9", time: "Morning" },
      { title: "Deep Work", icon: "target", color: "#364F6B", time: "Afternoon" },
      { title: "Evening Read", icon: "book", color: "#FC5185", time: "Evening" },
    ];
  }
  return [];
};
