import express, { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { queryAll, queryOne, runSql } from '../db.js';
import { authenticateToken, requireRole, AuthUser } from './auth.js';

export const usersRouter = express.Router();

// GET /api/users - List users (Admin only)
usersRouter.get('/', authenticateToken, requireRole('Admin'), (req: Request, res: Response) => {
  const users = queryAll(`
    SELECT u.id, u.username, u.email, u.role, u.full_name, u.faculty_id, u.is_active, u.created_at,
           f.name as faculty_name, f.code as faculty_code
    FROM users u
    LEFT JOIN faculty f ON u.faculty_id = f.id
    ORDER BY u.id ASC
  `);
  res.json({ users });
});

// POST /api/users/add - Admin creates new user account
usersRouter.post('/add', authenticateToken, requireRole('Admin'), (req: Request, res: Response) => {
  const adminUser = (req as any).user as AuthUser;
  const { username, email, password, role, full_name, faculty_id } = req.body;

  if (!username || !email || !password || !role || !full_name) {
    return res.status(400).json({ error: 'Username, email, password, role, and full name are required.' });
  }

  const existing = queryOne('SELECT id FROM users WHERE username = ? OR email = ?', [username, email]);
  if (existing) {
    return res.status(400).json({ error: 'Username or email already in use.' });
  }

  const salt = bcrypt.genSaltSync(10);
  const passwordHash = bcrypt.hashSync(password, salt);

  const result = runSql(
    `INSERT INTO users (username, email, password_hash, role, full_name, faculty_id, is_active)
     VALUES (?, ?, ?, ?, ?, ?, 1)`,
    [username.trim(), email.trim().toLowerCase(), passwordHash, role, full_name.trim(), faculty_id || null]
  );

  runSql(
    'INSERT INTO audit_logs (user_id, user_role, action, entity_type, entity_id, details) VALUES (?, ?, ?, ?, ?, ?)',
    [adminUser.id, adminUser.role, 'Create User', 'User', result.lastInsertRowid.toString(), `Created user ${username} (${role})`]
  );

  res.json({ message: 'User account created successfully.', userId: result.lastInsertRowid });
});

// POST /api/users/:id/reset-password - Admin resets user password
usersRouter.post('/:id/reset-password', authenticateToken, requireRole('Admin'), (req: Request, res: Response) => {
  const adminUser = (req as any).user as AuthUser;
  const { id } = req.params;
  const { newPassword } = req.body;

  if (!newPassword || newPassword.length < 6) {
    return res.status(400).json({ error: 'New password must be at least 6 characters.' });
  }

  const salt = bcrypt.genSaltSync(10);
  const newHash = bcrypt.hashSync(newPassword, salt);

  runSql('UPDATE users SET password_hash = ? WHERE id = ?', [newHash, id]);

  runSql(
    'INSERT INTO audit_logs (user_id, user_role, action, entity_type, entity_id, details) VALUES (?, ?, ?, ?, ?, ?)',
    [adminUser.id, adminUser.role, 'Reset Password', 'User', id, `Admin reset password for user ID ${id}`]
  );

  res.json({ message: 'Password reset successfully.' });
});

// POST /api/users/:id/toggle-status - Admin activates/deactivates user
usersRouter.post('/:id/toggle-status', authenticateToken, requireRole('Admin'), (req: Request, res: Response) => {
  const adminUser = (req as any).user as AuthUser;
  const { id } = req.params;

  const target = queryOne<{ id: number; username: string; is_active: number }>('SELECT id, username, is_active FROM users WHERE id = ?', [id]);
  if (!target) {
    return res.status(404).json({ error: 'User not found.' });
  }

  const newStatus = target.is_active === 1 ? 0 : 1;
  runSql('UPDATE users SET is_active = ? WHERE id = ?', [newStatus, id]);

  runSql(
    'INSERT INTO audit_logs (user_id, user_role, action, entity_type, entity_id, details) VALUES (?, ?, ?, ?, ?, ?)',
    [adminUser.id, adminUser.role, 'Toggle User Status', 'User', id, `Set is_active=${newStatus} for user ${target.username}`]
  );

  res.json({ message: `User account ${newStatus === 1 ? 'activated' : 'deactivated'}.`, is_active: newStatus });
});
