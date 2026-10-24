import express, { Request, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { queryAll, queryOne, runSql } from '../db.js';

const JWT_SECRET = process.env.SECRET_KEY || 'campuspilot-secret-key-2026-mrcas';

export const authRouter = express.Router();

export interface AuthUser {
  id: number;
  username: string;
  email: string;
  role: 'Admin' | 'Faculty' | 'CR' | 'Student';
  full_name: string;
  faculty_id: number | null;
  is_active: number;
}

export function authenticateToken(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Authentication required. No token provided.' });
  }

  jwt.verify(token, JWT_SECRET, (err, decoded: any) => {
    if (err) {
      return res.status(403).json({ error: 'Session expired or invalid token.' });
    }
    const user = queryOne<AuthUser>('SELECT id, username, email, role, full_name, faculty_id, is_active FROM users WHERE id = ?', [decoded.id]);
    if (!user || user.is_active === 0) {
      return res.status(403).json({ error: 'Account deactivated or not found.' });
    }
    (req as any).user = user;
    next();
  });
}

export function requireRole(...allowedRoles: string[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    const user = (req as any).user as AuthUser;
    if (!user) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    if (!allowedRoles.includes(user.role)) {
      return res.status(403).json({ error: `Forbidden. Role '${user.role}' is not authorized for this resource.` });
    }
    next();
  };
}

// POST /api/auth/login
authRouter.post('/login', (req: Request, res: Response) => {
  const { usernameOrEmail, password } = req.body;
  if (!usernameOrEmail || !password) {
    return res.status(400).json({ error: 'Username/Email and password are required.' });
  }

  const user = queryOne<{
    id: number;
    username: string;
    email: string;
    password_hash: string;
    role: string;
    full_name: string;
    faculty_id: number | null;
    is_active: number;
  }>(
    'SELECT * FROM users WHERE (username = ? OR email = ?)',
    [usernameOrEmail.trim(), usernameOrEmail.trim().toLowerCase()]
  );

  if (!user) {
    return res.status(401).json({ error: 'Invalid credentials. User not found.' });
  }

  if (user.is_active === 0) {
    return res.status(403).json({ error: 'This account has been deactivated. Contact an administrator.' });
  }

  const isPasswordValid = bcrypt.compareSync(password, user.password_hash);
  if (!isPasswordValid) {
    return res.status(401).json({ error: 'Invalid credentials. Incorrect password.' });
  }

  const token = jwt.sign(
    { id: user.id, username: user.username, role: user.role },
    JWT_SECRET,
    { expiresIn: '24h' }
  );

  // Record audit log
  runSql(
    'INSERT INTO audit_logs (user_id, user_role, action, entity_type, entity_id, details) VALUES (?, ?, ?, ?, ?, ?)',
    [user.id, user.role, 'User Login', 'User', user.id.toString(), `Logged in from role ${user.role}`]
  );

  res.json({
    token,
    user: {
      id: user.id,
      username: user.username,
      email: user.email,
      role: user.role,
      full_name: user.full_name,
      faculty_id: user.faculty_id,
    },
  });
});

// GET /api/auth/me
authRouter.get('/me', authenticateToken, (req: Request, res: Response) => {
  const user = (req as any).user;
  res.json({ user });
});

// POST /api/auth/change-password
authRouter.post('/change-password', authenticateToken, (req: Request, res: Response) => {
  const user = (req as any).user as AuthUser;
  const { currentPassword, newPassword } = req.body;

  if (!currentPassword || !newPassword) {
    return res.status(400).json({ error: 'Current password and new password are required.' });
  }

  if (newPassword.length < 6) {
    return res.status(400).json({ error: 'New password must be at least 6 characters long.' });
  }

  const dbUser = queryOne<{ password_hash: string }>('SELECT password_hash FROM users WHERE id = ?', [user.id]);
  if (!dbUser || !bcrypt.compareSync(currentPassword, dbUser.password_hash)) {
    return res.status(400).json({ error: 'Current password does not match.' });
  }

  const salt = bcrypt.genSaltSync(10);
  const newHash = bcrypt.hashSync(newPassword, salt);
  runSql('UPDATE users SET password_hash = ? WHERE id = ?', [newHash, user.id]);

  runSql(
    'INSERT INTO audit_logs (user_id, user_role, action, entity_type, entity_id, details) VALUES (?, ?, ?, ?, ?, ?)',
    [user.id, user.role, 'Password Change', 'User', user.id.toString(), 'User updated their password']
  );

  res.json({ message: 'Password updated successfully.' });
});
