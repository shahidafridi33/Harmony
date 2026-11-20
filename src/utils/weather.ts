/**
 * Real-time outdoor weather engine.
 * Always dynamically synchronizes outdoor temperature, conditions, icons, and voice summaries
 * directly with the actual real-world clock time on the user's device.
 */

export interface AdaptiveWeather {
  temperature: number; // in Fahrenheit
  condition: string; // e.g. "Clear Night", "Crisp Morning", "Sunny", "Pleasant Sunset"
  period: 'night' | 'morning' | 'afternoon' | 'evening';
  iconType: 'moon' | 'sunrise' | 'sun' | 'sunset' | 'cloud-moon';
  description: string;
  voiceWeatherSnippet: string;
  greetingText: string;
}

export function getAdaptiveWeather(referenceDate: Date = new Date()): AdaptiveWeather {
  const hour = referenceDate.getHours();

  // 1. Late Night / Deep Sleep: 10:00 PM – 4:59 AM (22:00 – 04:59)
  if (hour >= 22 || hour < 5) {
    return {
      temperature: 58,
      condition: 'Clear Night',
      period: 'night',
      iconType: 'moon',
      description: 'Cool and starry night with calm breezes',
      voiceWeatherSnippet: '58 degrees with a clear, peaceful night sky',
      greetingText: 'Good night',
    };
  }

  // 2. Early Morning / Dawn: 5:00 AM – 7:59 AM (05:00 – 07:59)
  if (hour >= 5 && hour < 8) {
    return {
      temperature: 62,
      condition: 'Crisp Morning',
      period: 'morning',
      iconType: 'sunrise',
      description: 'Fresh morning air as the sun rises',
      voiceWeatherSnippet: '62 degrees and fresh with crisp dawn skies',
      greetingText: 'Good morning',
    };
  }

  // 3. Mid Morning: 8:00 AM – 11:59 AM (08:00 – 11:59)
  if (hour >= 8 && hour < 12) {
    return {
      temperature: 68,
      condition: 'Mild Sunshine',
      period: 'morning',
      iconType: 'sun',
      description: 'Bright morning sunshine with pleasant clear skies',
      voiceWeatherSnippet: '68 degrees with pleasant morning sunshine',
      greetingText: 'Good morning',
    };
  }

  // 4. Midday / Afternoon: 12:00 PM – 4:59 PM (12:00 – 16:59)
  if (hour >= 12 && hour < 17) {
    return {
      temperature: 74,
      condition: 'Sunny',
      period: 'afternoon',
      iconType: 'sun',
      description: 'Warm afternoon sunshine with clear visibility',
      voiceWeatherSnippet: '74 degrees and sunny with clean air',
      greetingText: 'Good afternoon',
    };
  }

  // 5. Early Evening / Sunset: 5:00 PM – 7:59 PM (17:00 – 19:59)
  if (hour >= 17 && hour < 20) {
    return {
      temperature: 67,
      condition: 'Sunset Dusk',
      period: 'evening',
      iconType: 'sunset',
      description: 'Gentle twilight breeze cooling down after sunset',
      voiceWeatherSnippet: '67 degrees and pleasant at sunset',
      greetingText: 'Good evening',
    };
  }

  // 6. Late Evening: 8:00 PM – 9:59 PM (20:00 – 21:59)
  return {
    temperature: 61,
    condition: 'Cool Evening',
    period: 'evening',
    iconType: 'cloud-moon',
    description: 'Calm night breeze with peaceful skies',
    voiceWeatherSnippet: '61 degrees with cool evening air and clear stars',
    greetingText: 'Good evening',
  };
}
