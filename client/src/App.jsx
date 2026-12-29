import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { SocketProvider } from './context/SocketContext';
import AppLayout from './components/layout/AppLayout';
import Spinner from './components/common/Spinner';

// Auth Pages
import LoginPage from './pages/auth/LoginPage';
import SignupPage from './pages/auth/SignupPage';
import AccountActivationPage from './pages/auth/AccountActivationPage';
import ForgotPasswordPage from './pages/auth/ForgotPasswordPage';

// Shared Pages
import DashboardPage from './pages/shared/DashboardPage';
import FolderExplorerPage from './pages/shared/FolderExplorerPage';
import ClientRequirementsPage from './pages/shared/ClientRequirementsPage';
import MonthlyProjectsPage from './pages/shared/MonthlyProjectsPage';
import NotificationsPage from './pages/shared/NotificationsPage';
import AIPage from './pages/shared/AIPage';
import ProfilePage from './pages/shared/ProfilePage';
import SettingsPage from './pages/shared/SettingsPage';

// Superadmin Pages
import AllUsersPage from './pages/superadmin/AllUsersPage';
import ActivityLogsPage from './pages/superadmin/ActivityLogsPage';
import SecurityMonitoringPage from './pages/superadmin/SecurityMonitoringPage';
import StorageManagementPage from './pages/superadmin/StorageManagementPage';

function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <Spinner fullScreen label="Loading GROWTHPILOT..." />;
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

function SuperadminRoute({ children }) {
  const { user, loading, isSuperadmin } = useAuth();
  if (loading) return <Spinner fullScreen label="Checking permissions..." />;
  if (!user) return <Navigate to="/login" replace />;
  if (!isSuperadmin) return <Navigate to="/" replace />;
  return children;
}

function PublicOnlyRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <Spinner fullScreen label="Loading..." />;
  if (user) return <Navigate to="/" replace />;
  return children;
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <SocketProvider>
            <Routes>
              {/* Public Authentication Routes */}
              <Route
                path="/login"
                element={
                  <PublicOnlyRoute>
                    <LoginPage />
                  </PublicOnlyRoute>
                }
              />
              <Route
                path="/signup"
                element={
                  <PublicOnlyRoute>
                    <SignupPage />
                  </PublicOnlyRoute>
                }
              />
              <Route path="/activate" element={<AccountActivationPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />

              {/* Authenticated Workspace Routes */}
              <Route
                path="/"
                element={
                  <ProtectedRoute>
                    <AppLayout />
                  </ProtectedRoute>
                }
              >
                <Route index element={<DashboardPage />} />

                {/* Project & Folder Management */}
                <Route
                  path="projects"
                  element={
                    <SuperadminRoute>
                      <FolderExplorerPage mode="all-superadmin" />
                    </SuperadminRoute>
                  }
                />
                <Route path="my-projects" element={<Navigate to="/my-folders" replace />} />
                <Route path="my-folders" element={<FolderExplorerPage mode="my-root" />} />
                <Route path="client-requirements" element={<ClientRequirementsPage />} />
                <Route path="shared" element={<FolderExplorerPage mode="shared" />} />
                <Route path="folders/:id" element={<FolderExplorerPage mode="folder" />} />

                {/* Shared Modules */}
                <Route path="monthly" element={<MonthlyProjectsPage />} />
                <Route path="notifications" element={<NotificationsPage />} />
                <Route path="ai-assistant" element={<AIPage />} />
                <Route path="profile" element={<ProfilePage />} />
                <Route path="settings" element={<SettingsPage />} />

                {/* Superadmin-ONLY Modules */}
                <Route
                  path="superadmin/users"
                  element={
                    <SuperadminRoute>
                      <AllUsersPage />
                    </SuperadminRoute>
                  }
                />
                <Route
                  path="superadmin/logs"
                  element={
                    <SuperadminRoute>
                      <ActivityLogsPage />
                    </SuperadminRoute>
                  }
                />
                <Route
                  path="superadmin/security"
                  element={
                    <SuperadminRoute>
                      <SecurityMonitoringPage />
                    </SuperadminRoute>
                  }
                />
                <Route
                  path="superadmin/storage"
                  element={
                    <SuperadminRoute>
                      <StorageManagementPage />
                    </SuperadminRoute>
                  }
                />
              </Route>

              {/* Fallback */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </SocketProvider>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
