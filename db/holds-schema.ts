import { sqliteTable, text, integer, index, uniqueIndex } from 'drizzle-orm/sqlite-core';

export const memberSessions = sqliteTable('member_sessions', {
  tokenHash: text('token_hash').primaryKey(),
  memberId: text('member_id').notNull(),
  expiresAt: integer('expires_at').notNull(),
}, table => [index('member_sessions_expiry_idx').on(table.expiresAt)]);

export const memberHolds = sqliteTable('member_holds', {
  id: text('id').primaryKey(),
  memberId: text('member_id').notNull(),
  passId: text('pass_id').notNull(),
  classDate: text('class_date').notNull(),
  requestedAt: text('requested_at').notNull(),
  reason: text('reason').notNull().default(''),
  cancelledAt: text('cancelled_at'),
}, table => [
  uniqueIndex('member_holds_pass_date_idx').on(table.memberId, table.passId, table.classDate),
]);

export const memberProfiles = sqliteTable('member_profiles', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  phone: text('phone'),
  loginId: text('login_id'),
  salt: text('salt'),
  passwordHash: text('password_hash'),
  dataJson: text('data_json').notNull(),
  revision: integer('revision').notNull().default(0),
  baselineJson: text('baseline_json').notNull(),
  updatedAt: text('updated_at').notNull(),
  lastOperation: text('last_operation'),
}, table => [uniqueIndex('member_profiles_phone_idx').on(table.phone), uniqueIndex('member_profiles_login_idx').on(table.loginId)]);
export const memberPasses = sqliteTable('member_passes', {
  id: text('id').primaryKey(),
  memberId: text('member_id').notNull(),
  dataJson: text('data_json').notNull(),
  createdAt: text('created_at').notNull(),
  operationKey: text('operation_key').notNull(),
}, table => [uniqueIndex('member_passes_operation_idx').on(table.operationKey),index('member_passes_member_idx').on(table.memberId)]);
export const appSettings = sqliteTable('app_settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
});

export const memberTeachers = sqliteTable('member_teachers', {
  memberId: text('member_id').notNull(),
  teacherId: text('teacher_id').notNull(),
}, table => [uniqueIndex('member_teachers_unique_idx').on(table.memberId, table.teacherId),index('member_teachers_teacher_idx').on(table.teacherId)]);
export const memberAttendance = sqliteTable('member_attendance', {
  id: text('id').primaryKey(),
  memberId: text('member_id').notNull(),
  classDate: text('class_date').notNull(),
  passId: text('pass_id').notNull(),
  status: text('status').notNull(),
  recordedBy: text('recorded_by').notNull(),
  updatedAt: text('updated_at').notNull(),
  revision: integer('revision').notNull().default(0),
}, table => [uniqueIndex('member_attendance_date_idx').on(table.memberId,table.classDate),index('member_attendance_member_idx').on(table.memberId)]);

export const sharedContent = sqliteTable('shared_content', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
  revision: integer('revision').notNull().default(0),
  updatedAt: text('updated_at').notNull(),
});
export const galleryPhotos = sqliteTable('gallery_photos', {
  id: text('id').primaryKey(),
  clientKey: text('client_key').notNull(),
  objectKey: text('object_key').notNull(),
  contentType: text('content_type').notNull(),
  caption: text('caption').notNull().default(''),
  uploadedAt: text('uploaded_at').notNull(),
}, table => [uniqueIndex('gallery_photos_client_key_idx').on(table.clientKey)]);
export const balanceAudit = sqliteTable('member_balance_audit', {
  id: integer('id').primaryKey({autoIncrement:true}),
  memberId: text('member_id').notNull(),
  beforePassId: text('before_pass_id'),
  afterPassId: text('after_pass_id'),
  beforePaid: integer('before_paid'),
  afterPaid: integer('after_paid'),
  beforeRemaining: integer('before_remaining'),
  afterRemaining: integer('after_remaining'),
  source: text('source').notNull(),
  changedAt: text('changed_at').notNull(),
}, table => [index('balance_audit_member_idx').on(table.memberId,table.id)]);
