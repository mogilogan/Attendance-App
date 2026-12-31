import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Nunito_600SemiBold } from '@expo-google-fonts/nunito/600SemiBold';
import { Nunito_700Bold } from '@expo-google-fonts/nunito/700Bold';
import { Nunito_800ExtraBold } from '@expo-google-fonts/nunito/800ExtraBold';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import SchoolApp from './src/screens/SchoolApp';

export default function App() {
  const [ready, error] = useFonts({
    Nunito_600SemiBold,
    Nunito_700Bold,
    Nunito_800ExtraBold,
    ...Ionicons.font,
  });
  // If the fonts fail to load, the app still works with the phone's own.
  if (!ready && !error) return null;
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <SchoolApp />
    </SafeAreaProvider>
  );
}
