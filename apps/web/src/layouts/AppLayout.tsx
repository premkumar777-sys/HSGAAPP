import { useEffect, useRef, useState } from 'react';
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
  // On a phone the menu is hidden until its button is pressed.
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    closeButton.current?.focus();
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && setMenuOpen(false);
    // Turning the phone or widening the window brings the full menu back.
    const wide = window.matchMedia('(min-width: 861px)');
    const onWide = () => setMenuOpen(false);
    document.addEventListener('keydown', onKey);
    wide.addEventListener('change', onWide);
    return () => {
      document.removeEventListener('keydown', onKey);
      wide.removeEventListener('change', onWide);
    };
  }, [menuOpen]);

  const closeMenu = () => {
    setMenuOpen(false);
    menuButton.current?.focus();
  };

  const handleSignOut = async () => {
    await signOut();
    navigate('/login', { replace: true });
  };

  return (
    <div className="shell">
      {menuOpen ? <button type="button" className="menu-backdrop" aria-label="Close menu" tabIndex={-1} onClick={closeMenu} /> : null}
      <aside id="main-menu" className={`sidebar${menuOpen ? ' sidebar-open' : ''}`}>
        <div className="sidebar-brand">
          <img src={emblem} alt="" />
          <div>
            <strong>HSGA Telangana</strong>
            <span>Admin Portal</span>
          </div>
          <button ref={closeButton} type="button" className="icon-button menu-close" aria-label="Close menu" onClick={closeMenu}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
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
                    onClick={() => setMenuOpen(false)}
                    className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>
                    {item.label}
                  </NavLink>
                ))}
              </div>
            );
          })}
        </nav>

        <div className="sidebar-account">
          <strong>{session?.user.displayName}</strong>
          <span>
            {session?.user.roleName} · {session?.user.scopeLabel}
          </span>
          <Link to="/account" className="nav-link" onClick={() => setMenuOpen(false)}>
            Account security
          </Link>
          <button type="button" className="nav-link" onClick={() => void handleSignOut()}>
            Sign out
          </button>
        </div>
        <div className="sidebar-footer">Hindustan Scouts &amp; Guides Association</div>
      </aside>

      <div className="main" inert={menuOpen}>
        <header className="topbar">
          <button
            ref={menuButton}
            type="button"
            className="icon-button menu-button"
            aria-label="Open menu"
            aria-expanded={menuOpen}
            aria-controls="main-menu"
            onClick={() => setMenuOpen(true)}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M4 7h16M4 12h16M4 17h16" />
            </svg>
          </button>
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
            <Button variant="outline" className="topbar-sign-out" onClick={handleSignOut}>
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
