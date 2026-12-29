import type {
  AdminAnalyticsSummary,
  Gender,
  PrivateUserProfile,
  ReportRecord,
} from '../shared/types';

async function apiRequest<T>(
  path: string,
  options: {
    method?: string;
    token?: string | null;
    body?: unknown;
  } = {}
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }

  const res = await fetch(path, {
    method: options.method || 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    const message =
      typeof data.error === 'string' ? data.error : `Request failed (${res.status})`;
    throw new Error(message);
  }
  return data as T;
}

export const api = {
  deviceAuth(
    deviceKey: string,
    payload: {
      displayName: string;
      username: string;
      gender: Gender;
      birthDate: string;
      avatarId: string;
      bio: string;
      interests: string[];
      acceptedGuidelines: boolean;
      referralCode?: string;
    }
  ) {
    return apiRequest<{
      token: string;
      user: PrivateUserProfile;
      referralRewarded?: boolean;
    }>('/api/auth/device', {
      method: 'POST',
      body: { deviceKey, ...payload },
    });
  },

  register(payload: {
    displayName: string;
    username: string;
    email: string;
    password: string;
    gender: Gender;
    birthDate: string;
    avatarId: string;
    bio: string;
    interests: string[];
    acceptedGuidelines: boolean;
    referralCode?: string;
  }) {
    return apiRequest<{
      token: string;
      user: PrivateUserProfile;
      referralRewarded?: boolean;
    }>('/api/auth/register', {
      method: 'POST',
      body: payload,
    });
  },

  login(payload: { identifier: string; password: string; acceptedGuidelines: boolean }) {
    return apiRequest<{ token: string; user: PrivateUserProfile }>('/api/auth/login', {
      method: 'POST',
      body: payload,
    });
  },

  logout(token: string) {
    return apiRequest<{ ok: boolean }>('/api/auth/logout', {
      method: 'POST',
      token,
    });
  },

  requestRegistrationOtp(email: string, username: string) {
    return apiRequest<{
      ok: boolean;
      delivery: 'resend' | 'smtp' | 'smtp_unconfigured';
      message: string;
      previewOtp?: string;
    }>('/api/auth/register/request-otp', {
      method: 'POST',
      body: { email, username },
    });
  },

  verifyRegistrationOtp(email: string, otp: string) {
    return apiRequest<{ ok: boolean; message: string }>('/api/auth/register/verify-otp', {
      method: 'POST',
      body: { email, otp },
    });
  },

  requestOtp(email: string) {
    return apiRequest<{
      ok: boolean;
      delivery: 'resend' | 'smtp' | 'smtp_unconfigured';
      message: string;
      previewOtp?: string;
    }>('/api/auth/request-otp', {
      method: 'POST',
      body: { email },
    });
  },

  verifyOtp(email: string, otp: string) {
    return apiRequest<{ ok: boolean; message: string }>('/api/auth/verify-otp', {
      method: 'POST',
      body: { email, otp },
    });
  },

  resetPassword(payload: { email: string; otp: string; newPassword: string }) {
    return apiRequest<{ ok: boolean; message: string }>('/api/auth/reset-password', {
      method: 'POST',
      body: payload,
    });
  },

  updateProfile(
    token: string,
    payload: {
      displayName: string;
      username: string;
      avatarId: string;
      bio: string;
      interests: string[];
    }
  ) {
    return apiRequest<{ user: PrivateUserProfile }>('/api/profile', {
      method: 'PATCH',
      token,
      body: payload,
    });
  },

  deleteAccount(token: string) {
    return apiRequest<{ ok: boolean }>('/api/account', {
      method: 'DELETE',
      token,
    });
  },

  submitReport(
    token: string,
    payload: { roomId: string; reportedUserId: string; reason: string; details: string }
  ) {
    return apiRequest<{ ok: boolean; reportId: string }>('/api/reports', {
      method: 'POST',
      token,
      body: payload,
    });
  },

  getAdminStatus(adminToken: string | null) {
    return apiRequest<{
      needsSetup: boolean;
      envOverride: boolean;
      authenticated: boolean;
    }>('/api/admin/status', { token: adminToken });
  },

  setupAdmin(password: string) {
    return apiRequest<{ token: string }>('/api/admin/setup', {
      method: 'POST',
      body: { password },
    });
  },

  loginAdmin(password: string) {
    return apiRequest<{ token: string }>('/api/admin/login', {
      method: 'POST',
      body: { password },
    });
  },

  getAdminAnalytics(adminToken: string) {
    return apiRequest<AdminAnalyticsSummary>('/api/admin/analytics', {
      token: adminToken,
    });
  },

  updateReportStatus(adminToken: string, reportId: string, status: ReportRecord['status']) {
    return apiRequest<{ ok: boolean; report: ReportRecord }>(
      `/api/admin/reports/${encodeURIComponent(reportId)}`,
      {
        method: 'PATCH',
        token: adminToken,
        body: { status },
      }
    );
  },
};
