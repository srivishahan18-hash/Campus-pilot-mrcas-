import express, { Request, Response } from 'express';
import { queryAll, queryOne, runSql } from '../db.js';
import { authenticateToken, requireRole, AuthUser } from './auth.js';

export const subjectsRouter = express.Router();

// GET /api/subjects - List all subjects with department & mapped faculty
subjectsRouter.get('/', (req: Request, res: Response) => {
  const subjects = queryAll(`
    SELECT s.*, 
      (SELECT GROUP_CONCAT(f.name, ', ') 
       FROM faculty_subject_mappings m 
       JOIN faculty f ON m.faculty_id = f.id 
       WHERE m.subject_code = s.code) as assigned_faculty
    FROM subjects s
    ORDER BY s.code ASC
  `);
  res.json({ subjects });
});

// GET /api/subjects/compatibility - List subject compatibility mappings
subjectsRouter.get('/compatibility', (req: Request, res: Response) => {
  const compatibilities = queryAll('SELECT * FROM subject_compatibility ORDER BY subject_a ASC');
  res.json({ compatibilities });
});

// POST /api/subjects/add - Admin adds new subject
subjectsRouter.post('/add', authenticateToken, requireRole('Admin'), (req: Request, res: Response) => {
  const user = (req as any).user as AuthUser;
  const { code, name, department, is_lab } = req.body;

  if (!code || !name || !department) {
    return res.status(400).json({ error: 'Code, name, and department are required.' });
  }

  const existing = queryOne('SELECT code FROM subjects WHERE code = ?', [code]);
  if (existing) {
    return res.status(400).json({ error: 'Subject with this code already exists.' });
  }

  runSql(
    'INSERT INTO subjects (code, name, department, is_lab) VALUES (?, ?, ?, ?)',
    [code, name, department, is_lab ? 1 : 0]
  );

  runSql(
    'INSERT INTO audit_logs (user_id, user_role, action, entity_type, entity_id, details) VALUES (?, ?, ?, ?, ?, ?)',
    [user.id, user.role, 'Add Subject', 'Subject', code, `Added subject ${code}: ${name}`]
  );

  res.json({ message: 'Subject added successfully.' });
});

// POST /api/subjects/compatibility/add - Admin defines compatibility for intelligent substitution
subjectsRouter.post('/compatibility/add', authenticateToken, requireRole('Admin'), (req: Request, res: Response) => {
  const user = (req as any).user as AuthUser;
  const { subject_a, subject_b, compatibility_type, notes } = req.body;

  if (!subject_a || !subject_b || !compatibility_type) {
    return res.status(400).json({ error: 'Both subjects and compatibility type are required.' });
  }

  runSql(
    'INSERT INTO subject_compatibility (subject_a, subject_b, compatibility_type, notes) VALUES (?, ?, ?, ?)',
    [subject_a, subject_b, compatibility_type, notes || null]
  );

  runSql(
    'INSERT INTO audit_logs (user_id, user_role, action, entity_type, entity_id, details) VALUES (?, ?, ?, ?, ?, ?)',
    [user.id, user.role, 'Add Subject Compatibility', 'SubjectCompatibility', `${subject_a}-${subject_b}`, `${compatibility_type} compatibility defined`]
  );

  res.json({ message: 'Subject compatibility rule added.' });
});

// POST /api/subjects/mapping/add - Map faculty to subject
subjectsRouter.post('/mapping/add', authenticateToken, requireRole('Admin'), (req: Request, res: Response) => {
  const user = (req as any).user as AuthUser;
  const { faculty_id, subject_code, is_primary } = req.body;

  if (!faculty_id || !subject_code) {
    return res.status(400).json({ error: 'Faculty ID and subject code are required.' });
  }

  runSql(
    'INSERT INTO faculty_subject_mappings (faculty_id, subject_code, is_primary) VALUES (?, ?, ?)',
    [faculty_id, subject_code, is_primary !== undefined ? is_primary : 1]
  );

  runSql(
    'INSERT INTO audit_logs (user_id, user_role, action, entity_type, entity_id, details) VALUES (?, ?, ?, ?, ?, ?)',
    [user.id, user.role, 'Map Faculty Subject', 'FacultySubjectMapping', `${faculty_id}-${subject_code}`, `Mapped faculty ${faculty_id} to ${subject_code}`]
  );

  res.json({ message: 'Faculty mapped to subject successfully.' });
});
