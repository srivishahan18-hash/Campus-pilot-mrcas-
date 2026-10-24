import express, { Request, Response } from 'express';
import { queryAll, queryOne } from '../db.js';
import { authenticateToken, requireRole } from './auth.js';

export const calendarRouter = express.Router();

// State for simulated date across all roles
let simulatedDate: string | null = null; // e.g. '2026-10-22'

// GET /api/calendar - List all academic calendar entries for Odd Semester 2026
calendarRouter.get('/', (req: Request, res: Response) => {
  const { month } = req.query as { month?: string };
  let query = 'SELECT * FROM academic_calendar';
  const params: any[] = [];

  if (month) {
    query += ' WHERE calendar_date LIKE ?';
    params.push(`${month}%`);
  }

  query += ' ORDER BY calendar_date ASC';
  const calendar = queryAll(query, params);
  res.json({ calendar });
});

// GET /api/calendar/current-date - One shared current date service across all roles!
calendarRouter.get('/current-date', (req: Request, res: Response) => {
  // Use simulated date if set, otherwise real date in Asia/Kolkata timezone
  let effectiveDate = simulatedDate;

  if (!effectiveDate) {
    const kolkataDate = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date()); // Formats as YYYY-MM-DD
    effectiveDate = kolkataDate;
  }

  // Look up this date in academic_calendar
  let calDay = queryOne<{
    calendar_date: string;
    day_name: string;
    day_order: number | null;
    event_name: string | null;
    day_count: number | null;
    is_working_day: number;
    is_holiday: number;
    is_working_saturday: number;
  }>('SELECT * FROM academic_calendar WHERE calendar_date = ?', [effectiveDate]);

  // If outside calendar bounds (e.g. today in 2026 is October 22, which is Day 93, D.O. 6, II Model Exam Begins)
  if (!calDay) {
    // Default to a verified Odd Semester date (2026-10-22) for standard demo if current system date is outside calendar
    effectiveDate = '2026-10-22';
    calDay = queryOne('SELECT * FROM academic_calendar WHERE calendar_date = ?', [effectiveDate]);
  }

  res.json({
    currentDate: effectiveDate,
    timeZone: 'Asia/Kolkata',
    dayName: calDay?.day_name || 'Thursday',
    dayOrder: calDay?.day_order || 6,
    eventName: calDay?.event_name || 'Odd Semester 2026 Session',
    dayCount: calDay?.day_count || 93,
    isWorkingDay: calDay?.is_working_day === 1,
    isHoliday: calDay?.is_holiday === 1,
    isWorkingSaturday: calDay?.is_working_saturday === 1,
    isSimulated: simulatedDate !== null,
  });
});

// POST /api/calendar/simulate-date - Admin can simulate any date in the academic semester
calendarRouter.post('/simulate-date', authenticateToken, requireRole('Admin'), (req: Request, res: Response) => {
  const { date } = req.body;
  if (!date) {
    simulatedDate = null; // Reset to default
    return res.json({ message: 'Reset to natural system date.' });
  }

  const exists = queryOne('SELECT calendar_date FROM academic_calendar WHERE calendar_date = ?', [date]);
  if (!exists) {
    return res.status(400).json({ error: 'Date must be within Odd Semester 2026 (June to November 2026).' });
  }

  simulatedDate = date;
  res.json({ message: `System-wide date set to ${date}.`, date });
});

// GET /api/calendar/working-saturdays - List only the official verified working Saturdays
calendarRouter.get('/working-saturdays', (req: Request, res: Response) => {
  const workingSaturdays = queryAll(`
    SELECT * FROM academic_calendar 
    WHERE is_working_saturday = 1
    ORDER BY calendar_date ASC
  `);
  res.json({ workingSaturdays });
});
