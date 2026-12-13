import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { logger } from 'hono/logger';
import { authRoutes } from './routes/auth';
import { peopleRoutes } from './routes/people';
import { personActivityRoutes } from './routes/personActivity';
import { dashboardRoutes } from './routes/dashboard';
import { targetRoutes } from './routes/targets';
import { goalsRoutes } from './routes/goals';
import { reportRoutes } from './routes/reports';
import { treasuryRoutes } from './routes/treasury';
import { adminRoutes } from './routes/admin';
import { passwordMgmtRoutes } from './routes/passwordMgmt';
import { auditRoute } from './routes/auditRoute';
import { deptReportRoutes } from './routes/deptReports';
import { minutesRoutes } from './routes/minutes';
import { actionItemsRoutes } from './routes/actionItems';
import { messagesRoutes } from './routes/messages';
import { osChallengesRoutes } from './routes/osChallenges';
import { calendarRoutes } from './routes/calendar';
import { assetsRoutes } from './routes/assets';
import { calendarUnifiedRoutes } from './routes/calendar-unified';
import { newMembersRoutes } from './routes/newMembers';
import { eventRoutes } from './routes/events';
import { reportEditRoutes } from './routes/reportEdits';
import { requireSession, requireOnboarded } from './middleware/auth';
import { AppEnv } from './types';

const app = new Hono<AppEnv>();

app.use('*', logger());
app.use('*', cors({ origin: (origin) => origin ?? '*', credentials: true }));

app.get('/api/health', (c) => c.json({ status: 'ok' }));

// Public password reset request endpoints
app.route('/api/auth', authRoutes);

app.route('/api/password', passwordMgmtRoutes);



app.use('/api/*', requireSession);
app.route('/api/targets', targetRoutes);
app.route('/api/goals', goalsRoutes);

app.use('/api/*', requireOnboarded);
app.route('/api/people', peopleRoutes);
app.route('/api/people', personActivityRoutes);
app.route('/api/reports', reportRoutes);
app.route('/api/reports', reportEditRoutes);
app.route('/api/treasury', treasuryRoutes);
app.route('/api/admin', adminRoutes);
app.route('/api/dashboard', dashboardRoutes);
app.route('/api/admin/audit-log', auditRoute);
app.route('/api/minutes', minutesRoutes);
app.route('/api/actions', actionItemsRoutes);
app.route('/api/messages', messagesRoutes);
app.route('/api/os-challenges', osChallengesRoutes);
app.route('/api/calendar', calendarRoutes);
app.route('/api/assets', assetsRoutes);
app.route('/api/calendar-unified', calendarUnifiedRoutes);
app.route('/api/new-members', newMembersRoutes);
app.route('/api/dept-reports', deptReportRoutes);
app.route('/api/events', eventRoutes);

export default app;
