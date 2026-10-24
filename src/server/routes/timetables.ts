import express, { Request, Response } from 'express';
import { queryAll, queryOne, runSql } from '../db.js';
import { authenticateToken, requireRole, AuthUser } from './auth.js';

export const timetablesRouter = express.Router();

// GET /api/timetables/identities - returns list of all 5 timetable identities
timetablesRouter.get('/identities', (req: Request, res: Response) => {
  const identities = queryAll('SELECT * FROM timetable_identities ORDER BY key ASC');
  res.json({ identities });
});

// GET /api/timetables/master/:key - returns master timetable for a program/year
timetablesRouter.get('/master/:key', (req: Request, res: Response) => {
  const { key } = req.params;
  const identity = queryOne('SELECT * FROM timetable_identities WHERE key = ?', [key]);
  if (!identity) {
    return res.status(404).json({ error: 'Timetable identity not found.' });
  }

  const entries = queryAll(`
    SELECT m.*, s.name as subject_name, f.name as faculty_name, f.code as faculty_code
    FROM master_timetables m
    LEFT JOIN subjects s ON m.subject_code = s.code
    LEFT JOIN faculty f ON m.faculty_id = f.id
    WHERE m.program_year_key = ?
    ORDER BY m.day_order ASC, m.period_num ASC
  `, [key]);

  res.json({
    identity,
    totalEntries: entries.length,
    entries,
  });
});

// GET /api/timetables/operational - returns operational timetable for a specific date and program/year
timetablesRouter.get('/operational', (req: Request, res: Response) => {
  const { date, programYearKey } = req.query as { date?: string; programYearKey?: string };
  if (!date || !programYearKey) {
    return res.status(400).json({ error: 'date and programYearKey query parameters are required.' });
  }

  // 1. Get Day Order for this date from Academic Calendar
  const calDay = queryOne<{ day_order: number | null; event_name: string; is_holiday: number; is_working_day: number }>(
    'SELECT day_order, event_name, is_holiday, is_working_day FROM academic_calendar WHERE calendar_date = ?',
    [date]
  );

  const identity = queryOne('SELECT * FROM timetable_identities WHERE key = ?', [programYearKey]);

  if (!calDay || calDay.is_holiday === 1 || !calDay.day_order) {
    return res.json({
      identity,
      date,
      dayOrder: calDay?.day_order || null,
      isHoliday: true,
      eventName: calDay?.event_name || 'Non-instructional Day / Holiday',
      entries: [],
    });
  }

  const dayOrder = calDay.day_order;

  // 2. Fetch master timetable entries for this day order
  const masterEntries = queryAll<{
    id: number;
    day_order: number;
    period_num: number;
    subject_code: string;
    faculty_id: number | null;
    faculty_display: string | null;
    room_no: string;
    is_lab: number;
    raw_entry: string;
    subject_name?: string;
    faculty_name?: string;
  }>(`
    SELECT m.*, s.name as subject_name, f.name as faculty_name
    FROM master_timetables m
    LEFT JOIN subjects s ON m.subject_code = s.code
    LEFT JOIN faculty f ON m.faculty_id = f.id
    WHERE m.program_year_key = ? AND m.day_order = ?
    ORDER BY m.period_num ASC
  `, [programYearKey, dayOrder]);

  // 3. Fetch active operational substitutions for this date and programYearKey
  const substitutions = queryAll<{
    id: number;
    period_num: number;
    subject_code: string;
    original_faculty_id: number | null;
    substitute_faculty_id: number | null;
    is_free_hour: number;
    is_library_hour: number;
    room_no: string;
    reason: string;
    status: string;
    substitute_name?: string;
    original_name?: string;
  }>(`
    SELECT o.*, sub_f.name as substitute_name, orig_f.name as original_name
    FROM operational_substitutions o
    LEFT JOIN faculty sub_f ON o.substitute_faculty_id = sub_f.id
    LEFT JOIN faculty orig_f ON o.original_faculty_id = orig_f.id
    WHERE o.date = ? AND o.program_year_key = ? AND o.status = 'Approved'
  `, [date, programYearKey]);

  const subMap = new Map<number, (typeof substitutions)[0]>();
  for (const s of substitutions) {
    subMap.set(s.period_num, s);
  }

  // 4. Merge: operational substitution overrides master slot ONLY for operational view!
  const operationalSchedule = masterEntries.map((m) => {
    const sub = subMap.get(m.period_num);
    if (sub) {
      return {
        period_num: m.period_num,
        is_operational_change: true,
        substitution_id: sub.id,
        master_subject: m.subject_code,
        master_faculty: m.faculty_name || m.faculty_display || 'Not assigned',
        active_subject: sub.is_free_hour ? 'Free Hour' : sub.is_library_hour ? 'Library Hour' : sub.subject_code,
        active_faculty: sub.is_free_hour ? 'N/A' : sub.is_library_hour ? 'Library In-Charge' : sub.substitute_name,
        room_no: sub.room_no || m.room_no,
        reason: sub.reason,
        status: sub.status,
      };
    }

    return {
      period_num: m.period_num,
      is_operational_change: false,
      substitution_id: null,
      master_subject: m.subject_code,
      master_faculty: m.faculty_name || m.faculty_display || 'Scheduled Staff',
      active_subject: m.subject_code,
      active_faculty: m.faculty_name || m.faculty_display || 'Scheduled Staff',
      room_no: m.room_no,
      reason: null,
      status: 'Normal Master Schedule',
    };
  });

  res.json({
    identity,
    date,
    dayOrder,
    eventName: calDay.event_name,
    isHoliday: false,
    entries: operationalSchedule,
  });
});

// GET /api/timetables/import-summary - Returns full import audit and verification statistics
timetablesRouter.get('/import-summary', (req: Request, res: Response) => {
  const identities = queryAll('SELECT * FROM timetable_identities');
  const counts = queryAll<{ program_year_key: string; count: number }>(
    'SELECT program_year_key, count(*) as count FROM master_timetables GROUP BY program_year_key'
  );

  const countMap = new Map<string, number>();
  for (const c of counts) {
    countMap.set(c.program_year_key, c.count);
  }

  const summary = identities.map((id) => ({
    key: id.key,
    name: id.name,
    classCode: id.class_code,
    roomNo: id.room_no,
    department: id.department,
    hasSourceData: id.has_source_data === 1,
    statusMessage: id.status_message,
    importedEntriesCount: countMap.get(id.key) || 0,
    expectedFullWeekPeriods: 36, // 6 Day Orders * 6 Periods
    confirmedCorrections:
      id.key === 'dsa_1'
        ? ['Room number confirmed as "NLH 11" (with single space).']
        : id.key === 'dsa_2'
        ? ['Preserved lowercase "python" spelling on D.O. 3 P2.', 'Preserved exact "VAC 2" format.']
        : id.key === 'dsa_3'
        ? ['D.O. 5, Period 2 confirmed as "Naan Mudhalvaan".', 'Room confirmed as NLH09A.']
        : id.key === 'msc_1'
        ? ['Allocated faculty names: Dr.G.P, Mrs.N.M, Dr.DSP, Ms.M.K.']
        : ['Source file awaiting administrative upload.'],
  }));

  res.json({ summary });
});

// POST /api/timetables/master/:key/entry - Edit single master entry (Admin only)
timetablesRouter.post('/master/:key/entry', authenticateToken, requireRole('Admin'), (req: Request, res: Response) => {
  const user = (req as any).user as AuthUser;
  const { key } = req.params;
  const { id, day_order, period_num, subject_code, faculty_id, room_no } = req.body;

  if (!day_order || !period_num || !subject_code || !room_no) {
    return res.status(400).json({ error: 'Day order, period, subject, and room number are required.' });
  }

  // Update entry
  runSql(
    `UPDATE master_timetables 
     SET subject_code = ?, faculty_id = ?, room_no = ?, updated_at = CURRENT_TIMESTAMP
     WHERE id = ? AND program_year_key = ?`,
    [subject_code, faculty_id || null, room_no, id, key]
  );

  // Bump timetable version
  const lastVer = queryOne<{ max_v: number }>(
    'SELECT max(version_num) as max_v FROM timetable_versions WHERE program_year_key = ?',
    [key]
  )?.max_v || 1;

  runSql(
    'INSERT INTO timetable_versions (program_year_key, version_num, change_summary, changed_by) VALUES (?, ?, ?, ?)',
    [key, lastVer + 1, `Updated D.O. ${day_order} Period ${period_num} to ${subject_code} (Room ${room_no})`, user.username]
  );

  runSql(
    'INSERT INTO audit_logs (user_id, user_role, action, entity_type, entity_id, details) VALUES (?, ?, ?, ?, ?, ?)',
    [user.id, user.role, 'Update Master Timetable Entry', 'MasterTimetable', id.toString(), `Changed D.O. ${day_order} P${period_num} to ${subject_code}`]
  );

  res.json({ message: 'Master timetable entry updated successfully.' });
});

// GET /api/timetables/versions/:key - Version history
timetablesRouter.get('/versions/:key', (req: Request, res: Response) => {
  const { key } = req.params;
  const versions = queryAll('SELECT * FROM timetable_versions WHERE program_year_key = ? ORDER BY version_num DESC', [key]);
  res.json({ versions });
});
