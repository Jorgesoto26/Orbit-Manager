import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'sonner';

import { BiometricAuthProvider, useBiometricAuth } from '@/context/BiometricAuthContext';
import { ProjectProvider } from '@/context/ProjectContext';

import { BiometricLockScreen } from '@/components/layout/BiometricLockScreen';
import { OrbitLayout } from '@/components/layout/OrbitLayout';

import OrbitHub from '@/pages/OrbitHub';
import ProjectDashboard from '@/pages/ProjectDashboard';
import DataExplorer from '@/pages/DataExplorer';
import AuthUsers from '@/pages/AuthUsers';
import SqlConsole from '@/pages/SqlConsole';
import ProjectSettings from '@/pages/ProjectSettings';

function AppContent() {
  const { isLocked, loading } = useBiometricAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-slate-400">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
          <span className="text-xs font-mono">Iniciando bóveda de Orbit...</span>
        </div>
      </div>
    );
  }

  if (isLocked) {
    return <BiometricLockScreen />;
  }

  return (
    <ProjectProvider>
      <Routes>
        <Route path="/" element={<OrbitLayout />}>
          <Route index element={<OrbitHub />} />
          <Route path="dashboard" element={<ProjectDashboard />} />
          <Route path="explorer" element={<DataExplorer />} />
          <Route path="users" element={<AuthUsers />} />
          <Route path="sql" element={<SqlConsole />} />
          <Route path="settings" element={<ProjectSettings />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </ProjectProvider>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <BiometricAuthProvider>
        <AppContent />
        <Toaster
          position="top-right"
          theme="dark"
          closeButton
          richColors
          toastOptions={{
            style: {
              background: '#0f172a',
              border: '1px solid #1e293b',
              color: '#f8fafc',
            },
          }}
        />
      </BiometricAuthProvider>
    </BrowserRouter>
  );
}
