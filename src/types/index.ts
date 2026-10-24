export type UserRole = 'Admin' | 'Faculty' | 'CR' | 'Student';

export interface User {
  id: number;
  username: string;
  email: string;
  role: UserRole;
  full_name: string;
  faculty_id: number | null;
  faculty_name?: string;
  faculty_code?: string;
  is_active: number;
}

export interface TimetableIdentity {
  key: string;
  name: string;
  class_code: string;
  room_no: string;
  department: string;
  has_source_data: number;
  status_message: string;
}

export interface MasterTimetableEntry {
  id: number;
  program_year_key: string;
  day_order: number;
  period_num: number;
  subject_code: string;
  subject_name?: string;
  faculty_id: number | null;
  faculty_name?: string;
  faculty_code?: string;
  faculty_display?: string | null;
  room_no: string;
  is_lab: number;
  raw_entry: string;
  is_uncertain: number;
  review_notes?: string;
}

export interface OperationalTimetableEntry {
  period_num: number;
  is_operational_change: boolean;
  substitution_id: number | null;
  master_subject: string;
  master_faculty: string;
  active_subject: string;
  active_faculty: string;
  room_no: string;
  reason: string | null;
  status: string;
}

export interface CandidateEvaluation {
  facultyId: number;
  facultyCode: string;
  facultyName: string;
  department: string;
  priority: 1 | 2 | 3;
  matchType: 'Direct Subject Match' | 'Related Subject Match' | 'Department Faculty (General)' | 'Conflicted / Unavailable';
  isEligible: boolean;
  rejectionReason: string | null;
  evaluationNotes: string;
  currentWeeklyPeriods: number;
  maxWeeklyPeriods: number;
  dailyPeriodsToday: number;
  impactScore: number;
}

export interface SubstitutionAnalysis {
  date: string;
  dayOrder: number;
  periodNum: number;
  programYearKey: string;
  className: string;
  roomNo: string;
  subjectCode: string;
  subjectName: string;
  originalFaculty: {
    id: number | null;
    code: string;
    name: string;
  } | null;
  eligibleCandidates: CandidateEvaluation[];
  rejectedCandidates: CandidateEvaluation[];
  suggestedAction: {
    actionType: 'Assign_Faculty' | 'Propose_Free_Hour' | 'Propose_Library_Hour';
    recommendedCandidate: CandidateEvaluation | null;
    reasoning: string;
  };
}

export interface LeaveRequest {
  id: number;
  faculty_id: number;
  faculty_name: string;
  faculty_code: string;
  department: string;
  leave_date: string;
  leave_type: 'Full-Day' | 'Period-Specific';
  day_order: number;
  period_num: number | null;
  subject_code: string | null;
  reason: string;
  additional_notes: string | null;
  status: 'Pending' | 'Approved' | 'Rejected' | 'Cancelled';
  reviewed_by: number | null;
  reviewer_name: string | null;
  review_comment: string | null;
  created_at: string;
}

export interface CalendarDay {
  id: number;
  calendar_date: string;
  day_name: string;
  day_order: number | null;
  event_name: string | null;
  day_count: number | null;
  is_working_day: number;
  is_holiday: number;
  is_working_saturday: number;
  category: string;
}

export interface SharedDateState {
  currentDate: string;
  timeZone: string;
  dayName: string;
  dayOrder: number | null;
  eventName: string | null;
  dayCount: number | null;
  isWorkingDay: boolean;
  isHoliday: boolean;
  isWorkingSaturday: boolean;
  isSimulated: boolean;
}

export interface EmergencyAlert {
  id: number;
  title: string;
  message: string;
  program_year_key: string;
  class_name: string;
  room_no: string;
  priority: 'Low' | 'Medium' | 'High' | 'Critical';
  status: 'Open' | 'In Progress' | 'Resolved';
  created_by: number;
  creator_name: string;
  creator_role: string;
  created_at: string;
  updated_at: string;
  reply_count?: number;
}

export interface AlertReply {
  id: number;
  alert_id: number;
  user_id: number;
  user_name: string;
  user_role: string;
  message: string;
  created_at: string;
}

export interface AppNotification {
  id: number;
  user_id: number | null;
  recipient_role: string;
  title: string;
  message: string;
  type: string;
  related_entity_type: string | null;
  related_entity_id: number | null;
  is_read: number;
  created_at: string;
}

export interface Faculty {
  id: number;
  code: string;
  name: string;
  department: string;
  email: string;
  phone: string | null;
  max_weekly_periods: number;
  is_active: number;
  subjects?: string;
  scheduled_periods?: number;
}
