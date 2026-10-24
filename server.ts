import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import cookieParser from 'cookie-parser';
import { getDb } from './src/server/db.js';
import { authRouter } from './src/server/routes/auth.js';
import { timetablesRouter } from './src/server/routes/timetables.js';
import { facultyRouter } from './src/server/routes/faculty.js';
import { leavesRouter } from './src/server/routes/leaves.js';
import { substitutionsRouter } from './src/server/routes/substitutions.js';
import { combinedRouter } from './src/server/routes/combined.js';
import { calendarRouter } from './src/server/routes/calendar.js';
import { examsRouter } from './src/server/routes/exams.js';
import { alertsRouter } from './src/server/routes/alerts.js';
import { notificationsRouter } from './src/server/routes/notifications.js';
import { reportsRouter } from './src/server/routes/reports.js';
import { subjectsRouter } from './src/server/routes/subjects.js';
import { usersRouter } from './src/server/routes/users.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  // 1. Initialize SQLite Database & Seeds
  console.log('[CampusPilot] Initializing persistent SQLite database...');
  await getDb();
  console.log('[CampusPilot] Database ready.');

  const app = express();
  const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

  app.use(express.json());
  app.use(cookieParser());

  // Static assets for timetable and academic calendar images/PDFs
  app.use('/assets', express.static(path.resolve(__dirname, 'public', 'assets')));

  // Mount API endpoints
  app.use('/api/auth', authRouter);
  app.use('/api/timetables', timetablesRouter);
  app.use('/api/faculty', facultyRouter);
  app.use('/api/leaves', leavesRouter);
  app.use('/api/substitutions', substitutionsRouter);
  app.use('/api/combined-classes', combinedRouter);
  app.use('/api/calendar', calendarRouter);
  app.use('/api/exams', examsRouter);
  app.use('/api/alerts', alertsRouter);
  app.use('/api/notifications', notificationsRouter);
  app.use('/api/reports', reportsRouter);
  app.use('/api/subjects', subjectsRouter);
  app.use('/api/users', usersRouter);

  // Health check endpoint
  app.get('/api/health', (req, res) => {
    res.json({
      status: 'healthy',
      app: 'CampusPilot',
      version: '1.0.0',
      database: 'SQLite',
      timestamp: new Date().toISOString(),
    });
  });

  // Explicit JSON 404 handler for unhandled /api/* routes to prevent falling through to Vite HTML
  app.all('/api/*', (req, res) => {
    res.status(404).json({
      error: `API route not found: ${req.method} ${req.path}`,
      status: 404,
      timestamp: new Date().toISOString(),
    });
  });

  // Global JSON error handler for /api routes
  app.use('/api', (err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
    console.error('[CampusPilot API Error]', err);
    res.status(err.status || 500).json({
      error: err.message || 'Internal server error',
      status: err.status || 500,
    });
  });

  const isProduction = process.env.NODE_ENV === 'production';

  if (!isProduction) {
    // Development mode: Vite middleware
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: process.env.DISABLE_HMR !== 'true' },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    // Production mode: Serve built static files
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[CampusPilot] Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('[CampusPilot] Server startup failed:', err);
  process.exit(1);
});
