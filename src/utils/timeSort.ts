import { ReminderItem, MedicationItem } from '../types';

/**
 * Parses any common time string into minutes from midnight (0 to 1439).
 * Handles formats like:
 * - "8:00 AM", "08:00 AM", "8:00am", "8 am", "8am"
 * - "8:00 AM (With breakfast)", "1:00 PM (After lunch)"
 * - "02:00 PM", "2:00 PM", "14:00"
 * - "Morning", "Breakfast", "Noon", "Afternoon", "Evening", "Night", "Bedtime"
 */
export function parseTimeToMinutes(timeStr: string): number {
  if (!timeStr) return 9999;
  const str = timeStr.trim().toLowerCase();

  // Pattern 1: standard 12-hour "hh:mm am/pm" (e.g., "8:00 AM", "02:30 pm", "1:00 PM (After lunch)")
  const match12 = str.match(/(\d{1,2}):(\d{2})\s*(am|pm)/i);
  if (match12) {
    let hours = parseInt(match12[1], 10);
    const minutes = parseInt(match12[2], 10);
    const ampm = match12[3].toLowerCase();
    if (ampm === 'pm' && hours < 12) hours += 12;
    if (ampm === 'am' && hours === 12) hours = 0;
    return hours * 60 + minutes;
  }

  // Pattern 2: hour only "h am/pm" (e.g. "8 AM", "1pm")
  const matchHourOnly = str.match(/(\d{1,2})\s*(am|pm)/i);
  if (matchHourOnly) {
    let hours = parseInt(matchHourOnly[1], 10);
    const ampm = matchHourOnly[2].toLowerCase();
    if (ampm === 'pm' && hours < 12) hours += 12;
    if (ampm === 'am' && hours === 12) hours = 0;
    return hours * 60;
  }

  // Pattern 3: 24-hour "hh:mm"
  const match24 = str.match(/(\d{1,2}):(\d{2})/);
  if (match24) {
    const hours = parseInt(match24[1], 10);
    const minutes = parseInt(match24[2], 10);
    return hours * 60 + minutes;
  }

  // Pattern 4: Fallback keywords for senior regimens
  if (str.includes('breakfast') || str.includes('wake') || str.includes('morning')) return 8 * 60; // 8:00 AM
  if (str.includes('noon') || str.includes('lunch')) return 12 * 60 + 30; // 12:30 PM
  if (str.includes('afternoon')) return 14 * 60; // 2:00 PM
  if (str.includes('dinner') || str.includes('supper') || str.includes('evening')) return 18 * 60 + 30; // 6:30 PM
  if (str.includes('night') || str.includes('bed')) return 21 * 60; // 9:00 PM

  return 9999;
}

export type TimeOfDayPeriod = 'morning' | 'afternoon' | 'evening' | 'night';

/**
 * Determines the time of day period ('morning' | 'afternoon' | 'evening' | 'night')
 */
export function getTimePeriod(timeStr: string): TimeOfDayPeriod {
  const minutes = parseTimeToMinutes(timeStr);
  const hour = Math.floor(minutes / 60);

  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'afternoon';
  if (hour >= 17 && hour < 21) return 'evening';
  return 'night';
}

/**
 * Returns a human-friendly period badge details
 */
export function getPeriodMeta(period: TimeOfDayPeriod) {
  switch (period) {
    case 'morning':
      return {
        label: 'Morning',
        timeRange: '5:00 AM - 11:59 AM',
        icon: '🌅',
        tagClass: 'bg-amber-100 text-amber-900 border-amber-300',
        badgeBg: 'bg-amber-50 text-amber-800 border-amber-200',
      };
    case 'afternoon':
      return {
        label: 'Afternoon',
        timeRange: '12:00 PM - 4:59 PM',
        icon: '☀️',
        tagClass: 'bg-orange-100 text-orange-900 border-orange-300',
        badgeBg: 'bg-orange-50 text-orange-800 border-orange-200',
      };
    case 'evening':
      return {
        label: 'Evening',
        timeRange: '5:00 PM - 8:59 PM',
        icon: '🌆',
        tagClass: 'bg-indigo-100 text-indigo-900 border-indigo-300',
        badgeBg: 'bg-indigo-50 text-indigo-800 border-indigo-200',
      };
    case 'night':
      return {
        label: 'Night',
        timeRange: '9:00 PM - 4:59 AM',
        icon: '🌙',
        tagClass: 'bg-slate-200 text-slate-900 border-slate-400',
        badgeBg: 'bg-slate-100 text-slate-800 border-slate-300',
      };
  }
}

/**
 * Sorts reminders strictly by time (earliest to latest in the day).
 * Respects date labels: Today & Daily come first in order of time, followed by Tomorrow, etc.
 */
export function sortRemindersByTime(reminders: ReminderItem[]): ReminderItem[] {
  const datePriority = (d: string) => {
    const s = (d || '').toLowerCase();
    if (s.includes('today')) return 1;
    if (s.includes('daily')) return 1;
    if (s.includes('tomorrow')) return 2;
    if (s.includes('weekly')) return 3;
    return 4;
  };

  return [...reminders].sort((a, b) => {
    const dateDiff = datePriority(a.dateLabel) - datePriority(b.dateLabel);
    if (dateDiff !== 0) return dateDiff;
    const timeA = parseTimeToMinutes(a.time);
    const timeB = parseTimeToMinutes(b.time);
    return timeA - timeB;
  });
}

/**
 * Sorts medications strictly by scheduled time (earliest to latest in the day).
 */
export function sortMedicationsByTime(medications: MedicationItem[]): MedicationItem[] {
  return [...medications].sort((a, b) => {
    const timeA = parseTimeToMinutes(a.timing);
    const timeB = parseTimeToMinutes(b.timing);
    return timeA - timeB;
  });
}

/**
 * Returns minutes elapsed since local midnight (0..1439) using the device's local clock.
 */
export function getLocalNowMinutes(now: Date = new Date()): number {
  return now.getHours() * 60 + now.getMinutes();
}

/**
 * Formats the device's local time using the phone/computer's local timezone and locale.
 */
export function formatDeviceLocalTime(now: Date = new Date()): string {
  return now.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

/**
 * Formats the device's local date using the phone/computer's local timezone and locale.
 */
export function formatDeviceLocalDate(now: Date = new Date()): string {
  return now.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

/**
 * Returns true when an uncompleted reminder has crossed its scheduled local time on the device.
 */
export function isReminderOverdue(reminder: ReminderItem, now: Date = new Date()): boolean {
  if (reminder.completed) return false;
  if (reminder.carriedOver) return true;

  const label = (reminder.dateLabel || '').toLowerCase();
  if (label.includes('tomorrow') || label.includes('next week') || label.includes('weekly')) {
    return false;
  }

  const scheduledMinutes = parseTimeToMinutes(reminder.time);
  if (scheduledMinutes >= 9999) return false;

  return getLocalNowMinutes(now) > scheduledMinutes;
}

/**
 * Returns true when an untaken medication has crossed its scheduled local time on the device.
 */
export function isMedicationOverdue(medication: MedicationItem, now: Date = new Date()): boolean {
  if (medication.takenToday) return false;
  if ((medication.frequency || '').toLowerCase().includes('as needed')) return false;

  const scheduledMinutes = parseTimeToMinutes(medication.timing);
  if (scheduledMinutes >= 9999) return false;

  return getLocalNowMinutes(now) > scheduledMinutes;
}

