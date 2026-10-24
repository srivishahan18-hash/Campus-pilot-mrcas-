import { queryAll, queryOne } from './db.js';

export interface CandidateEvaluation {
  facultyId: number;
  facultyCode: string;
  facultyName: string;
  department: string;
  priority: 1 | 2 | 3; // 1 = Direct/Related Subject, 2 = Available General, 3 = Free/Library Hour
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

export function evaluateCandidatesForSlot(params: {
  date: string;
  dayOrder: number;
  periodNum: number;
  subjectCode: string;
  programYearKey: string;
  originalFacultyId?: number | null;
}): SubstitutionAnalysis {
  const { date, dayOrder, periodNum, subjectCode, programYearKey, originalFacultyId } = params;

  // 1. Get Class Details
  const ttIdentity = queryOne<{ name: string; room_no: string }>(
    'SELECT name, room_no FROM timetable_identities WHERE key = ?',
    [programYearKey]
  );
  const className = ttIdentity ? ttIdentity.name : programYearKey;
  const roomNo = ttIdentity ? ttIdentity.room_no : 'Classroom';

  // 2. Get Subject Details
  const subjectRow = queryOne<{ name: string }>('SELECT name FROM subjects WHERE code = ?', [subjectCode]);
  const subjectName = subjectRow ? subjectRow.name : subjectCode;

  // 3. Get Original Faculty if provided
  let originalFaculty = null;
  if (originalFacultyId) {
    const fRow = queryOne<{ id: number; code: string; name: string }>(
      'SELECT id, code, name FROM faculty WHERE id = ?',
      [originalFacultyId]
    );
    if (fRow) {
      originalFaculty = { id: fRow.id, code: fRow.code, name: fRow.name };
    }
  }

  // 4. Query all active faculty
  const allFaculty = queryAll<{
    id: number;
    code: string;
    name: string;
    department: string;
    max_weekly_periods: number;
  }>('SELECT id, code, name, department, max_weekly_periods FROM faculty WHERE is_active = 1');

  // 5. Query subject compatibility
  const compatibilities = queryAll<{
    subject_b: string;
    compatibility_type: string;
  }>('SELECT subject_b, compatibility_type FROM subject_compatibility WHERE subject_a = ?', [subjectCode]);

  const directCompatSubjects = new Set(
    compatibilities.filter((c) => c.compatibility_type === 'Direct').map((c) => c.subject_b)
  );
  directCompatSubjects.add(subjectCode);

  const relatedCompatSubjects = new Set(
    compatibilities.filter((c) => c.compatibility_type === 'Related').map((c) => c.subject_b)
  );

  // 6. Query faculty subject mappings
  const facultyMappings = queryAll<{
    faculty_id: number;
    subject_code: string;
  }>('SELECT faculty_id, subject_code FROM faculty_subject_mappings');

  const facultySubjectsMap = new Map<number, Set<string>>();
  for (const m of facultyMappings) {
    if (!facultySubjectsMap.has(m.faculty_id)) {
      facultySubjectsMap.set(m.faculty_id, new Set());
    }
    facultySubjectsMap.get(m.faculty_id)!.add(m.subject_code);
  }

  // 7. Check Timetable Schedule Conflicts (master_timetables for dayOrder & periodNum across all classes)
  const masterConflicts = queryAll<{
    faculty_id: number;
    program_year_key: string;
    subject_code: string;
    room_no: string;
  }>(
    'SELECT faculty_id, program_year_key, subject_code, room_no FROM master_timetables WHERE day_order = ? AND period_num = ? AND faculty_id IS NOT NULL',
    [dayOrder, periodNum]
  );

  const facultyMasterConflictMap = new Map<number, string>();
  for (const mc of masterConflicts) {
    const conflictIdentity = queryOne<{ name: string }>('SELECT name FROM timetable_identities WHERE key = ?', [
      mc.program_year_key,
    ]);
    const cName = conflictIdentity ? conflictIdentity.name : mc.program_year_key;
    facultyMasterConflictMap.set(
      mc.faculty_id,
      `Scheduled to teach ${mc.subject_code} in ${cName} (Room ${mc.room_no}) during Period ${periodNum}`
    );
  }

  // 8. Check Operational Substitution Conflicts on this date & periodNum
  const opConflicts = queryAll<{
    substitute_faculty_id: number;
    program_year_key: string;
    subject_code: string;
    room_no: string;
  }>(
    `SELECT substitute_faculty_id, program_year_key, subject_code, room_no 
     FROM operational_substitutions 
     WHERE date = ? AND period_num = ? AND status = 'Approved' AND substitute_faculty_id IS NOT NULL`,
    [date, periodNum]
  );

  const facultyOpConflictMap = new Map<number, string>();
  for (const oc of opConflicts) {
    const conflictIdentity = queryOne<{ name: string }>('SELECT name FROM timetable_identities WHERE key = ?', [
      oc.program_year_key,
    ]);
    const cName = conflictIdentity ? conflictIdentity.name : oc.program_year_key;
    facultyOpConflictMap.set(
      oc.substitute_faculty_id,
      `Already assigned as operational substitute for ${cName} (${oc.subject_code}, Room ${oc.room_no}) during Period ${periodNum}`
    );
  }

  // 9. Check Approved Leaves on this date
  const leaves = queryAll<{
    faculty_id: number;
    leave_type: string;
    period_num: number | null;
  }>(
    `SELECT faculty_id, leave_type, period_num 
     FROM leave_requests 
     WHERE leave_date = ? AND status = 'Approved'`,
    [date]
  );

  const facultyLeaveMap = new Map<number, string>();
  for (const l of leaves) {
    if (l.leave_type === 'Full-Day' || l.period_num === periodNum) {
      facultyLeaveMap.set(
        l.faculty_id,
        l.leave_type === 'Full-Day'
          ? 'On approved full-day leave on this date'
          : `On approved period-specific leave during Period ${periodNum}`
      );
    }
  }

  // 10. Calculate current weekly workload from master timetables + operational changes
  const workloadMap = calculateFacultyWeeklyWorkload();

  // Evaluate each faculty candidate
  const candidates: CandidateEvaluation[] = [];

  for (const fac of allFaculty) {
    // Check if original faculty
    if (originalFacultyId && fac.id === originalFacultyId) {
      candidates.push({
        facultyId: fac.id,
        facultyCode: fac.code,
        facultyName: fac.name,
        department: fac.department,
        priority: 2,
        matchType: 'Conflicted / Unavailable',
        isEligible: false,
        rejectionReason: 'Original absent faculty member requesting substitution.',
        evaluationNotes: 'Cannot substitute for own class.',
        currentWeeklyPeriods: workloadMap.get(fac.id) || 0,
        maxWeeklyPeriods: fac.max_weekly_periods,
        dailyPeriodsToday: 0,
        impactScore: 999,
      });
      continue;
    }

    // Check Leave
    if (facultyLeaveMap.has(fac.id)) {
      candidates.push({
        facultyId: fac.id,
        facultyCode: fac.code,
        facultyName: fac.name,
        department: fac.department,
        priority: 2,
        matchType: 'Conflicted / Unavailable',
        isEligible: false,
        rejectionReason: facultyLeaveMap.get(fac.id)!,
        evaluationNotes: 'Faculty is on approved leave.',
        currentWeeklyPeriods: workloadMap.get(fac.id) || 0,
        maxWeeklyPeriods: fac.max_weekly_periods,
        dailyPeriodsToday: 0,
        impactScore: 999,
      });
      continue;
    }

    // Check Operational Conflict
    if (facultyOpConflictMap.has(fac.id)) {
      candidates.push({
        facultyId: fac.id,
        facultyCode: fac.code,
        facultyName: fac.name,
        department: fac.department,
        priority: 2,
        matchType: 'Conflicted / Unavailable',
        isEligible: false,
        rejectionReason: facultyOpConflictMap.get(fac.id)!,
        evaluationNotes: 'Conflict with another active substitution on the same date and period.',
        currentWeeklyPeriods: workloadMap.get(fac.id) || 0,
        maxWeeklyPeriods: fac.max_weekly_periods,
        dailyPeriodsToday: 0,
        impactScore: 999,
      });
      continue;
    }

    // Check Master Timetable Conflict
    if (facultyMasterConflictMap.has(fac.id)) {
      candidates.push({
        facultyId: fac.id,
        facultyCode: fac.code,
        facultyName: fac.name,
        department: fac.department,
        priority: 2,
        matchType: 'Conflicted / Unavailable',
        isEligible: false,
        rejectionReason: facultyMasterConflictMap.get(fac.id)!,
        evaluationNotes: 'Timetable conflict with regular teaching schedule.',
        currentWeeklyPeriods: workloadMap.get(fac.id) || 0,
        maxWeeklyPeriods: fac.max_weekly_periods,
        dailyPeriodsToday: 0,
        impactScore: 999,
      });
      continue;
    }

    // Calculate match type
    const subjects = facultySubjectsMap.get(fac.id) || new Set();
    let priority: 1 | 2 = 2;
    let matchType: CandidateEvaluation['matchType'] = 'Department Faculty (General)';
    let matchBonus = 50;

    let hasDirect = false;
    for (const sub of subjects) {
      if (directCompatSubjects.has(sub)) {
        hasDirect = true;
        break;
      }
    }

    if (hasDirect) {
      priority = 1;
      matchType = 'Direct Subject Match';
      matchBonus = 0;
    } else {
      let hasRelated = false;
      for (const sub of subjects) {
        if (relatedCompatSubjects.has(sub)) {
          hasRelated = true;
          break;
        }
      }
      if (hasRelated) {
        priority = 1;
        matchType = 'Related Subject Match';
        matchBonus = 25;
      }
    }

    // Count daily periods on this dayOrder
    const dailyPeriods = queryOne<{ count: number }>(
      'SELECT count(*) as count FROM master_timetables WHERE faculty_id = ? AND day_order = ?',
      [fac.id, dayOrder]
    )?.count || 0;

    const currentWeekly = workloadMap.get(fac.id) || 0;
    const maxWeekly = fac.max_weekly_periods || 20;

    // Calculate Workload Impact Score (Lower is better!)
    // Formula: (Workload Utilization * 40) + Subject Match Penalty (0/25/50) + (Daily Periods * 8)
    const workloadRatio = maxWeekly > 0 ? currentWeekly / maxWeekly : 0.5;
    const impactScore = Math.round((workloadRatio * 40 + matchBonus + dailyPeriods * 8) * 10) / 10;

    const notes =
      priority === 1
        ? `${matchType}: Qualified in ${subjectCode}. Free during Period ${periodNum}. Current workload: ${currentWeekly}/${maxWeekly} periods.`
        : `Available general faculty. Free during Period ${periodNum}. Current workload: ${currentWeekly}/${maxWeekly} periods.`;

    candidates.push({
      facultyId: fac.id,
      facultyCode: fac.code,
      facultyName: fac.name,
      department: fac.department,
      priority,
      matchType,
      isEligible: true,
      rejectionReason: null,
      evaluationNotes: notes,
      currentWeeklyPeriods: currentWeekly,
      maxWeeklyPeriods: maxWeekly,
      dailyPeriodsToday: dailyPeriods,
      impactScore,
    });
  }

  // Sort eligible candidates: Priority 1 first, then lowest impact score
  const eligibleCandidates = candidates
    .filter((c) => c.isEligible)
    .sort((a, b) => {
      if (a.priority !== b.priority) return a.priority - b.priority;
      return a.impactScore - b.impactScore;
    });

  const rejectedCandidates = candidates.filter((c) => !c.isEligible);

  // Suggested Action
  let suggestedAction: SubstitutionAnalysis['suggestedAction'];
  if (eligibleCandidates.length > 0) {
    const top = eligibleCandidates[0];
    suggestedAction = {
      actionType: 'Assign_Faculty',
      recommendedCandidate: top,
      reasoning: `Recommended ${top.facultyName} (${top.matchType}) with lowest impact score (${top.impactScore}) and 0 schedule conflicts.`,
    };
  } else {
    suggestedAction = {
      actionType: 'Propose_Free_Hour',
      recommendedCandidate: null,
      reasoning:
        'No eligible faculty members are free during this period without confirmed timetable or leave conflicts. Proposing Free Hour or Library Hour for administrator approval.',
    };
  }

  return {
    date,
    dayOrder,
    periodNum,
    programYearKey,
    className,
    roomNo,
    subjectCode,
    subjectName,
    originalFaculty,
    eligibleCandidates,
    rejectedCandidates,
    suggestedAction,
  };
}

export function calculateFacultyWeeklyWorkload(): Map<number, number> {
  // Pure weekly period count from master timetables (avoiding double-counting combined classes)
  const masterCounts = queryAll<{ faculty_id: number; period_count: number }>(`
    SELECT faculty_id, count(*) as period_count
    FROM master_timetables
    WHERE faculty_id IS NOT NULL
    GROUP BY faculty_id
  `);

  const workloadMap = new Map<number, number>();
  for (const mc of masterCounts) {
    workloadMap.set(mc.faculty_id, mc.period_count);
  }

  return workloadMap;
}
