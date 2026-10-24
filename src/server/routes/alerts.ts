import express, { Request, Response } from 'express';
import { queryAll, queryOne, runSql } from '../db.js';
import { authenticateToken, AuthUser } from './auth.js';

export const alertsRouter = express.Router();

// GET /api/alerts - List all emergency alerts
alertsRouter.get('/', authenticateToken, (req: Request, res: Response) => {
  const alerts = queryAll(`
    SELECT a.*, ti.name as class_name, u.full_name as creator_name, u.role as creator_role,
           (SELECT count(*) FROM alert_replies WHERE alert_id = a.id) as reply_count
    FROM emergency_alerts a
    JOIN timetable_identities ti ON a.program_year_key = ti.key
    JOIN users u ON a.created_by = u.id
    ORDER BY CASE a.priority 
               WHEN 'Critical' THEN 1 
               WHEN 'High' THEN 2 
               WHEN 'Medium' THEN 3 
               ELSE 4 
             END ASC, a.created_at DESC
  `);
  res.json({ alerts });
});

// GET /api/alerts/:id - Get alert details with full conversation thread
alertsRouter.get('/:id', authenticateToken, (req: Request, res: Response) => {
  const { id } = req.params;
  const alert = queryOne(`
    SELECT a.*, ti.name as class_name, u.full_name as creator_name, u.role as creator_role
    FROM emergency_alerts a
    JOIN timetable_identities ti ON a.program_year_key = ti.key
    JOIN users u ON a.created_by = u.id
    WHERE a.id = ?
  `, [id]);

  if (!alert) {
    return res.status(404).json({ error: 'Alert not found.' });
  }

  const replies = queryAll(`
    SELECT r.*, u.full_name as user_name, u.role as user_role
    FROM alert_replies r
    JOIN users u ON r.user_id = u.id
    WHERE r.alert_id = ?
    ORDER BY r.created_at ASC
  `, [id]);

  res.json({ alert, replies });
});

// POST /api/alerts/create - CR or Admin creates emergency classroom alert
alertsRouter.post('/create', authenticateToken, (req: Request, res: Response) => {
  const user = (req as any).user as AuthUser;
  const { title, message, program_year_key, room_no, priority } = req.body;

  if (!title || !message || !program_year_key || !room_no) {
    return res.status(400).json({ error: 'Title, message, classroom, and program/year are required.' });
  }

  const result = runSql(
    `INSERT INTO emergency_alerts (title, message, program_year_key, room_no, priority, status, created_by)
     VALUES (?, ?, ?, ?, ?, 'Open', ?)`,
    [title, message, program_year_key, room_no, priority || 'Medium', user.id]
  );

  const alertId = result.lastInsertRowid;

  // Send notifications to Admin and Faculty
  runSql(
    `INSERT INTO notifications (user_id, recipient_role, title, message, type, related_entity_type, related_entity_id)
     VALUES (NULL, 'Admin', ?, ?, 'Alert', 'emergency_alert', ?)`,
    [`[${priority || 'Medium'} Alert] ${title}`, `CR raised alert in ${room_no}: ${message.substring(0, 80)}...`, alertId]
  );

  runSql(
    `INSERT INTO notifications (user_id, recipient_role, title, message, type, related_entity_type, related_entity_id)
     VALUES (NULL, 'Faculty', ?, ?, 'Alert', 'emergency_alert', ?)`,
    [`[${priority || 'Medium'} Alert] ${title}`, `CR raised alert in ${room_no}: ${message.substring(0, 80)}...`, alertId]
  );

  runSql(
    'INSERT INTO audit_logs (user_id, user_role, action, entity_type, entity_id, details) VALUES (?, ?, ?, ?, ?, ?)',
    [user.id, user.role, 'Create Emergency Alert', 'EmergencyAlert', alertId.toString(), `${title} (${room_no})`]
  );

  res.json({ message: 'Emergency alert raised successfully.', alertId });
});

// POST /api/alerts/:id/reply - Admin, Faculty, or CR replies to alert thread
alertsRouter.post('/:id/reply', authenticateToken, (req: Request, res: Response) => {
  const user = (req as any).user as AuthUser;
  const { id } = req.params;
  const { message } = req.body;

  if (!message || message.trim() === '') {
    return res.status(400).json({ error: 'Reply message cannot be empty.' });
  }

  const alert = queryOne<{ id: number; title: string; created_by: number }>('SELECT * FROM emergency_alerts WHERE id = ?', [id]);
  if (!alert) {
    return res.status(404).json({ error: 'Alert not found.' });
  }

  runSql(
    'INSERT INTO alert_replies (alert_id, user_id, message) VALUES (?, ?, ?)',
    [id, user.id, message.trim()]
  );

  runSql(
    'UPDATE emergency_alerts SET updated_at = CURRENT_TIMESTAMP WHERE id = ?',
    [id]
  );

  // If creator is not current user, notify creator
  if (alert.created_by !== user.id) {
    runSql(
      `INSERT INTO notifications (user_id, recipient_role, title, message, type, related_entity_type, related_entity_id)
       VALUES (?, 'CR', 'New Reply to Emergency Alert', ?, 'Alert', 'emergency_alert', ?)`,
      [alert.created_by, `${user.full_name} (${user.role}) replied: "${message.substring(0, 60)}..."`, id]
    );
  }

  res.json({ message: 'Reply posted successfully.' });
});

// POST /api/alerts/:id/status - Admin or Faculty updates alert status
alertsRouter.post('/:id/status', authenticateToken, (req: Request, res: Response) => {
  const user = (req as any).user as AuthUser;
  const { id } = req.params;
  const { status } = req.body;

  if (!['Open', 'In Progress', 'Resolved'].includes(status)) {
    return res.status(400).json({ error: 'Invalid status.' });
  }

  runSql(
    'UPDATE emergency_alerts SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
    [status, id]
  );

  runSql(
    'INSERT INTO audit_logs (user_id, user_role, action, entity_type, entity_id, details) VALUES (?, ?, ?, ?, ?, ?)',
    [user.id, user.role, 'Update Alert Status', 'EmergencyAlert', id, `Status updated to ${status}`]
  );

  res.json({ message: `Alert status updated to ${status}.` });
});
