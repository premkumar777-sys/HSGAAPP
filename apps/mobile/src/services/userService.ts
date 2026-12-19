import {
  AuthSession,
  NotificationItem,
  OtpRequestPayload,
  OtpVerifyPayload,
  PasswordSignInPayload,
  UserProfile,
  UserRole,
} from './types';
import { notificationService } from './notificationService';

export interface IUserService {
  getCurrentUser(): Promise<UserProfile>;
  getNotifications(): Promise<NotificationItem[]>;
  getUnreadNotificationsCount(): Promise<number>;
  signInWithPassword(payload: PasswordSignInPayload): Promise<AuthSession>;
  // TODO(auth): phone-OTP login is out of scope (needs paid SMS). The login
  // screen no longer calls these; remove them when real Supabase auth lands.
  requestOtp(payload: OtpRequestPayload): Promise<{ success: boolean; message: string }>;
  verifyOtp(payload: OtpVerifyPayload): Promise<AuthSession>;
  switchRole(role: UserRole): Promise<UserProfile>;
  logout(): Promise<void>;
}

/**
 * MockUserService provides strictly typed, isolated sample data
 * for local development and UI verification prior to Supabase Auth integration.
 */
class MockUserService implements IUserService {
  private user: UserProfile = {
    id: 'usr_tel_sm_014',
    fullName: 'Rajesh Varma',
    role: 'scout_master',
    roleDisplay: 'Scout Master (HWB)',
    rankBadge: 'Himalayan Wood Badge',
    memberId: 'HSGA-TG-SM-2024-089',
    unitName: '14th East Hyderabad Scout Troop',
    schoolName: 'Govt Model High School, Amberpet',
    districtName: 'Hyderabad District',
    stateBranch: 'Telangana State Branch',
    phone: '+91 98490 12345',
    email: 'rajesh.varma@telangana.hsga.org.in',
    joinedDate: '12 Jan 2024',
    validUntil: '31 Dec 2026',
    membershipStatus: 'active',
    warrantRef: 'HSGA-TG-WAR-2024-0089',
    classificationDisplay: 'Leader (Scout Wing)',
  };

  async getCurrentUser(): Promise<UserProfile> {
    return Promise.resolve({ ...this.user });
  }

  async getNotifications(): Promise<NotificationItem[]> {
    return notificationService.getNotifications();
  }

  async getUnreadNotificationsCount(): Promise<number> {
    return notificationService.getUnreadCount();
  }

  async signInWithPassword(payload: PasswordSignInPayload): Promise<AuthSession> {
    await new Promise((resolve) => setTimeout(resolve, 700));

    // Mock only: accepts any non-empty credentials. Real checks happen in
    // Supabase Auth once it is wired in. No password is hardcoded here.
    if (!payload.identifier.trim() || !payload.password) {
      throw new Error('Please enter your credentials.');
    }

    return {
      user: { ...this.user },
      token: `mock_jwt_token_${Date.now()}`,
      expiresAt: new Date(Date.now() + 86400000).toISOString(),
      isMockSession: true,
    };
  }

  // TODO(auth): remove with phone-OTP login (see interface note).
  async requestOtp(payload: OtpRequestPayload): Promise<{ success: boolean; message: string }> {
    await new Promise((resolve) => setTimeout(resolve, 600));
    return Promise.resolve({
      success: true,
      message: `Mock OTP 123456 generated for ${payload.mobileNumber}. Use 123456 to verify.`,
    });
  }

  async verifyOtp(payload: OtpVerifyPayload): Promise<AuthSession> {
    await new Promise((resolve) => setTimeout(resolve, 700));

    if (payload.otpCode !== '123456' && payload.otpCode !== '000000') {
      throw new Error('Invalid OTP. For test verification, use 123456.');
    }

    return Promise.resolve({
      user: { ...this.user, phone: payload.mobileNumber },
      token: `mock_jwt_token_${Date.now()}`,
      expiresAt: new Date(Date.now() + 86400000).toISOString(),
      isMockSession: true,
    });
  }

  async switchRole(role: UserRole): Promise<UserProfile> {
    switch (role) {
      case 'guide_captain':
        this.user = {
          id: 'usr_tel_gc_022',
          fullName: 'Sunita Devi',
          role: 'guide_captain',
          roleDisplay: 'Guide Captain',
          rankBadge: 'Advanced Guide Leader',
          memberId: 'HSGA-TG-GC-2024-034',
          unitName: '22nd Secunderabad Guide Company',
          schoolName: 'Govt Girls High School, Marredpally',
          districtName: 'Hyderabad District',
          stateBranch: 'Telangana State Branch',
          phone: '+91 94400 54321',
          email: 'sunita.devi@telangana.hsga.org.in',
          joinedDate: '15 Mar 2024',
          validUntil: '31 Dec 2026',
          membershipStatus: 'active',
          warrantRef: 'HSGA-TG-WAR-2024-0034',
          classificationDisplay: 'Leader (Guide Wing)',
        };
        break;

      case 'district_commissioner':
        this.user = {
          id: 'usr_tel_dc_001',
          fullName: 'K. V. Rao',
          role: 'district_commissioner',
          roleDisplay: 'District Commissioner',
          rankBadge: 'Wood Badge (Scouts)',
          memberId: 'HSGA-TG-DC-2022-005',
          unitName: 'District Headquarters Unit',
          schoolName: 'District Education Office',
          districtName: 'Hyderabad District',
          stateBranch: 'Telangana State Branch',
          phone: '+91 98480 98765',
          email: 'kv.rao@telangana.hsga.org.in',
          joinedDate: '01 Jun 2022',
          validUntil: '31 Dec 2027',
          membershipStatus: 'active',
          warrantRef: 'HSGA-TG-WAR-2022-0005',
          classificationDisplay: 'District Administrator',
        };
        break;

      case 'scout_master':
      default:
        this.user = {
          id: 'usr_tel_sm_014',
          fullName: 'Rajesh Varma',
          role: 'scout_master',
          roleDisplay: 'Scout Master (HWB)',
          rankBadge: 'Himalayan Wood Badge',
          memberId: 'HSGA-TG-SM-2024-089',
          unitName: '14th East Hyderabad Scout Troop',
          schoolName: 'Govt Model High School, Amberpet',
          districtName: 'Hyderabad District',
          stateBranch: 'Telangana State Branch',
          phone: '+91 98490 12345',
          email: 'rajesh.varma@telangana.hsga.org.in',
          joinedDate: '12 Jan 2024',
          validUntil: '31 Dec 2026',
          membershipStatus: 'active',
          warrantRef: 'HSGA-TG-WAR-2024-0089',
          classificationDisplay: 'Leader (Scout Wing)',
        };
        break;
    }

    return Promise.resolve({ ...this.user });
  }

  async logout(): Promise<void> {
    // Session state cleared
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
}

export const userService: IUserService = new MockUserService();
