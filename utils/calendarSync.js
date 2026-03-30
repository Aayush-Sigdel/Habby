import * as Calendar from 'expo-calendar';
import { Alert, Platform } from 'react-native';

async function getDefaultCalendarSource() {
  const defaultCalendar = await Calendar.getDefaultCalendarAsync();
  return defaultCalendar.source;
}

export async function syncHabitToCalendar(habitTitle, date) {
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
    const startDate = date ? new Date(date) : new Date();
    if (!date) startDate.setHours(9, 0, 0, 0); // Default to 9 AM if no date provided
    
    const endDate = new Date(startDate);
    endDate.setHours(startDate.getHours() + 1);

    await Calendar.createEventAsync(appCalendar.id, {
      title: habitTitle,
      startDate: startDate,
      endDate: endDate,
      allDay: !date, // If a specific time was provided, don't make it all-day
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'GMT',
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

export async function syncTaskToCalendar(taskTitle, startDate, endDate) {
  const { status } = await Calendar.requestCalendarPermissionsAsync();
  if (status !== 'granted') {
    Alert.alert('Permission Denied', 'Calendar permission is required to sync tasks.');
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

    await Calendar.createEventAsync(appCalendar.id, {
      title: taskTitle,
      startDate: startDate,
      endDate: endDate || new Date(startDate.getTime() + 60 * 60 * 1000), // Default 1 hour
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'GMT',
    });

    Alert.alert('Success', `Task "${taskTitle}" synced to calendar!`);
  } catch (error) {
    console.error('Error syncing calendar:', error);
    Alert.alert('Error', 'Failed to sync task to calendar.');
  }
}
