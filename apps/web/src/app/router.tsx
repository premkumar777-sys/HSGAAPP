import { createBrowserRouter } from 'react-router';

import { RequireAuth, RequirePermission } from '@/auth/guards';
import { AppLayout } from '@/layouts/AppLayout';
import { DashboardPage } from '@/pages/DashboardPage';
import { LoginPage } from '@/pages/LoginPage';
import { ForgotPasswordPage, ResetPasswordPage } from '@/pages/PasswordResetPages';
import { DistrictsPage, SchoolsPage, UnitsPage } from '@/pages/OrganisationPages';
import { NotFoundPage } from '@/pages/StatusPages';
import { ChangePasswordPage } from '@/pages/ChangePasswordPage';
import { UsersPage } from '@/pages/UsersPage';
import { NewSchoolPage, SchoolPage } from '@/pages/SchoolPage';
import { MemberPage, MembersPage, NewMemberPage } from '@/pages/MemberPages';
import { AttendancePage } from '@/pages/AttendancePages';
import { ImportSchoolsPage } from '@/pages/ImportSchoolsPage';
import { NotificationsPage } from '@/pages/NotificationsPage';
import { TrainingPage } from '@/pages/TrainingPages';
import { AuditLogPage } from '@/pages/AuditLogPage';
import { DocumentsPage } from '@/pages/DocumentsPage';
import { ReportsPage } from '@/pages/ReportsPage';
import { AccountSecurityPage, SignInSecurityPage } from '@/pages/SecurityPages';
import { CertificatePage, CertificatePrintPage, CertificatesPage } from '@/pages/CertificatePages';
import { VerifyCertificatePage } from '@/pages/VerifyCertificatePage';
import { EventPage, EventsPage, NewEventPage } from '@/pages/EventPages';
import { BillSchoolsPage, FinancePage } from '@/pages/FinancePages';
import { InvoicePage } from '@/pages/InvoicePage';
import { ReceiptPage } from '@/pages/ReceiptPage';
import { BillPage, RequestUniformsPage, SchoolFeesPage } from '@/pages/SchoolFeesPages';

export const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  // Public: password reset by email (staff).
  { path: '/forgot-password', element: <ForgotPasswordPage /> },
  { path: '/reset-password', element: <ResetPasswordPage /> },
  // Public: opened by a certificate's QR code; no sign-in.
  { path: '/verify/:token', element: <VerifyCertificatePage /> },
  {
    element: <RequireAuth />,
    children: [
      { path: 'change-password', element: <ChangePasswordPage /> },
      {
        element: <RequirePermission permission="certificates.read" />,
        children: [{ path: 'certificates/:certificateId/print', element: <CertificatePrintPage /> }],
      },
      {
        element: <RequirePermission permission={['finance.read', 'finance.school']} />,
        children: [
          { path: 'fees/:billId/slip', element: <InvoicePage /> },
          { path: 'fees/:billId/receipt', element: <ReceiptPage /> },
        ],
      },
      {
        element: <AppLayout />,
        children: [
          { index: true, element: <DashboardPage /> },
          { path: 'notifications', element: <NotificationsPage /> },
          { path: 'account', element: <AccountSecurityPage /> },
          { element: <RequirePermission permission="districts.read" />, children: [{ path: 'districts', element: <DistrictsPage /> }] },
          {
            element: <RequirePermission permission="schools.read" />,
            children: [
              { path: 'schools', element: <SchoolsPage /> },
              { path: 'schools/:schoolId', element: <SchoolPage /> },
            ],
          },
          { element: <RequirePermission permission="schools.manage" />, children: [{ path: 'schools/new', element: <NewSchoolPage /> }] },
          { element: <RequirePermission permission="units.read" />, children: [{ path: 'units', element: <UnitsPage /> }] },
          {
            element: <RequirePermission permission="members.read" />,
            children: [
              { path: 'members', element: <MembersPage /> },
              { path: 'members/:memberId', element: <MemberPage /> },
            ],
          },
          { element: <RequirePermission permission="members.manage" />, children: [{ path: 'members/new', element: <NewMemberPage /> }] },
          {
            element: <RequirePermission permission="attendance.read" />,
            children: [
              { path: 'attendance', element: <AttendancePage /> },
            ],
          },
          { element: <RequirePermission permission="training.read" />, children: [{ path: 'training', element: <TrainingPage /> }] },
          {
            element: <RequirePermission permission="certificates.read" />,
            children: [
              { path: 'certificates', element: <CertificatesPage /> },
              { path: 'certificates/:certificateId', element: <CertificatePage /> },
            ],
          },
          {
            element: <RequirePermission permission="events.read" />,
            children: [
              { path: 'events', element: <EventsPage /> },
              { path: 'events/:eventId', element: <EventPage /> },
            ],
          },
          { element: <RequirePermission permission="events.manage" />, children: [{ path: 'events/new', element: <NewEventPage /> }] },
          { element: <RequirePermission permission="documents.read" />, children: [{ path: 'documents', element: <DocumentsPage /> }] },
          { element: <RequirePermission permission="members.read" />, children: [{ path: 'reports', element: <ReportsPage /> }] },
          { element: <RequirePermission permission="finance.read" />, children: [{ path: 'finance', element: <FinancePage /> }] },
          { element: <RequirePermission permission="finance.fees" />, children: [{ path: 'finance/bill', element: <BillSchoolsPage /> }] },
          {
            element: <RequirePermission permission="finance.school" />,
            children: [
              { path: 'fees', element: <SchoolFeesPage /> },
              { path: 'fees/request', element: <RequestUniformsPage /> },
            ],
          },
          {
            element: <RequirePermission permission={['finance.read', 'finance.school']} />,
            children: [{ path: 'fees/:billId', element: <BillPage /> }],
          },
          {
            element: <RequirePermission permission="users.manage" />,
            children: [
              { path: 'users', element: <UsersPage /> },
              { path: 'schools/upload', element: <ImportSchoolsPage /> },
              { path: 'security', element: <SignInSecurityPage /> },
            ],
          },
          { element: <RequirePermission permission="audit.read" />, children: [{ path: 'audit', element: <AuditLogPage /> }] },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
]);
