import React, { useState } from 'react';
import Sidebar from './components/Sidebar';
import Dashboard from './components/Dashboard';
import PremisesView from './components/PremisesView';
import AnalysisView from './components/AnalysisView';
import SettingsView from './components/SettingsView';
import { ViabilityProvider } from './context/ViabilityContext';
import './index.css';

function App() {
  const [activeTab, setActiveTab] = useState('dashboard');

  return (
    <ViabilityProvider>
      <div className="app-container">
        <Sidebar activeTab={activeTab} setActiveTab={setActiveTab} />
        <main className="main-content">
          {activeTab === 'dashboard' && <Dashboard />}
          {activeTab === 'premises' && <PremisesView />}
          {activeTab === 'analysis' && <AnalysisView />}
          {activeTab === 'settings' && <SettingsView />}
        </main>
      </div>
    </ViabilityProvider>
  );
}

export default App;
