import express, { Request, Response } from 'express';
import { queryAll, queryOne, runSql } from '../db.js';
import { authenticateToken, requireRole, AuthUser } from './auth.js';

export const combinedRouter = express.Router();

// GET /api/combined-classes - List all combined classes
combinedRouter.get('/', (req: Request, res: Response) => {
  const classes = queryAll(`
    SELECT c.*, f.name as faculty_name, f.code as faculty_code
    FROM combined_classes c
    JOIN faculty f ON c.faculty_id = f.id
    WHERE c.is_active = 1
    ORDER BY c.day_order ASC, c.period_num ASC
  `);

  const formatted = classes.map((c) => {
    let programKeys: string[] = [];
    try {
      programKeys = JSON.parse(c.participating_programs);
    } catch {
      programKeys = [];
    }

    const programNames = programKeys.map((k) => {
      const idRow = queryOne<{ name: string }>('SELECT name FROM timetable_identities WHERE key = ?', [k]);
      return idRow ? idRow.name : k;
    });

    return {
      ...c,
      participatingProgramKeys: programKeys,
      participatingProgramNames: programNames,
    };
  });

  res.json({ combinedClasses: formatted });
});

// POST /api/combined-classes/create - Admin creates a combined class
combinedRouter.post('/create', authenticateToken, requireRole('Admin'), (req: Request, res: Response) => {
  const user = (req as any).user as AuthUser;
  const { title, subject_code, faculty_id, room_no, day_order, period_num, participating_programs, notes } = req.body;

  if (!title || !subject_code || !faculty_id || !room_no || !day_order || !period_num || !participating_programs) {
    return res.status(400).json({ error: 'All fields including participating programs are required.' });
  }

  const progKeys = Array.isArray(participating_programs)
    ? participating_programs
    : JSON.parse(participating_programs);

  if (progKeys.length < 2) {
    return res.status(400).json({ error: 'A combined class must involve at least 2 programs/years.' });
  }

  // Conflict Check 1: Does the faculty have another teaching commitment during this Day Order & Period?
  const facultyConflict = queryOne<{ program_year_key: string; subject_code: string }>(
    `SELECT program_year_key, subject_code FROM master_timetables WHERE faculty_id = ? AND day_order = ? AND period_num = ?`,
    [faculty_id, day_order, period_num]
  );

  // If the faculty conflict is in a program that is NOT one of the combined classes, flag as error
  if (facultyConflict && !progKeys.includes(facultyConflict.program_year_key)) {
    return res.status(400).json({
      error: `Faculty conflict: Already assigned to teach ${facultyConflict.subject_code} in another class during D.O. ${day_order} Period ${period_num}.`,
    });
  }

  const result = runSql(
    `INSERT INTO combined_classes (title, subject_code, faculty_id, room_no, day_order, period_num, participating_programs, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [title, subject_code, faculty_id, room_no, day_order, period_num, JSON.stringify(progKeys), notes || null]
  );

  runSql(
    'INSERT INTO audit_logs (user_id, user_role, action, entity_type, entity_id, details) VALUES (?, ?, ?, ?, ?, ?)',
    [
      user.id,
      user.role,
      'Create Combined Class',
      'CombinedClass',
      result.lastInsertRowid.toString(),
      `Created combined class ${title} (${subject_code}) for ${progKeys.join(', ')}`,
    ]
  );

  res.json({ message: 'Combined class created successfully.', id: result.lastInsertRowid });
});

// POST /api/combined-classes/:id/delete - Deactivate combined class
combinedRouter.post('/:id/delete', authenticateToken, requireRole('Admin'), (req: Request, res: Response) => {
  const user = (req as any).user as AuthUser;
  const { id } = req.params;

  runSql('UPDATE combined_classes SET is_active = 0 WHERE id = ?', [id]);

  runSql(
    'INSERT INTO audit_logs (user_id, user_role, action, entity_type, entity_id, details) VALUES (?, ?, ?, ?, ?, ?)',
    [user.id, user.role, 'Deactivate Combined Class', 'CombinedClass', id, `Deactivated combined class ID ${id}`]
  );

  res.json({ message: 'Combined class removed.' });
});
