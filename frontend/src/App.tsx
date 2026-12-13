import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Login } from './pages/Login';
import { ChangePassword } from './pages/ChangePassword';
import { ForgotPassword } from './pages/ForgotPassword';
import { Onboarding } from './pages/Onboarding';
import { AdminLayout } from './layouts/AdminLayout';
import { AdminDashboard } from './pages/AdminDashboard';
import { Reports } from './pages/Reports';
import { Treasury } from './pages/Treasury';
import { People } from './pages/People';
import { PersonProfile } from './pages/PersonProfile';
import { ChairAdmin } from './pages/ChairAdmin';
import { ChairPasswordRequests } from './pages/ChairPasswordRequests';
import { AuditLog } from './pages/AuditLog';
import { MyActions } from './pages/MyActions';
import { ActionReview } from './pages/ActionReview';
import { MyGoals } from './pages/MyGoals';
import { Calendar } from './pages/Calendar';
import { Assets } from './pages/Assets';
import { MinistryCalendar } from './pages/MinistryCalendar';
import { Messages } from './pages/Messages';
import { OSChallenges } from './pages/OSChallenges';
import { Events } from './pages/Events';
import { Minutes } from './pages/Minutes';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/change-password" element={<ChangePassword />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/onboarding" element={<Onboarding />} />
        
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<AdminDashboard />} />
          <Route path="reports" element={<Reports />} />
          <Route path="treasury" element={<Treasury />} />
          <Route path="people" element={<People />} />
          <Route path="people/:id" element={<PersonProfile />} />
          <Route path="admin-panel" element={<ChairAdmin />} />
          <Route path="password-requests" element={<ChairPasswordRequests />} />
          <Route path="audit-log" element={<AuditLog />} />
          <Route path="my-actions" element={<MyActions />} />
          <Route path="action-review" element={<ActionReview />} />
          <Route path="my-goals" element={<MyGoals />} />
          <Route path="calendar" element={<MinistryCalendar />} />
          <Route path="assets" element={<Assets />} />
          <Route path="messages" element={<Messages />} />
          <Route path="os-challenges" element={<OSChallenges />} />
          <Route path="events" element={<Events />} />
          <Route path="minutes" element={<Minutes />} />
        </Route>

        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
