import React from 'react';
import { SmartHomeProvider, useSmartHome } from './context/SmartHomeContext';
import { TopHeader } from './components/TopHeader';
import { Navigation } from './components/Navigation';
import { VoiceAssistantModal } from './components/VoiceAssistantModal';
import { FallDetectionModal } from './components/FallDetectionModal';
import { OfflineIndicator } from './components/OfflineIndicator';

// Screens
import { AuthScreen } from './screens/AuthScreen';
import { DashboardScreen } from './screens/DashboardScreen';
import { RemindersScreen } from './screens/RemindersScreen';
import { AppliancesScreen } from './screens/AppliancesScreen';
import { MedicationsScreen } from './screens/MedicationsScreen';
import { EmergencyScreen } from './screens/EmergencyScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { LocationScreen } from './screens/LocationScreen';
import { CameraScreen } from './screens/CameraScreen';
import { CaregiverDashboard } from './screens/CaregiverDashboard';

const MainAppContent: React.FC = () => {
  const { isAuthenticated, activeScreen, role } = useSmartHome();

  if (!isAuthenticated) {
    return <AuthScreen />;
  }

  const renderScreen = () => {
    // If explicitly in caregiver dashboard screen or caregiver role viewing overview
    if (activeScreen === 'caregiver_overview' || (role === 'caregiver' && activeScreen === 'dashboard')) {
      return <CaregiverDashboard />;
    }

    switch (activeScreen) {
      case 'dashboard':
        return <DashboardScreen />;
      case 'reminders':
        return <RemindersScreen />;
      case 'appliances':
        return <AppliancesScreen />;
      case 'medications':
        return <MedicationsScreen />;
      case 'emergency':
        return <EmergencyScreen />;
      case 'settings':
        return <SettingsScreen />;
      case 'location':
        return <LocationScreen />;
      case 'camera':
        return <CameraScreen />;
      default:
        return <DashboardScreen />;
    }
  };

  const isHomeDashboard = activeScreen === 'dashboard' && role !== 'caregiver';

  return (
    <div
      className={`${
        isHomeDashboard
          ? 'min-h-[100dvh] [@media(min-height:541px)]:h-[100dvh] [@media(min-height:541px)]:overflow-hidden'
          : 'min-h-[100dvh]'
      } flex flex-col relative selection:bg-blue-500 selection:text-white`}
    >
      {/* Top Header */}
      <TopHeader />

      {/* Main Content Area */}
      <main
        className={`flex-1 w-full ${
          isHomeDashboard
            ? 'min-h-0 flex flex-col [@media(min-height:541px)]:overflow-hidden'
            : ''
        }`}
      >
        {renderScreen()}
      </main>

      {/* Bottom Navigation Bar (Page 2, 3, 4, 7, 8, 9: Settings, Home, Voice Assistant) */}
      <Navigation />

      {/* Global Interactive Voice Assistant (VA) */}
      <VoiceAssistantModal />

      {/* Global Wearable Fall Detection & Emergency Modal */}
      <FallDetectionModal />
    </div>
  );
};

export default function App() {
  return (
    <SmartHomeProvider>
      <MainAppContent />
      <OfflineIndicator />
    </SmartHomeProvider>
  );
}
