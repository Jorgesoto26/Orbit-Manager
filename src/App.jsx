import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'sonner';

import { ProjectProvider, useProject } from '@/context/ProjectContext';
import { ProjectAuthProvider, useProjectAuth } from '@/context/ProjectAuthContext';

import { OrbitLayout } from '@/components/layout/OrbitLayout';

import OrbitHub from '@/pages/OrbitHub';
import { ProjectLogin } from '@/pages/ProjectLogin';
import ProjectDashboard from '@/pages/ProjectDashboard';
import DataExplorer from '@/pages/DataExplorer';
import AuthUsers from '@/pages/AuthUsers';
import SqlConsole from '@/pages/SqlConsole';
import ProjectSettings from '@/pages/ProjectSettings';

// Zenda Module
import { SupportProvider } from '@/modules/zenda/context/SupportContext';
import ZendaDashboard from '@/modules/zenda/ZendaDashboard';
import ZendaOrganizaciones from '@/modules/zenda/ZendaOrganizaciones';
import ZendaOrganizacionDetalle from '@/modules/zenda/ZendaOrganizacionDetalle';
import ZendaFacturacion from '@/modules/zenda/ZendaFacturacion';
import ZendaAdministradores from '@/modules/zenda/ZendaAdministradores';
import ZendaUsuarios from '@/modules/zenda/ZendaUsuarios';
import ZendaExploradorDatos from '@/modules/zenda/ZendaExploradorDatos';
import ZendaParametrizacion from '@/modules/zenda/ZendaParametrizacion';
import ZendaAuditoria from '@/modules/zenda/ZendaAuditoria';
import ZendaLogsSistema from '@/modules/zenda/ZendaLogsSistema';
import ZendaSoporteTecnico from '@/modules/zenda/ZendaSoporteTecnico';

// Tenderito Module
import TenderitoDashboard from '@/modules/tenderito/TenderitoDashboard';
import TenderitoTenderos from '@/modules/tenderito/TenderitoTenderos';
import TenderitoClientes from '@/modules/tenderito/TenderitoClientes';
import TenderitoCuentas from '@/modules/tenderito/TenderitoCuentas';
import TenderitoSuscripciones from '@/modules/tenderito/TenderitoSuscripciones';
import TenderitoReferidos from '@/modules/tenderito/TenderitoReferidos';
import TenderitoRatingAudit from '@/modules/tenderito/TenderitoRatingAudit';

// Al Día Colombia Module
import AlDiaDashboard from '@/modules/al-dia-colombia/AlDiaDashboard';
import AlDiaPublicidad from '@/modules/al-dia-colombia/AlDiaPublicidad';
import AlDiaAlertas from '@/modules/al-dia-colombia/AlDiaAlertas';
import AlDiaParametrizacion from '@/modules/al-dia-colombia/AlDiaParametrizacion';

function ProjectProtectedRoute({ children }) {
  const { activeProject } = useProject();
  const { isAuthenticated, loading } = useProjectAuth();

  if (!activeProject) {
    return <Navigate to="/" replace />;
  }

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center text-slate-400">
        <div className="flex flex-col items-center gap-3">
          <div className="h-9 w-9 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
          <span className="text-xs font-mono">
            Verificando sesión RLS en {activeProject.name}...
          </span>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <ProjectLogin />;
  }

  return children;
}

export default function App() {
  return (
    <BrowserRouter>
      <ProjectProvider>
        <ProjectAuthProvider>
          <SupportProvider>
            <Routes>
            <Route path="/" element={<OrbitLayout />}>
              <Route index element={<OrbitHub />} />
              <Route path="settings" element={<ProjectSettings />} />

              {/* Generic Workspace */}
              <Route
                path="dashboard"
                element={
                  <ProjectProtectedRoute>
                    <ProjectDashboard />
                  </ProjectProtectedRoute>
                }
              />
              <Route
                path="explorer"
                element={
                  <ProjectProtectedRoute>
                    <DataExplorer />
                  </ProjectProtectedRoute>
                }
              />
              <Route
                path="users"
                element={
                  <ProjectProtectedRoute>
                    <AuthUsers />
                  </ProjectProtectedRoute>
                }
              />
              <Route
                path="sql"
                element={
                  <ProjectProtectedRoute>
                    <SqlConsole />
                  </ProjectProtectedRoute>
                }
              />

              {/* Zenda Workspace */}
              <Route
                path="zenda"
                element={
                  <ProjectProtectedRoute>
                    <ZendaDashboard />
                  </ProjectProtectedRoute>
                }
              />
              <Route
                path="zenda/organizaciones"
                element={
                  <ProjectProtectedRoute>
                    <ZendaOrganizaciones />
                  </ProjectProtectedRoute>
                }
              />
              <Route
                path="zenda/organizaciones/:id"
                element={
                  <ProjectProtectedRoute>
                    <ZendaOrganizacionDetalle />
                  </ProjectProtectedRoute>
                }
              />
              <Route
                path="zenda/facturacion"
                element={
                  <ProjectProtectedRoute>
                    <ZendaFacturacion />
                  </ProjectProtectedRoute>
                }
              />
              <Route
                path="zenda/administradores"
                element={
                  <ProjectProtectedRoute>
                    <ZendaAdministradores />
                  </ProjectProtectedRoute>
                }
              />
              <Route
                path="zenda/usuarios"
                element={
                  <ProjectProtectedRoute>
                    <ZendaUsuarios />
                  </ProjectProtectedRoute>
                }
              />
              <Route
                path="zenda/explorador"
                element={
                  <ProjectProtectedRoute>
                    <ZendaExploradorDatos />
                  </ProjectProtectedRoute>
                }
              />
              <Route
                path="zenda/parametrizacion"
                element={
                  <ProjectProtectedRoute>
                    <ZendaParametrizacion />
                  </ProjectProtectedRoute>
                }
              />
              <Route
                path="zenda/auditoria"
                element={
                  <ProjectProtectedRoute>
                    <ZendaAuditoria />
                  </ProjectProtectedRoute>
                }
              />
              <Route
                path="zenda/logs"
                element={
                  <ProjectProtectedRoute>
                    <ZendaLogsSistema />
                  </ProjectProtectedRoute>
                }
              />
              <Route
                path="zenda/soporte"
                element={
                  <ProjectProtectedRoute>
                    <ZendaSoporteTecnico />
                  </ProjectProtectedRoute>
                }
              />

              {/* Tenderito Workspace */}
              <Route
                path="tenderito"
                element={
                  <ProjectProtectedRoute>
                    <TenderitoDashboard />
                  </ProjectProtectedRoute>
                }
              />
              <Route
                path="tenderito/tenderos"
                element={
                  <ProjectProtectedRoute>
                    <TenderitoTenderos />
                  </ProjectProtectedRoute>
                }
              />
              <Route
                path="tenderito/clientes"
                element={
                  <ProjectProtectedRoute>
                    <TenderitoClientes />
                  </ProjectProtectedRoute>
                }
              />
              <Route
                path="tenderito/cuentas"
                element={
                  <ProjectProtectedRoute>
                    <TenderitoCuentas />
                  </ProjectProtectedRoute>
                }
              />
              <Route
                path="tenderito/suscripciones"
                element={
                  <ProjectProtectedRoute>
                    <TenderitoSuscripciones />
                  </ProjectProtectedRoute>
                }
              />
              <Route
                path="tenderito/referidos"
                element={
                  <ProjectProtectedRoute>
                    <TenderitoReferidos />
                  </ProjectProtectedRoute>
                }
              />
              <Route
                path="tenderito/rating"
                element={
                  <ProjectProtectedRoute>
                    <TenderitoRatingAudit />
                  </ProjectProtectedRoute>
                }
              />

              {/* Al Día Colombia Workspace */}
              <Route
                path="al-dia"
                element={
                  <ProjectProtectedRoute>
                    <AlDiaDashboard />
                  </ProjectProtectedRoute>
                }
              />
              <Route
                path="al-dia/publicidad"
                element={
                  <ProjectProtectedRoute>
                    <AlDiaPublicidad />
                  </ProjectProtectedRoute>
                }
              />
              <Route
                path="al-dia/alertas"
                element={
                  <ProjectProtectedRoute>
                    <AlDiaAlertas />
                  </ProjectProtectedRoute>
                }
              />
              <Route
                path="al-dia/parametrizacion"
                element={
                  <ProjectProtectedRoute>
                    <AlDiaParametrizacion />
                  </ProjectProtectedRoute>
                }
              />

              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
            </Routes>
          </SupportProvider>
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
        </ProjectAuthProvider>
      </ProjectProvider>
    </BrowserRouter>
  );
}
