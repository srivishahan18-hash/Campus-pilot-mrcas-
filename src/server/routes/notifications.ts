import express, { Request, Response } from 'express';
import { queryAll, runSql } from '../db.js';
import { authenticateToken, AuthUser } from './auth.js';

export const notificationsRouter = express.Router();

// GET /api/notifications - List notifications for current user/role
notificationsRouter.get('/', authenticateToken, (req: Request, res: Response) => {
  const user = (req as any).user as AuthUser;

  const notifications = queryAll(`
    SELECT * FROM notifications 
    WHERE (user_id = ? OR recipient_role = ? OR recipient_role = 'All')
    ORDER BY created_at DESC
    LIMIT 50
  `, [user.id, user.role]);

  const unreadCount = notifications.filter((n) => n.is_read === 0).length;

  res.json({ notifications, unreadCount });
});

// POST /api/notifications/:id/read - Mark single notification as read
notificationsRouter.post('/:id/read', authenticateToken, (req: Request, res: Response) => {
  const { id } = req.params;
  runSql('UPDATE notifications SET is_read = 1 WHERE id = ?', [id]);
  res.json({ message: 'Marked as read.' });
});

// POST /api/notifications/read-all - Mark all user notifications as read
notificationsRouter.post('/read-all', authenticateToken, (req: Request, res: Response) => {
  const user = (req as any).user as AuthUser;
  runSql(
    "UPDATE notifications SET is_read = 1 WHERE user_id = ? OR recipient_role = ? OR recipient_role = 'All'",
    [user.id, user.role]
  );
  res.json({ message: 'All notifications marked as read.' });
});
