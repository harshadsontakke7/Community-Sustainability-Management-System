import { Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute, PublicOnlyRoute, RoleRedirect } from './components/auth/RouteGuards';
import DashboardLayout from './components/layout/DashboardLayout';
import { ROLES } from './lib/constants';

import Landing from './pages/Landing';
import Initiatives from './pages/Initiatives';
import Login from './pages/Login';
import Register from './pages/Register';
import ForgotPassword from './pages/ForgotPassword';
import Profile from './pages/Profile';
import { NotFound, ProfileError, Suspended, Unauthorized } from './pages/StatusPages';
import AdminDashboard from './pages/dashboards/AdminDashboard';
import ResidentDashboard from './pages/dashboards/ResidentDashboard';
import CollectorDashboard from './pages/dashboards/CollectorDashboard';
import Users from './pages/admin/Users';
import WaterMonitoring from './pages/resources/WaterMonitoring';
import ElectricityMonitoring from './pages/resources/ElectricityMonitoring';
import ChallengesPage from './pages/initiatives/ChallengesPage';
import LatveriaControl from './pages/control/LatveriaControl';
import ResidentWaste from './pages/waste/ResidentWaste';
import CollectorWaste from './pages/waste/CollectorWaste';
import AdminWaste from './pages/waste/AdminWaste';

export default function App() {
  return (
    <Routes>
      {/* Public */}
      <Route path="/" element={<Landing />} />
      <Route path="/initiatives" element={<Initiatives />} />
      <Route element={<PublicOnlyRoute />}>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
      </Route>

      {/* Status pages */}
      <Route path="/unauthorized" element={<Unauthorized />} />
      <Route path="/suspended" element={<Suspended />} />
      <Route path="/profile-error" element={<ProfileError />} />

      {/* Authenticated app */}
      <Route element={<ProtectedRoute />}>
        <Route path="/app" element={<DashboardLayout />}>
          <Route index element={<RoleRedirect />} />
          <Route path="profile" element={<Profile />} />

          <Route element={<ProtectedRoute roles={[ROLES.ADMIN]} />}>
            <Route path="admin" element={<AdminDashboard />} />
            <Route path="admin/users" element={<Users />} />
            <Route path="admin/waste" element={<AdminWaste />} />
            <Route path="admin/water" element={<WaterMonitoring />} />
            <Route path="admin/electricity" element={<ElectricityMonitoring />} />
            <Route path="admin/initiatives" element={<ChallengesPage />} />
            <Route path="admin/control" element={<LatveriaControl />} />
          </Route>

          <Route element={<ProtectedRoute roles={[ROLES.RESIDENT]} />}>
            <Route path="resident" element={<ResidentDashboard />} />
            <Route path="waste" element={<ResidentWaste />} />
            <Route path="water" element={<WaterMonitoring />} />
            <Route path="electricity" element={<ElectricityMonitoring />} />
            <Route path="initiatives" element={<ChallengesPage />} />
            <Route path="control" element={<LatveriaControl />} />
          </Route>

          <Route element={<ProtectedRoute roles={[ROLES.COLLECTOR]} />}>
            <Route path="collector" element={<CollectorDashboard />} />
            <Route path="collector/pickups" element={<CollectorWaste />} />
            <Route path="collector/initiatives" element={<ChallengesPage />} />
          </Route>
        </Route>
      </Route>

      <Route path="/home" element={<Navigate to="/" replace />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
