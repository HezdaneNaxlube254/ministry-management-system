import { pgTable, serial, text, timestamp, integer, boolean, numeric } from 'drizzle-orm/pg-core';

export const accounts = pgTable('accounts', {
  id: serial('id').primaryKey(),
  username: text('username').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  role: text('role').notNull(),
  displayName: text('display_name'),
  mustChangePassword: boolean('must_change_password').default(true).notNull(),
  lastLoginAt: timestamp('last_login_at', { withTimezone: true }),
  isActive: boolean('is_active').default(true).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const sessions = pgTable('sessions', {
  id: serial('id').primaryKey(),
  accountId: integer('account_id').notNull().references(() => accounts.id, { onDelete: 'cascade' }),
  tokenHash: text('token_hash').notNull().unique(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const people = pgTable('people', {
  id: serial('id').primaryKey(),
  fullName: text('full_name').notNull(),
  normalizedName: text('normalized_name').notNull(),
  phone: text('phone').unique(),
  memberType: text('member_type').default('new').notNull(),
  yearOfStudy: text('year_of_study').notNull(),
  status: text('status').default('active').notNull(),
  joinedAt: timestamp('joined_at', { withTimezone: true }).defaultNow().notNull(),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
  deletedBy: integer('deleted_by').references(() => accounts.id),
  deleteReason: text('delete_reason'),
});

export const targets = pgTable('targets', {
  id: serial('id').primaryKey(),
  accountId: integer('account_id').notNull().references(() => accounts.id, { onDelete: 'cascade' }),
  termId: integer('term_id').default(1).notNull(),
  metricName: text('metric_name').notNull(),
  targetValue: numeric('target_value').notNull(),
  status: text('status').default('pending').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const schools = pgTable('schools', {
  id: serial('id').primaryKey(),
  name: text('name').notNull().unique(),
  code: text('code').notNull().unique(),
  isActive: boolean('is_active').default(true).notNull(),
});

export const categories = pgTable('categories', {
  id: serial('id').primaryKey(),
  name: text('name').notNull().unique(),
  fieldLabel: text('field_label'),
});

export const terms = pgTable('terms', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  openingBalance: integer('opening_balance').default(0).notNull(),
  isActive: boolean('is_active').default(true).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const ministrationReports = pgTable('ministration_reports', {
  id: serial('id').primaryKey(),
  schoolId: integer('school_id').notNull().references(() => schools.id),
  submittedById: integer('submitted_by_id').references(() => people.id),
  submittedBy: text('submitted_by').notNull(),
  role: text('role').notNull(),
  studentsPresent: integer('students_present').notNull(),
  ministersPresent: integer('ministers_present').notNull(),
  topic: text('topic'),
  speaker: text('speaker'),
  topicCovered: text('topic_covered'),
  challenges: text('challenges'),
  recommendations: text('recommendations'),
  lastEditedBy: integer('last_edited_by').references(() => accounts.id),
  lastEditedAt: timestamp('last_edited_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const ministrationReportRevisions = pgTable('ministration_report_revisions', {
  id: serial('id').primaryKey(),
  reportId: integer('report_id').notNull().references(() => ministrationReports.id, { onDelete: 'cascade' }),
  editedBy: integer('edited_by').notNull().references(() => accounts.id),
  editReason: text('edit_reason'),
  previousData: text('previous_data').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const events = pgTable('events', {
  id: serial('id').primaryKey(),
  type: text('type').notNull(),
  title: text('title').notNull(),
  date: timestamp('date', { withTimezone: true }).notNull(),
  venue: text('venue'),
  notes: text('notes'),
  createdBy: integer('created_by').notNull().references(() => accounts.id),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const eventAttendance = pgTable('event_attendance', {
  id: serial('id').primaryKey(),
  eventId: integer('event_id').notNull().references(() => events.id, { onDelete: 'cascade' }),
  personId: integer('person_id').notNull().references(() => people.id),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const minutes = pgTable('minutes', {
  id: serial('id').primaryKey(),
  reference: text('reference').notNull().unique(),
  meetingType: text('meeting_type').notNull(),
  date: timestamp('date', { withTimezone: true }).notNull(),
  venue: text('venue'),
  startTime: text('start_time'),
  endTime: text('end_time'),
  presidingRole: text('presiding_role'),
  presidingName: text('presiding_name'),
  recordingRole: text('recording_role'),
  recordingName: text('recording_name'),
  openingPrayer: text('opening_prayer'),
  callToOrder: text('call_to_order'),
  previousMinutesAdopted: text('previous_minutes_adopted'),
  mattersArising: text('matters_arising'),
  aob: text('aob'),
  nextMeetingDate: timestamp('next_meeting_date', { withTimezone: true }),
  closingPrayer: text('closing_prayer'),
  status: text('status').default('draft').notNull(),
  createdBy: integer('created_by').notNull().references(() => accounts.id),
  approvedBy: integer('approved_by').references(() => accounts.id),
  approvedAt: timestamp('approved_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const minutesAttendees = pgTable('minutes_attendees', {
  id: serial('id').primaryKey(),
  minutesId: integer('minutes_id').notNull().references(() => minutes.id, { onDelete: 'cascade' }),
  personId: integer('person_id').references(() => people.id),
  name: text('name').notNull(),
  role: text('role'),
  category: text('category').default('present').notNull(),
  reason: text('reason'),
});

export const minutesAgendaItems = pgTable('minutes_agenda_items', {
  id: serial('id').primaryKey(),
  minutesId: integer('minutes_id').notNull().references(() => minutes.id, { onDelete: 'cascade' }),
  position: integer('position').notNull(),
  heading: text('heading').notNull(),
  presenter: text('presenter'),
  discussion: text('discussion'),
  resolution: text('resolution'),
  outcome: text('outcome').default('noted').notNull(),
});

export const minutesRevisions = pgTable('minutes_revisions', {
  id: serial('id').primaryKey(),
  minutesId: integer('minutes_id').notNull().references(() => minutes.id, { onDelete: 'cascade' }),
  editedBy: integer('edited_by').notNull().references(() => accounts.id),
  editReason: text('edit_reason'),
  previousData: text('previous_data').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const actionItems = pgTable('action_items', {
  id: serial('id').primaryKey(),
  minutesId: integer('minutes_id').references(() => minutes.id, { onDelete: 'set null' }),
  agendaItemId: integer('agenda_item_id').references(() => minutesAgendaItems.id, { onDelete: 'set null' }),
  description: text('description').notNull(),
  ownerRole: text('owner_role'),
  ownerPersonId: integer('owner_person_id').references(() => people.id),
  dueDate: timestamp('due_date', { withTimezone: true }),
  status: text('status').default('pending').notNull(),
  assignedRole: text('assigned_role'),
  reviewStatus: text('review_status').default('pending').notNull(),
  reviewedBy: integer('reviewed_by').references(() => accounts.id),
  reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
  completedAt: timestamp('completed_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const deptReports = pgTable('dept_reports', {
  id: serial('id').primaryKey(),
  role: text('role').notNull(),
  title: text('title').notNull(),
  period: text('period'),
  highlights: text('highlights'),
  challenges: text('challenges'),
  recommendations: text('recommendations'),
  status: text('status').default('submitted').notNull(),
  createdBy: integer('created_by').notNull().references(() => accounts.id),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const deptReportRevisions = pgTable('dept_report_revisions', {
  id: serial('id').primaryKey(),
  reportId: integer('report_id').notNull().references(() => deptReports.id, { onDelete: 'cascade' }),
  editedBy: integer('edited_by').notNull().references(() => accounts.id),
  editReason: text('edit_reason'),
  previousData: text('previous_data').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const transactions = pgTable('transactions', {
  id: serial('id').primaryKey(),
  type: text('type').notNull(),
  amount: integer('amount').notNull(),
  transactionCost: integer('transaction_cost').default(0).notNull(),
  description: text('description').notNull(),
  category: text('category').notNull(),
  schoolId: integer('school_id').references(() => schools.id),
  venue: text('venue'),
  dynamicField: text('dynamic_field'),
  reference: text('reference'),
  counterparty: text('counterparty'),
  parentTransactionId: integer('parent_transaction_id'),
  isBalanceMarker: boolean('is_balance_marker').default(false).notNull(),
  date: timestamp('date', { withTimezone: true }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const transactionItems = pgTable('transaction_items', {
  id: serial('id').primaryKey(),
  transactionId: integer('transaction_id').notNull().references(() => transactions.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  amount: integer('amount').notNull(),
});

export const auditLog = pgTable('audit_log', {
  id: serial('id').primaryKey(),
  actorAccountId: integer('actor_account_id').references(() => accounts.id),
  action: text('action').notNull(),
  targetType: text('target_type'),
  targetId: integer('target_id'),
  metadata: text('metadata'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const passwordResetRequests = pgTable('password_reset_requests', {
  id: serial('id').primaryKey(),
  accountId: integer('account_id').notNull().references(() => accounts.id, { onDelete: 'cascade' }),
  status: text('status').default('pending').notNull(),
  requestedAt: timestamp('requested_at', { withTimezone: true }).defaultNow().notNull(),
  approvedBy: integer('approved_by').references(() => accounts.id),
  approvedAt: timestamp('approved_at', { withTimezone: true }),
  completedAt: timestamp('completed_at', { withTimezone: true }),
});

export const conversations = pgTable('conversations', {
  id: serial('id').primaryKey(),
  participantAId: integer('participant_a_id').notNull().references(() => accounts.id, { onDelete: 'cascade' }),
  participantBId: integer('participant_b_id').notNull().references(() => accounts.id, { onDelete: 'cascade' }),
  lastMessageAt: timestamp('last_message_at', { withTimezone: true }).defaultNow().notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const messages = pgTable('messages', {
  id: serial('id').primaryKey(),
  conversationId: integer('conversation_id').notNull().references(() => conversations.id, { onDelete: 'cascade' }),
  senderId: integer('sender_id').notNull().references(() => accounts.id),
  body: text('body').notNull(),
  readAt: timestamp('read_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const osChallenges = pgTable('os_challenges', {
  id: serial('id').primaryKey(),
  schoolId: integer('school_id').references(() => schools.id),
  date: timestamp('date', { withTimezone: true }).notNull(),
  description: text('description').notNull(),
  category: text('category').notNull(),
  severity: text('severity').default('medium').notNull(),
  actionTaken: text('action_taken'),
  status: text('status').default('open').notNull(),
  resolvedAt: timestamp('resolved_at', { withTimezone: true }),
  // Weekend challenge specific fields
  topicTackled: text('topic_tackled'),
  eventNature: text('event_nature'), // comma-separated: mentorship,preaching,discipleship
  mentorshipTopics: text('mentorship_topics'), // newline-separated list
  questionsTackled: text('questions_tackled'), // newline-separated list
  hardQuestions: text('hard_questions'), // newline-separated list
  ministerChallenges: text('minister_challenges'),
  recommendations: text('recommendations'),
  createdBy: integer('created_by').notNull().references(() => accounts.id),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const goals = pgTable('goals', {
  id: serial('id').primaryKey(),
  accountId: integer('account_id').notNull().references(() => accounts.id, { onDelete: 'cascade' }),
  termId: integer('term_id').default(1).notNull(),
  title: text('title').notNull(),
  measures: text('measures'),
  startDate: timestamp('start_date', { withTimezone: true }),
  endDate: timestamp('end_date', { withTimezone: true }),
  status: text('status').default('pending').notNull(),
  rejectionReason: text('rejection_reason'),
  approvedBy: integer('approved_by').references(() => accounts.id),
  approvedAt: timestamp('approved_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const osChallengeAttendance = pgTable('os_challenge_attendance', {
  id: serial('id').primaryKey(),
  challengeId: integer('challenge_id').notNull().references(() => osChallenges.id, { onDelete: 'cascade' }),
  personId: integer('person_id').notNull().references(() => people.id),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const calendarAllocations = pgTable('calendar_allocations', {
  id: serial('id').primaryKey(),
  date: timestamp('date', { withTimezone: true }).notNull(),
  topic: text('topic').notNull(),
  speaker: text('speaker').notNull(),
  standbySpeaker: text('standby_speaker'),
  notes: text('notes'),
  createdBy: integer('created_by').notNull().references(() => accounts.id),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const assets = pgTable('assets', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  quantity: integer('quantity').notNull().default(1),
  condition: text('condition').default('good').notNull(),
  location: text('location'),
  notes: text('notes'),
  lastUpdatedBy: integer('last_updated_by').references(() => accounts.id),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});
