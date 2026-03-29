import * as Calendar from 'expo-calendar';
import { Alert, Platform } from 'react-native';

async function getDefaultCalendarSource() {
  const defaultCalendar = await Calendar.getDefaultCalendarAsync();
  return defaultCalendar.source;
}

export async function syncHabitToCalendar(habitTitle) {
  const { status } = await Calendar.requestCalendarPermissionsAsync();
  if (status !== 'granted') {
    Alert.alert('Permission Denied', 'Calendar permission is required to sync habits.');
    return;
  }

  try {
    const calendars = await Calendar.getCalendarsAsync(Calendar.EntityTypes.EVENT);
    let appCalendar = calendars.find(cal => cal.title === 'Habby');

    if (!appCalendar) {
      const defaultCalendarSource =
        Platform.OS === 'ios'
          ? await getDefaultCalendarSource()
          : { isLocalAccount: true, name: 'Habby' };

      const newCalendarID = await Calendar.createCalendarAsync({
        title: 'Habby',
        color: '#F9D923',
        entityType: Calendar.EntityTypes.EVENT,
        sourceId: defaultCalendarSource.id,
        source: defaultCalendarSource,
        name: 'internalCalendarName',
        ownerAccount: 'personal',
        accessLevel: Calendar.CalendarAccessLevel.OWNER,
      });

      appCalendar = { id: newCalendarID };
    }

    // Create a recurring daily event or all-day event
    const startDate = new Date();
    startDate.setHours(9, 0, 0, 0); // Default to 9 AM
    const endDate = new Date(startDate);
    endDate.setHours(10, 0, 0, 0);

    await Calendar.createEventAsync(appCalendar.id, {
      title: habitTitle,
      startDate: startDate,
      endDate: endDate,
      allDay: true,
      timeZone: 'GMT',
      recurrenceRule: {
        frequency: Calendar.Frequency.DAILY,
      },
    });

    Alert.alert('Success', `Habit "${habitTitle}" synced to calendar!`);
  } catch (error) {
    console.error('Error syncing calendar:', error);
    Alert.alert('Error', 'Failed to sync habit to calendar.');
  }
}
