import express, { Request, Response } from 'express';
import { queryAll, queryOne, runSql } from '../db.js';
import { authenticateToken, requireRole, AuthUser } from './auth.js';
import { evaluateCandidatesForSlot } from '../substitutionEngine.js';

export const substitutionsRouter = express.Router();

// GET /api/substitutions/analyze - Analyze slot for substitution candidates
substitutionsRouter.get('/analyze', (req: Request, res: Response) => {
  const { date, dayOrder, periodNum, subjectCode, programYearKey, originalFacultyId } = req.query as {
    date?: string;
    dayOrder?: string;
    periodNum?: string;
    subjectCode?: string;
    programYearKey?: string;
    originalFacultyId?: string;
  };

  if (!date || !dayOrder || !periodNum || !subjectCode || !programYearKey) {
    return res.status(400).json({ error: 'date, dayOrder, periodNum, subjectCode, and programYearKey are required.' });
  }

  const analysis = evaluateCandidatesForSlot({
    date,
    dayOrder: parseInt(dayOrder, 10),
    periodNum: parseInt(periodNum, 10),
    subjectCode,
    programYearKey,
    originalFacultyId: originalFacultyId ? parseInt(originalFacultyId, 10) : null,
  });

  res.json({ analysis });
});

// POST /api/substitutions/simulate - What-If absence simulation without modifying data
substitutionsRouter.post('/simulate', (req: Request, res: Response) => {
  const { facultyId, date, dayOrder } = req.body;
  if (!facultyId || !date || !dayOrder) {
    return res.status(400).json({ error: 'facultyId, date, and dayOrder are required for simulation.' });
  }

  // Find all classes scheduled for this faculty on this dayOrder
  const affectedClasses = queryAll<{
    id: number;
    program_year_key: string;
    day_order: number;
    period_num: number;
    subject_code: string;
    room_no: string;
    class_name: string;
  }>(`
    SELECT m.*, ti.name as class_name
    FROM master_timetables m
    JOIN timetable_identities ti ON m.program_year_key = ti.key
    WHERE m.faculty_id = ? AND m.day_order = ?
    ORDER BY m.period_num ASC
  `, [facultyId, dayOrder]);

  const simulations = affectedClasses.map((cls) => {
    return evaluateCandidatesForSlot({
      date,
      dayOrder,
      periodNum: cls.period_num,
      subjectCode: cls.subject_code,
      programYearKey: cls.program_year_key,
      originalFacultyId: facultyId,
    });
  });

  res.json({
    simulationDate: date,
    simulatedFacultyId: facultyId,
    dayOrder,
    totalAffectedSlots: affectedClasses.length,
    simulations,
  });
});

// POST /api/substitutions/apply - Admin applies operational substitution
substitutionsRouter.post('/apply', authenticateToken, requireRole('Admin'), (req: Request, res: Response) => {
  const user = (req as any).user as AuthUser;
  const {
    date,
    programYearKey,
    dayOrder,
    periodNum,
    subjectCode,
    originalFacultyId,
    substituteFacultyId,
    isFreeHour,
    isLibraryHour,
    roomNo,
    reason,
    leaveRequestId,
    notes,
  } = req.body;

  if (!date || !programYearKey || !dayOrder || !periodNum || !subjectCode || !reason) {
    return res.status(400).json({ error: 'Missing required substitution parameters.' });
  }

  if (!isFreeHour && !isLibraryHour && !substituteFacultyId) {
    return res.status(400).json({ error: 'Please select a substitute faculty member or specify Free Hour / Library Hour.' });
  }

  // Check if an operational substitution already exists for this slot on this date
  const existing = queryOne(
    'SELECT id FROM operational_substitutions WHERE date = ? AND program_year_key = ? AND period_num = ? AND status = ?',
    [date, programYearKey, periodNum, 'Approved']
  );

  if (existing) {
    return res.status(400).json({ error: 'An active operational substitution already exists for this slot on this date.' });
  }

  // If assigning a faculty, verify they don't have a conflict
  if (substituteFacultyId && !isFreeHour && !isLibraryHour) {
    const analysis = evaluateCandidatesForSlot({
      date,
      dayOrder,
      periodNum,
      subjectCode,
      programYearKey,
      originalFacultyId,
    });

    const candidate = analysis.eligibleCandidates.find((c) => c.facultyId === substituteFacultyId);
    if (!candidate) {
      const rejected = analysis.rejectedCandidates.find((c) => c.facultyId === substituteFacultyId);
      return res.status(400).json({
        error: `Cannot assign faculty: ${rejected ? rejected.rejectionReason : 'Faculty is ineligible or has schedule conflicts.'}`,
      });
    }
  }

  const result = runSql(
    `INSERT INTO operational_substitutions (
      date, program_year_key, day_order, period_num, subject_code,
      original_faculty_id, substitute_faculty_id, is_free_hour, is_library_hour,
      room_no, reason, leave_request_id, status, created_by, approved_by, notes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Approved', ?, ?, ?)`,
    [
      date,
      programYearKey,
      dayOrder,
      periodNum,
      subjectCode,
      originalFacultyId || null,
      isFreeHour || isLibraryHour ? null : substituteFacultyId,
      isFreeHour ? 1 : 0,
      isLibraryHour ? 1 : 0,
      roomNo || 'Classroom',
      reason,
      leaveRequestId || null,
      user.id,
      user.id,
      notes || null,
    ]
  );

  const subId = result.lastInsertRowid;

  // Send notifications to CR, Faculty, and Students
  const ttIdentity = queryOne<{ name: string }>('SELECT name FROM timetable_identities WHERE key = ?', [programYearKey]);
  const subFacultyName = isFreeHour
    ? 'Free Hour'
    : isLibraryHour
    ? 'Library Hour'
    : queryOne<{ name: string }>('SELECT name FROM faculty WHERE id = ?', [substituteFacultyId])?.name || 'Substitute';

  runSql(
    `INSERT INTO notifications (user_id, recipient_role, title, message, type, related_entity_type, related_entity_id)
     VALUES (NULL, 'All', 'Operational Timetable Change', ?, 'Substitution', 'operational_sub', ?)`,
    [
      `Period ${periodNum} in ${ttIdentity?.name || programYearKey} on ${date}: Substitute assigned is ${subFacultyName}.`,
      subId,
    ]
  );

  runSql(
    'INSERT INTO audit_logs (user_id, user_role, action, entity_type, entity_id, details) VALUES (?, ?, ?, ?, ?, ?)',
    [
      user.id,
      user.role,
      'Apply Operational Substitution',
      'OperationalSubstitution',
      subId.toString(),
      `Assigned ${subFacultyName} for ${programYearKey} P${periodNum} on ${date}`,
    ]
  );

  res.json({ message: 'Operational substitution applied successfully.', substitutionId: subId });
});

// POST /api/substitutions/undo/:id - Admin reverts operational substitution
substitutionsRouter.post('/undo/:id', authenticateToken, requireRole('Admin'), (req: Request, res: Response) => {
  const user = (req as any).user as AuthUser;
  const { id } = req.params;

  const sub = queryOne<{ id: number; program_year_key: string; period_num: number; date: string; status: string }>(
    'SELECT * FROM operational_substitutions WHERE id = ?',
    [id]
  );

  if (!sub) {
    return res.status(404).json({ error: 'Operational substitution not found.' });
  }

  if (sub.status === 'Reverted') {
    return res.status(400).json({ error: 'This substitution has already been reverted.' });
  }

  runSql(
    `UPDATE operational_substitutions 
     SET status = 'Reverted', restored_at = CURRENT_TIMESTAMP, restored_by = ?
     WHERE id = ?`,
    [user.id, id]
  );

  runSql(
    'INSERT INTO audit_logs (user_id, user_role, action, entity_type, entity_id, details) VALUES (?, ?, ?, ?, ?, ?)',
    [
      user.id,
      user.role,
      'Revert Operational Substitution',
      'OperationalSubstitution',
      id,
      `Reverted operational change for ${sub.program_year_key} P${sub.period_num} on ${sub.date}. Restored to master timetable.`,
    ]
  );

  res.json({ message: 'Operational substitution reverted. Schedule restored to original master timetable.' });
});

// GET /api/substitutions/history - View full substitution audit history
substitutionsRouter.get('/history', (req: Request, res: Response) => {
  const history = queryAll(`
    SELECT o.*, ti.name as class_name, orig.name as original_faculty_name, sub.name as substitute_faculty_name,
           u_app.full_name as approved_by_name, u_res.full_name as restored_by_name
    FROM operational_substitutions o
    JOIN timetable_identities ti ON o.program_year_key = ti.key
    LEFT JOIN faculty orig ON o.original_faculty_id = orig.id
    LEFT JOIN faculty sub ON o.substitute_faculty_id = sub.id
    LEFT JOIN users u_app ON o.approved_by = u_app.id
    LEFT JOIN users u_res ON o.restored_by = u_res.id
    ORDER BY o.date DESC, o.period_num ASC
  `);

  res.json({ history });
});
