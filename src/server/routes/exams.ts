import express, { Request, Response } from 'express';
import { queryAll, runSql } from '../db.js';
import { authenticateToken, requireRole, AuthUser } from './auth.js';

export const examsRouter = express.Router();

// GET /api/exams - List all examination timetable entries
examsRouter.get('/', (req: Request, res: Response) => {
  const { programYearKey } = req.query as { programYearKey?: string };
  let query = `
    SELECT e.*, ti.name as class_name, s.name as subject_name
    FROM exam_timetables e
    JOIN timetable_identities ti ON e.program_year_key = ti.key
    LEFT JOIN subjects s ON e.subject_code = s.code
  `;
  const params: any[] = [];

  if (programYearKey) {
    query += ' WHERE e.program_year_key = ?';
    params.push(programYearKey);
  }

  query += ' ORDER BY e.exam_date ASC, e.start_time ASC';
  const exams = queryAll(query, params);
  res.json({ exams });
});

// POST /api/exams/add - Admin adds exam entry
examsRouter.post('/add', authenticateToken, requireRole('Admin'), (req: Request, res: Response) => {
  const user = (req as any).user as AuthUser;
  const { program_year_key, exam_name, subject_code, exam_date, start_time, end_time, room_no, instructions } = req.body;

  if (!program_year_key || !exam_name || !subject_code || !exam_date || !start_time || !end_time || !room_no) {
    return res.status(400).json({ error: 'All fields are required.' });
  }

  const result = runSql(
    `INSERT INTO exam_timetables (program_year_key, exam_name, subject_code, exam_date, start_time, end_time, room_no, instructions)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [program_year_key, exam_name, subject_code, exam_date, start_time, end_time, room_no, instructions || null]
  );

  runSql(
    'INSERT INTO audit_logs (user_id, user_role, action, entity_type, entity_id, details) VALUES (?, ?, ?, ?, ?, ?)',
    [user.id, user.role, 'Add Exam Entry', 'ExamTimetable', result.lastInsertRowid.toString(), `${exam_name}: ${subject_code} on ${exam_date}`]
  );

  res.json({ message: 'Exam entry added successfully.', id: result.lastInsertRowid });
});

// POST /api/exams/:id/delete - Admin deletes exam entry
examsRouter.post('/:id/delete', authenticateToken, requireRole('Admin'), (req: Request, res: Response) => {
  const user = (req as any).user as AuthUser;
  const { id } = req.params;

  runSql('DELETE FROM exam_timetables WHERE id = ?', [id]);

  runSql(
    'INSERT INTO audit_logs (user_id, user_role, action, entity_type, entity_id, details) VALUES (?, ?, ?, ?, ?, ?)',
    [user.id, user.role, 'Delete Exam Entry', 'ExamTimetable', id, `Deleted exam schedule ID ${id}`]
  );

  res.json({ message: 'Exam schedule deleted.' });
});
