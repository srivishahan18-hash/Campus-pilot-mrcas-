import express, { Request, Response } from 'express';
import { queryAll } from '../db.js';
import { authenticateToken, requireRole } from './auth.js';

export const reportsRouter = express.Router();

// GET /api/reports/workload - Workload analysis report
reportsRouter.get('/workload', authenticateToken, (req: Request, res: Response) => {
  const { format } = req.query as { format?: string };

  const data = queryAll<{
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

  const rows = data.map((d) => ({
    faculty_code: d.code,
    faculty_name: d.name,
    department: d.department,
    scheduled_periods: d.master_periods,
    substitution_periods: d.substitution_periods,
    total_periods: d.master_periods + d.substitution_periods,
    max_weekly_periods: d.max_weekly_periods,
    utilization: Math.round(((d.master_periods + d.substitution_periods) / (d.max_weekly_periods || 20)) * 100) + '%',
  }));

  if (format === 'csv') {
    const headers = ['Faculty Code', 'Faculty Name', 'Department', 'Scheduled Periods', 'Substitution Periods', 'Total Periods', 'Max Limit', 'Utilization'];
    const csvRows = [
      headers.join(','),
      ...rows.map((r) => `"${r.faculty_code}","${r.faculty_name}","${r.department}",${r.scheduled_periods},${r.substitution_periods},${r.total_periods},${r.max_weekly_periods},"${r.utilization}"`),
    ];
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="campuspilot-workload-report.csv"');
    return res.send(csvRows.join('\n'));
  }

  res.json({ report: rows });
});

// GET /api/reports/audit - Audit trail log (Admin only)
reportsRouter.get('/audit', authenticateToken, requireRole('Admin'), (req: Request, res: Response) => {
  const { format } = req.query as { format?: string };

  const logs = queryAll(`
    SELECT a.*, u.full_name as user_full_name, u.username
    FROM audit_logs a
    LEFT JOIN users u ON a.user_id = u.id
    ORDER BY a.created_at DESC
    LIMIT 200
  `);

  if (format === 'csv') {
    const headers = ['ID', 'Timestamp', 'User', 'Role', 'Action', 'Entity Type', 'Entity ID', 'Details'];
    const csvRows = [
      headers.join(','),
      ...logs.map((l) => `${l.id},"${l.created_at}","${l.username || 'System'}","${l.user_role}","${l.action}","${l.entity_type}","${l.entity_id || ''}","${(l.details || '').replace(/"/g, '""')}"`),
    ];
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="campuspilot-audit-log.csv"');
    return res.send(csvRows.join('\n'));
  }

  res.json({ logs });
});
