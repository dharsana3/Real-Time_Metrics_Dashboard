import Dashboard from './components/Dashboard.jsx';
import { DashboardProvider } from './context/DashboardContext.jsx';

export default function App() {
  return (
    <DashboardProvider>
      <Dashboard />
    </DashboardProvider>
  );
}
