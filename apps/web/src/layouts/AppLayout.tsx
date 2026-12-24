import { Link, NavLink, Outlet, useNavigate } from 'react-router';

import emblem from '@/assets/hsga-emblem.png';
import { useAuth } from '@/auth/AuthContext';
import { GlobalSearch } from '@/components/GlobalSearch';
import { NotificationBell } from '@/components/NotificationBell';
import { Button } from '@/components/ui';
import type { PermissionCode } from '@/services/types';

interface NavItem {
  to: string;
  label: string;
  /** Hidden unless the user holds this permission. Omit for always-visible. */
  permission?: PermissionCode;
  /** Hidden from users who hold this one, because they have a fuller page. */
  unless?: PermissionCode;
}

interface NavSection {
  title: string;
  items: NavItem[];
}

const NAV: NavSection[] = [
  {
    title: 'Overview',
    items: [{ to: '/', label: 'Dashboard' }],
  },
  {
    title: 'Organisation',
    items: [
      { to: '/districts', label: 'Districts', permission: 'districts.read' },
      { to: '/schools', label: 'Schools', permission: 'schools.read' },
      { to: '/units', label: 'Units', permission: 'units.read' },
    ],
  },
  {
    title: 'Operations',
    items: [
      { to: '/members', label: 'Members', permission: 'members.read' },
      { to: '/attendance', label: 'Attendance', permission: 'attendance.read' },
      { to: '/training', label: 'Training', permission: 'training.read' },
      { to: '/certificates', label: 'Certificates', permission: 'certificates.read' },
      { to: '/events', label: 'Camps & events', permission: 'events.read' },
      { to: '/fees', label: 'Fees & uniforms', permission: 'finance.school', unless: 'finance.read' },
      { to: '/documents', label: 'Documents', permission: 'documents.read' },
      { to: '/reports', label: 'Reports', permission: 'members.read' },
    ],
  },
  {
    title: 'Restricted',
    items: [
      { to: '/users', label: 'Users & roles', permission: 'users.manage' },
      { to: '/security', label: 'Sign-in security', permission: 'users.manage' },
      // Only Secretary, Treasurer and Super Admin hold this (PRD §15).
      { to: '/finance', label: 'Finance', permission: 'finance.read' },
      { to: '/audit', label: 'Audit log', permission: 'audit.read' },
    ],
  },
];

export function AppLayout() {
  const { session, signOut, can } = useAuth();
  const navigate = useNavigate();

  const handleSignOut = async () => {
    await signOut();
    navigate('/login', { replace: true });
  };

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <img src={emblem} alt="" />
          <div>
            <strong>HSGA Telangana</strong>
            <span>Admin Portal</span>
          </div>
        </div>

        <nav className="nav" aria-label="Main">
          {NAV.map((section) => {
            const visible = section.items.filter((item) => (!item.permission || can(item.permission)) && !(item.unless && can(item.unless)));
            if (visible.length === 0) return null;
            return (
              <div key={section.title}>
                <div className="nav-section">{section.title}</div>
                {visible.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/'}
                    className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>
                    {item.label}
                  </NavLink>
                ))}
              </div>
            );
          })}
        </nav>

        <div className="sidebar-footer">Hindustan Scouts &amp; Guides Association</div>
      </aside>

      <div className="main">
        <header className="topbar">
          <div className="topbar-left">
            <GlobalSearch />
            {import.meta.env.DEV ? <span className="badge badge-warning topbar-env">Local development</span> : null}
          </div>
          <div className="topbar-user">
            <NotificationBell />
            <Link to="/account" className="topbar-account" title="Account security">
              <strong>{session?.user.displayName}</strong>
              <span>
                {session?.user.roleName} · {session?.user.scopeLabel}
                {session && session.user.extraRoleCount > 0 ? ` · +${session.user.extraRoleCount} more` : ''}
              </span>
            </Link>
            <Button variant="outline" onClick={handleSignOut}>
              Sign out
            </Button>
          </div>
        </header>

        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
