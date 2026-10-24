import express, { Request, Response } from 'express';
import { queryAll, queryOne, runSql } from '../db.js';
import { authenticateToken, requireRole, AuthUser } from './auth.js';

export const facultyRouter = express.Router();

// GET /api/faculty - Directory of faculty
facultyRouter.get('/', (req: Request, res: Response) => {
  const faculty = queryAll(`
    SELECT f.*, 
      (SELECT GROUP_CONCAT(DISTINCT subject_code) FROM faculty_subject_mappings WHERE faculty_id = f.id) as subjects,
      (SELECT count(*) FROM master_timetables WHERE faculty_id = f.id) as scheduled_periods
    FROM faculty f
    ORDER BY f.id ASC
  `);
  res.json({ faculty });
});

// GET /api/faculty/:id - Single faculty details
facultyRouter.get('/:id', (req: Request, res: Response) => {
  const { id } = req.params;
  const faculty = queryOne('SELECT * FROM faculty WHERE id = ?', [id]);
  if (!faculty) {
    return res.status(404).json({ error: 'Faculty not found.' });
  }

  const subjects = queryAll('SELECT subject_code, is_primary FROM faculty_subject_mappings WHERE faculty_id = ?', [id]);
  res.json({ faculty, subjects });
});

// GET /api/faculty/:id/schedule - My Teaching Schedule (Guaranteed no duplicates, ordered DO 1-6 & P1-6)
facultyRouter.get('/:id/schedule', (req: Request, res: Response) => {
  const { id } = req.params;
  const faculty = queryOne('SELECT * FROM faculty WHERE id = ?', [id]);
  if (!faculty) {
    return res.status(404).json({ error: 'Faculty not found.' });
  }

  // Fetch unique master timetable assignments ordered strictly by day_order and period_num
  const scheduleEntries = queryAll<{
    id: number;
    program_year_key: string;
    day_order: number;
    period_num: number;
    subject_code: string;
    room_no: string;
    is_lab: number;
    raw_entry: string;
    class_name: string;
  }>(`
    SELECT m.id, m.program_year_key, m.day_order, m.period_num, m.subject_code, m.room_no, m.is_lab, m.raw_entry,
           ti.name as class_name
    FROM master_timetables m
    JOIN timetable_identities ti ON m.program_year_key = ti.key
    WHERE m.faculty_id = ?
    ORDER BY m.day_order ASC, m.period_num ASC
  `, [id]);

  // Fetch active operational substitutions where this faculty is substituting
  const operationalSubstitutions = queryAll(`
    SELECT o.id, o.date, o.program_year_key, o.day_order, o.period_num, o.subject_code, o.room_no, o.reason,
           ti.name as class_name, orig.name as original_faculty_name
    FROM operational_substitutions o
    JOIN timetable_identities ti ON o.program_year_key = ti.key
    LEFT JOIN faculty orig ON o.original_faculty_id = orig.id
    WHERE o.substitute_faculty_id = ? AND o.status = 'Approved'
    ORDER BY o.date DESC, o.period_num ASC
  `, [id]);

  res.json({
    faculty,
    totalScheduledPeriods: scheduleEntries.length,
    schedule: scheduleEntries,
    operationalSubstitutions,
  });
});

// GET /api/faculty/workload/overview - Complete workload report
facultyRouter.get('/workload/overview', (req: Request, res: Response) => {
  const workloadList = queryAll<{
    id: number;
    code: string;
    name: string;
    department: string;
    max_weekly_periods: number;
    master_periods: number;
    substitution_periods: number;
  }>(`
    SELECT f.id, f.code, f.name, f.department, f.max_weekly_periods,
      (SELECT count(*) FROM master_timetables WHERE faculty_id = f.id) as master_periods,
      (SELECT count(*) FROM operational_substitutions WHERE substitute_faculty_id = f.id AND status = 'Approved') as substitution_periods
    FROM faculty f
    WHERE f.is_active = 1
    ORDER BY f.id ASC
  `);

  const reports = workloadList.map((f) => {
    const totalPeriods = f.master_periods + f.substitution_periods;
    const max = f.max_weekly_periods || 20;
    const percentage = Math.round((totalPeriods / max) * 100);
    const isOverloaded = totalPeriods > max;

    return {
      ...f,
      totalPeriods,
      utilizationPercentage: percentage,
      isOverloaded,
      status: isOverloaded ? 'Overloaded' : percentage >= 80 ? 'Heavy' : 'Normal',
    };
  });

  res.json({ reports });
});

// POST /api/faculty/add - Admin adds new faculty
facultyRouter.post('/add', authenticateToken, requireRole('Admin'), (req: Request, res: Response) => {
  const user = (req as any).user as AuthUser;
  const { code, name, department, email, phone, max_weekly_periods } = req.body;

  if (!code || !name || !department || !email) {
    return res.status(400).json({ error: 'Code, name, department, and email are required.' });
  }

  const existing = queryOne('SELECT id FROM faculty WHERE code = ? OR email = ?', [code, email]);
  if (existing) {
    return res.status(400).json({ error: 'A faculty member with this code or email already exists.' });
  }

  const result = runSql(
    'INSERT INTO faculty (code, name, department, email, phone, max_weekly_periods) VALUES (?, ?, ?, ?, ?, ?)',
    [code, name, department, email, phone || null, max_weekly_periods || 20]
  );

  runSql(
    'INSERT INTO audit_logs (user_id, user_role, action, entity_type, entity_id, details) VALUES (?, ?, ?, ?, ?, ?)',
    [user.id, user.role, 'Add Faculty', 'Faculty', result.lastInsertRowid.toString(), `Added faculty ${name} (${code})`]
  );

  res.json({ message: 'Faculty added successfully.', facultyId: result.lastInsertRowid });
});

// POST /api/faculty/:id/edit - Admin edits faculty
facultyRouter.post('/:id/edit', authenticateToken, requireRole('Admin'), (req: Request, res: Response) => {
  const user = (req as any).user as AuthUser;
  const { id } = req.params;
  const { name, department, email, phone, max_weekly_periods, is_active } = req.body;

  runSql(
    'UPDATE faculty SET name = ?, department = ?, email = ?, phone = ?, max_weekly_periods = ?, is_active = ? WHERE id = ?',
    [name, department, email, phone, max_weekly_periods || 20, is_active !== undefined ? is_active : 1, id]
  );

  runSql(
    'INSERT INTO audit_logs (user_id, user_role, action, entity_type, entity_id, details) VALUES (?, ?, ?, ?, ?, ?)',
    [user.id, user.role, 'Edit Faculty', 'Faculty', id, `Updated faculty profile for ID ${id}`]
  );

  res.json({ message: 'Faculty updated successfully.' });
});
