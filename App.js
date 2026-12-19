import SchoolApp from './src/screens/SchoolApp';
import { SafeAreaProvider } from 'react-native-safe-area-context';

export default function App() {
  return (
    <SafeAreaProvider>
      <SchoolApp />
    </SafeAreaProvider>
  );
}


