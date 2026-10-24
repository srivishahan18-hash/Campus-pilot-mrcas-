import express, { Request, Response } from 'express';
import { queryAll, queryOne, runSql } from '../db.js';
import { authenticateToken, requireRole, AuthUser } from './auth.js';

export const leavesRouter = express.Router();

// GET /api/leaves - List leave requests (Admin sees all; Faculty sees own)
leavesRouter.get('/', authenticateToken, (req: Request, res: Response) => {
  const user = (req as any).user as AuthUser;
  let leaves;

  if (user.role === 'Admin') {
    leaves = queryAll(`
      SELECT l.*, f.name as faculty_name, f.code as faculty_code, f.department,
             rev.full_name as reviewer_name
      FROM leave_requests l
      JOIN faculty f ON l.faculty_id = f.id
      LEFT JOIN users rev ON l.reviewed_by = rev.id
      ORDER BY l.created_at DESC
    `);
  } else if (user.role === 'Faculty') {
    leaves = queryAll(`
      SELECT l.*, f.name as faculty_name, f.code as faculty_code, f.department,
             rev.full_name as reviewer_name
      FROM leave_requests l
      JOIN faculty f ON l.faculty_id = f.id
      LEFT JOIN users rev ON l.reviewed_by = rev.id
      WHERE l.faculty_id = ?
      ORDER BY l.created_at DESC
    `, [user.faculty_id]);
  } else {
    return res.status(403).json({ error: 'Access denied.' });
  }

  res.json({ leaves });
});

// GET /api/leaves/:id/affected-slots - Returns all master timetable slots affected by this leave
leavesRouter.get('/:id/affected-slots', authenticateToken, (req: Request, res: Response) => {
  const { id } = req.params;
  const leave = queryOne<{
    id: number;
    faculty_id: number;
    leave_date: string;
    leave_type: string;
    day_order: number;
    period_num: number | null;
  }>('SELECT * FROM leave_requests WHERE id = ?', [id]);

  if (!leave) {
    return res.status(404).json({ error: 'Leave request not found.' });
  }

  let affectedSlots;
  if (leave.leave_type === 'Period-Specific' && leave.period_num) {
    affectedSlots = queryAll(`
      SELECT m.*, ti.name as class_name, ti.room_no as class_room
      FROM master_timetables m
      JOIN timetable_identities ti ON m.program_year_key = ti.key
      WHERE m.faculty_id = ? AND m.day_order = ? AND m.period_num = ?
    `, [leave.faculty_id, leave.day_order, leave.period_num]);
  } else {
    // Full day: all periods on this day order
    affectedSlots = queryAll(`
      SELECT m.*, ti.name as class_name, ti.room_no as class_room
      FROM master_timetables m
      JOIN timetable_identities ti ON m.program_year_key = ti.key
      WHERE m.faculty_id = ? AND m.day_order = ?
      ORDER BY m.period_num ASC
    `, [leave.faculty_id, leave.day_order]);
  }

  res.json({ leave, affectedSlots });
});

// POST /api/leaves/submit - Faculty submits leave request
leavesRouter.post('/submit', authenticateToken, (req: Request, res: Response) => {
  const user = (req as any).user as AuthUser;
  if (user.role !== 'Faculty' && user.role !== 'Admin') {
    return res.status(403).json({ error: 'Only faculty members can submit leave requests.' });
  }

  const {
    faculty_id: reqFacultyId,
    leave_date,
    leave_type,
    day_order,
    period_num,
    subject_code,
    reason,
    additional_notes,
  } = req.body;

  // Prevent impersonation: Faculty user MUST use their authenticated faculty_id!
  const effectiveFacultyId = user.role === 'Faculty' ? user.faculty_id : (reqFacultyId || user.faculty_id);
  if (!effectiveFacultyId) {
    return res.status(400).json({ error: 'No faculty profile associated with this account.' });
  }

  if (!leave_date || !leave_type || !day_order || !reason) {
    return res.status(400).json({ error: 'Date, leave type, day order, and reason are required.' });
  }

  if (leave_type === 'Period-Specific' && !period_num) {
    return res.status(400).json({ error: 'Period number (1 to 6) is required for period-specific leave.' });
  }

  const result = runSql(
    `INSERT INTO leave_requests (faculty_id, leave_date, leave_type, day_order, period_num, subject_code, reason, additional_notes, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Pending')`,
    [effectiveFacultyId, leave_date, leave_type, day_order, period_num || null, subject_code || null, reason, additional_notes || null]
  );

  const faculty = queryOne<{ name: string }>('SELECT name FROM faculty WHERE id = ?', [effectiveFacultyId]);

  // Send in-app notification to Admin
  runSql(
    `INSERT INTO notifications (user_id, recipient_role, title, message, type, related_entity_type, related_entity_id)
     VALUES (NULL, 'Admin', 'New Faculty Leave Request', ?, 'Leave', 'leave_request', ?)`,
    [`${faculty?.name || 'Faculty'} submitted ${leave_type} leave request for ${leave_date} (D.O. ${day_order}).`, result.lastInsertRowid]
  );

  runSql(
    'INSERT INTO audit_logs (user_id, user_role, action, entity_type, entity_id, details) VALUES (?, ?, ?, ?, ?, ?)',
    [user.id, user.role, 'Submit Leave Request', 'LeaveRequest', result.lastInsertRowid.toString(), `${leave_type} leave for ${leave_date}`]
  );

  res.json({ message: 'Leave request submitted successfully.', leaveId: result.lastInsertRowid });
});

// POST /api/leaves/:id/review - Admin approves or rejects leave request
leavesRouter.post('/:id/review', authenticateToken, requireRole('Admin'), (req: Request, res: Response) => {
  const user = (req as any).user as AuthUser;
  const { id } = req.params;
  const { decision, review_comment } = req.body; // decision: 'Approved' | 'Rejected'

  if (!['Approved', 'Rejected'].includes(decision)) {
    return res.status(400).json({ error: "Decision must be 'Approved' or 'Rejected'." });
  }

  const leave = queryOne<{ id: number; faculty_id: number; leave_date: string; day_order: number; leave_type: string }>(
    'SELECT * FROM leave_requests WHERE id = ?',
    [id]
  );

  if (!leave) {
    return res.status(404).json({ error: 'Leave request not found.' });
  }

  runSql(
    `UPDATE leave_requests 
     SET status = ?, reviewed_by = ?, review_comment = ?, reviewed_at = CURRENT_TIMESTAMP
     WHERE id = ?`,
    [decision, user.id, review_comment || null, id]
  );

  // Notify faculty member
  const facultyUser = queryOne<{ id: number }>('SELECT id FROM users WHERE faculty_id = ?', [leave.faculty_id]);
  if (facultyUser) {
    runSql(
      `INSERT INTO notifications (user_id, recipient_role, title, message, type, related_entity_type, related_entity_id)
       VALUES (?, 'Faculty', ?, ?, 'Leave', 'leave_request', ?)`,
      [
        facultyUser.id,
        `Leave Request ${decision}`,
        `Your ${leave.leave_type} leave request for ${leave.leave_date} has been ${decision.toLowerCase()}.${review_comment ? ' Comment: ' + review_comment : ''}`,
        id,
      ]
    );
  }

  runSql(
    'INSERT INTO audit_logs (user_id, user_role, action, entity_type, entity_id, details) VALUES (?, ?, ?, ?, ?, ?)',
    [user.id, user.role, `Leave Request ${decision}`, 'LeaveRequest', id, `Admin marked request as ${decision}`]
  );

  res.json({ message: `Leave request ${decision.toLowerCase()} successfully.` });
});
