import type { AdminSession, SignInPayload } from './types';

export interface IAuthService {
  signIn(payload: SignInPayload): Promise<AdminSession>;
  signOut(): Promise<void>;
  /** Session restored from a previous visit, or null. */
  getSession(): Promise<AdminSession | null>;
}

const MOCK_SESSION_KEY = 'hsga.mockSession';

/**
 * MockAuthService: prototype only. Accepts any well-formed email and any
 * non-empty password, and stores a flag in sessionStorage (cleared when the
 * tab closes). No password is hardcoded or stored.
 *
 * Replace with a Supabase Auth implementation. Real permissions must come
 * from the database (RLS + role assignments), never from this client.
 */
class MockAuthService implements IAuthService {
  private buildSession(email: string): AdminSession {
    return {
      isMockSession: true,
      user: {
        id: 'usr_demo_state_admin',
        displayName: 'Demo State Administrator',
        email,
        roleName: 'Organisation administrator',
        scopeLabel: 'Telangana State',
        // Finance is intentionally absent: the Finance menu stays hidden,
        // matching the PRD rule that only Secretary/Treasurer/Super Admin see it.
        permissions: ['organisations.read', 'districts.read', 'schools.read', 'units.read'],
      },
    };
  }

  async signIn({ email, password }: SignInPayload): Promise<AdminSession> {
    await new Promise((resolve) => setTimeout(resolve, 500));
    if (!/^\S+@\S+\.\S+$/.test(email.trim()) || !password) {
      throw new Error('Enter a valid email address and password.');
    }
    const normalised = email.trim().toLowerCase();
    sessionStorage.setItem(MOCK_SESSION_KEY, normalised);
    return this.buildSession(normalised);
  }

  async signOut(): Promise<void> {
    sessionStorage.removeItem(MOCK_SESSION_KEY);
  }

  async getSession(): Promise<AdminSession | null> {
    const email = sessionStorage.getItem(MOCK_SESSION_KEY);
    return email ? this.buildSession(email) : null;
  }
}

export const authService: IAuthService = new MockAuthService();
