import {
  User,
  TimetableIdentity,
  MasterTimetableEntry,
  OperationalTimetableEntry,
  SubstitutionAnalysis,
  LeaveRequest,
  CalendarDay,
  SharedDateState,
  EmergencyAlert,
  AlertReply,
  AppNotification,
  Faculty,
} from '../types/index';

const API_BASE = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_BASE) || '/api';

export function getHeaders(customHeaders: Record<string, string> = {}): Record<string, string> {
  const token = localStorage.getItem('campuspilot_token');
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...customHeaders,
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
}

export async function safeFetch(input: string, init?: RequestInit): Promise<Response> {
  try {
    return await fetch(input, init);
  } catch (err: any) {
    throw new Error(`Cannot connect to CampusPilot API backend at '${input}'. Verify the backend server is running.`);
  }
}

export async function handleResponse<T>(res: Response): Promise<T> {
  const contentType = res.headers.get('content-type') || '';
  const isHtml = contentType.includes('text/html');

  if (!res.ok) {
    if (isHtml) {
      throw new Error(
        `Backend API returned HTML (${res.status} ${res.statusText}) from '${res.url}'. Expected JSON. Please verify that the backend API route is registered and the server is running.`
      );
    }
    let errorMsg = `HTTP ${res.status}: ${res.statusText || 'Request failed'}`;
    try {
      const data = await res.json();
      errorMsg = data.error || data.message || errorMsg;
    } catch {
      // Fall through to status text
    }
    throw new Error(errorMsg);
  }

  // Successful status code (200-299) but received HTML (e.g. Vite SPA fallback or unconfigured proxy)
  if (isHtml) {
    throw new Error(
      `Received HTML page instead of JSON from API endpoint '${res.url}' (Status ${res.status}). The requested API route was caught by frontend SPA fallback. Verify backend base URL and proxy configuration.`
    );
  }

  const rawText = await res.text();
  const trimmed = rawText.trim();
  if (trimmed.startsWith('<!doctype') || trimmed.startsWith('<html') || (trimmed.startsWith('<') && trimmed.includes('>'))) {
    throw new Error(
      `Received HTML payload instead of JSON from API endpoint '${res.url}'. Verify that the backend API route is correctly registered.`
    );
  }

  try {
    return JSON.parse(rawText) as T;
  } catch (err: any) {
    throw new Error(
      `Failed to parse JSON response from ${res.url}: ${err.message}. Response preview: ${rawText.slice(0, 80)}`
    );
  }
}

export const api = {
  // Auth
  async login(usernameOrEmail: string, password: string): Promise<{ token: string; user: User }> {
    const res = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ usernameOrEmail, password }),
    });
    return handleResponse<{ token: string; user: User }>(res);
  },

  async getMe(): Promise<{ user: User }> {
    const res = await fetch(`${API_BASE}/auth/me`, {
      headers: getHeaders(),
    });
    return handleResponse<{ user: User }>(res);
  },

  async changePassword(currentPassword: string, newPassword: string): Promise<{ message: string }> {
    const res = await fetch(`${API_BASE}/auth/change-password`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    return handleResponse<{ message: string }>(res);
  },

  // Timetables
  async getTimetableIdentities(): Promise<{ identities: TimetableIdentity[] }> {
    const res = await fetch(`${API_BASE}/timetables/identities`);
    return handleResponse<{ identities: TimetableIdentity[] }>(res);
  },

  async getMasterTimetable(key: string): Promise<{
    identity: TimetableIdentity;
    totalEntries: number;
    entries: MasterTimetableEntry[];
  }> {
    const res = await fetch(`${API_BASE}/timetables/master/${key}`);
    return handleResponse(res);
  },

  async getOperationalTimetable(date: string, programYearKey: string): Promise<{
    identity: TimetableIdentity;
    date: string;
    dayOrder: number | null;
    eventName: string | null;
    isHoliday: boolean;
    entries: OperationalTimetableEntry[];
  }> {
    const res = await fetch(`${API_BASE}/timetables/operational?date=${date}&programYearKey=${programYearKey}`);
    return handleResponse(res);
  },

  async getImportSummary(): Promise<{ summary: any[] }> {
    const res = await fetch(`${API_BASE}/timetables/import-summary`);
    return handleResponse(res);
  },

  async updateMasterEntry(
    key: string,
    entry: { id: number; day_order: number; period_num: number; subject_code: string; faculty_id: number | null; room_no: string }
  ): Promise<{ message: string }> {
    const res = await fetch(`${API_BASE}/timetables/master/${key}/entry`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(entry),
    });
    return handleResponse(res);
  },

  async getTimetableVersions(key: string): Promise<{ versions: any[] }> {
    const res = await fetch(`${API_BASE}/timetables/versions/${key}`);
    return handleResponse(res);
  },

  // Faculty
  async getFacultyList(): Promise<{ faculty: Faculty[] }> {
    const res = await fetch(`${API_BASE}/faculty`);
    return handleResponse(res);
  },

  async getFacultySchedule(id: number): Promise<{
    faculty: Faculty;
    totalScheduledPeriods: number;
    schedule: any[];
    operationalSubstitutions: any[];
  }> {
    const res = await fetch(`${API_BASE}/faculty/${id}/schedule`);
    return handleResponse(res);
  },

  async getFacultyWorkloadOverview(): Promise<{ reports: any[] }> {
    const res = await fetch(`${API_BASE}/faculty/workload/overview`);
    return handleResponse(res);
  },

  async addFaculty(data: any): Promise<{ message: string; facultyId: number }> {
    const res = await fetch(`${API_BASE}/faculty/add`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    return handleResponse(res);
  },

  async editFaculty(id: number, data: any): Promise<{ message: string }> {
    const res = await fetch(`${API_BASE}/faculty/${id}/edit`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    return handleResponse(res);
  },

  // Leaves
  async getLeaves(): Promise<{ leaves: LeaveRequest[] }> {
    const res = await fetch(`${API_BASE}/leaves`, {
      headers: getHeaders(),
    });
    return handleResponse(res);
  },

  async getLeaveAffectedSlots(id: number): Promise<{ leave: LeaveRequest; affectedSlots: any[] }> {
    const res = await fetch(`${API_BASE}/leaves/${id}/affected-slots`, {
      headers: getHeaders(),
    });
    return handleResponse(res);
  },

  async submitLeave(data: {
    faculty_id?: number;
    leave_date: string;
    leave_type: 'Full-Day' | 'Period-Specific';
    day_order: number;
    period_num?: number;
    subject_code?: string;
    reason: string;
    additional_notes?: string;
  }): Promise<{ message: string; leaveId: number }> {
    const res = await fetch(`${API_BASE}/leaves/submit`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    return handleResponse(res);
  },

  async reviewLeave(id: number, decision: 'Approved' | 'Rejected', review_comment?: string): Promise<{ message: string }> {
    const res = await fetch(`${API_BASE}/leaves/${id}/review`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ decision, review_comment }),
    });
    return handleResponse(res);
  },

  // Substitutions
  async analyzeSubstitutionSlot(params: {
    date: string;
    dayOrder: number;
    periodNum: number;
    subjectCode: string;
    programYearKey: string;
    originalFacultyId?: number | null;
  }): Promise<{ analysis: SubstitutionAnalysis }> {
    const query = new URLSearchParams({
      date: params.date,
      dayOrder: params.dayOrder.toString(),
      periodNum: params.periodNum.toString(),
      subjectCode: params.subjectCode,
      programYearKey: params.programYearKey,
      ...(params.originalFacultyId ? { originalFacultyId: params.originalFacultyId.toString() } : {}),
    });
    const res = await fetch(`${API_BASE}/substitutions/analyze?${query}`);
    return handleResponse(res);
  },

  async simulateAbsence(facultyId: number, date: string, dayOrder: number): Promise<any> {
    const res = await fetch(`${API_BASE}/substitutions/simulate`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ facultyId, date, dayOrder }),
    });
    return handleResponse(res);
  },

  async applySubstitution(data: any): Promise<{ message: string; substitutionId: number }> {
    const res = await fetch(`${API_BASE}/substitutions/apply`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    return handleResponse(res);
  },

  async undoSubstitution(id: number): Promise<{ message: string }> {
    const res = await fetch(`${API_BASE}/substitutions/undo/${id}`, {
      method: 'POST',
      headers: getHeaders(),
    });
    return handleResponse(res);
  },

  async getSubstitutionHistory(): Promise<{ history: any[] }> {
    const res = await fetch(`${API_BASE}/substitutions/history`);
    return handleResponse(res);
  },

  // Calendar
  async getCalendar(month?: string): Promise<{ calendar: CalendarDay[] }> {
    const query = month ? `?month=${month}` : '';
    const res = await fetch(`${API_BASE}/calendar${query}`);
    return handleResponse(res);
  },

  async getSharedCurrentDate(): Promise<SharedDateState> {
    const res = await fetch(`${API_BASE}/calendar/current-date`);
    return handleResponse(res);
  },

  async setSimulatedDate(date: string | null): Promise<{ message: string; date?: string }> {
    const res = await fetch(`${API_BASE}/calendar/simulate-date`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ date }),
    });
    return handleResponse(res);
  },

  async getWorkingSaturdays(): Promise<{ workingSaturdays: CalendarDay[] }> {
    const res = await fetch(`${API_BASE}/calendar/working-saturdays`);
    return handleResponse(res);
  },

  // Emergency Alerts
  async getAlerts(): Promise<{ alerts: EmergencyAlert[] }> {
    const res = await fetch(`${API_BASE}/alerts`, {
      headers: getHeaders(),
    });
    return handleResponse(res);
  },

  async getAlertDetail(id: number): Promise<{ alert: EmergencyAlert; replies: AlertReply[] }> {
    const res = await fetch(`${API_BASE}/alerts/${id}`, {
      headers: getHeaders(),
    });
    return handleResponse(res);
  },

  async createAlert(data: {
    title: string;
    message: string;
    program_year_key: string;
    room_no: string;
    priority: string;
  }): Promise<{ message: string; alertId: number }> {
    const res = await fetch(`${API_BASE}/alerts/create`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    return handleResponse(res);
  },

  async replyAlert(id: number, message: string): Promise<{ message: string }> {
    const res = await fetch(`${API_BASE}/alerts/${id}/reply`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ message }),
    });
    return handleResponse(res);
  },

  async updateAlertStatus(id: number, status: string): Promise<{ message: string }> {
    const res = await fetch(`${API_BASE}/alerts/${id}/status`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ status }),
    });
    return handleResponse(res);
  },

  // Combined Classes
  async getCombinedClasses(): Promise<{ combinedClasses: any[] }> {
    const res = await fetch(`${API_BASE}/combined-classes`);
    return handleResponse(res);
  },

  async createCombinedClass(data: any): Promise<{ message: string; id: number }> {
    const res = await fetch(`${API_BASE}/combined-classes/create`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    return handleResponse(res);
  },

  async deleteCombinedClass(id: number): Promise<{ message: string }> {
    const res = await fetch(`${API_BASE}/combined-classes/${id}/delete`, {
      method: 'POST',
      headers: getHeaders(),
    });
    return handleResponse(res);
  },

  // Exams
  async getExams(programYearKey?: string): Promise<{ exams: any[] }> {
    const query = programYearKey ? `?programYearKey=${programYearKey}` : '';
    const res = await fetch(`${API_BASE}/exams${query}`);
    return handleResponse(res);
  },

  async addExam(data: any): Promise<{ message: string; id: number }> {
    const res = await fetch(`${API_BASE}/exams/add`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    return handleResponse(res);
  },

  async deleteExam(id: number): Promise<{ message: string }> {
    const res = await fetch(`${API_BASE}/exams/${id}/delete`, {
      method: 'POST',
      headers: getHeaders(),
    });
    return handleResponse(res);
  },

  // Notifications
  async getNotifications(): Promise<{ notifications: AppNotification[]; unreadCount: number }> {
    const res = await fetch(`${API_BASE}/notifications`, {
      headers: getHeaders(),
    });
    return handleResponse(res);
  },

  async markNotificationRead(id: number): Promise<{ message: string }> {
    const res = await fetch(`${API_BASE}/notifications/${id}/read`, {
      method: 'POST',
      headers: getHeaders(),
    });
    return handleResponse(res);
  },

  async markAllNotificationsRead(): Promise<{ message: string }> {
    const res = await fetch(`${API_BASE}/notifications/read-all`, {
      method: 'POST',
      headers: getHeaders(),
    });
    return handleResponse(res);
  },

  // Reports
  async getWorkloadReport(): Promise<{ report: any[] }> {
    const res = await fetch(`${API_BASE}/reports/workload`, {
      headers: getHeaders(),
    });
    return handleResponse(res);
  },

  async getAuditLogs(): Promise<{ logs: any[] }> {
    const res = await fetch(`${API_BASE}/reports/audit`, {
      headers: getHeaders(),
    });
    return handleResponse(res);
  },

  // Subjects
  async getSubjects(): Promise<{ subjects: any[] }> {
    const res = await fetch(`${API_BASE}/subjects`);
    return handleResponse(res);
  },

  async getSubjectCompatibility(): Promise<{ compatibilities: any[] }> {
    const res = await fetch(`${API_BASE}/subjects/compatibility`);
    return handleResponse(res);
  },

  async addSubjectCompatibility(data: any): Promise<{ message: string }> {
    const res = await fetch(`${API_BASE}/subjects/compatibility/add`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    return handleResponse(res);
  },

  async addSubject(data: any): Promise<{ message: string }> {
    const res = await fetch(`${API_BASE}/subjects/add`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    return handleResponse(res);
  },

  // Users
  async getUsers(): Promise<{ users: User[] }> {
    const res = await fetch(`${API_BASE}/users`, {
      headers: getHeaders(),
    });
    return handleResponse(res);
  },

  async addUser(data: any): Promise<{ message: string; userId: number }> {
    const res = await fetch(`${API_BASE}/users/add`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    return handleResponse(res);
  },

  async resetUserPassword(id: number, newPassword: string): Promise<{ message: string }> {
    const res = await fetch(`${API_BASE}/users/${id}/reset-password`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ newPassword }),
    });
    return handleResponse(res);
  },

  async toggleUserStatus(id: number): Promise<{ message: string; is_active: number }> {
    const res = await fetch(`${API_BASE}/users/${id}/toggle-status`, {
      method: 'POST',
      headers: getHeaders(),
    });
    return handleResponse(res);
  },
};
