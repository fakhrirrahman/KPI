#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/5e0d4d7c2b327d721d6ca7f20c44c778b845cf9146a4358ccde17b8c751b2c70/contract';
import startContract from '../../snapshots/5e0d4d7c2b327d721d6ca7f20c44c778b845cf9146a4358ccde17b8c751b2c70/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/be9fec723d2fe0bf6ba46e915397dcbbef1ee53def07d3a2612381e53c95ecf6/contract';
import endContract from '../../snapshots/be9fec723d2fe0bf6ba46e915397dcbbef1ee53def07d3a2612381e53c95ecf6/contract.json' with { type: 'json' };
import {
  Migration,
  MigrationCLI,
  col,
  fn,
  lit,
  primaryKey,
  sql,
} from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'CoachingCase',
        columns: [
          col('approvedAt', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('approvedById', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('approverLevel', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('caseKind', 'text', {
            notNull: true,
            default: lit('INTERNAL'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('category', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('code', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('commitment', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('commitmentAt', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('commitmentById', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('commitmentOnBehalf', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('createdById', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('errorCode', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('eventDate', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('expiryDate', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('kpiDefinitionId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('narrative', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('periodId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('personnelId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('proposedById', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('recommendation', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('reconNote', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('sanctionLabel', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('source', 'text', {
            notNull: true,
            default: lit('Team Leader'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('status', 'text', {
            notNull: true,
            default: lit('WAIT_COMMITMENT'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('targetDate', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('type', 'text', {
            notNull: true,
            default: lit('Coaching'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'Personnel',
        columns: [
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('isActive', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('nik', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('position', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('supervisorNik', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('teamLeaderNik', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('unitId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.addColumn({
        schema: 'public',
        table: 'User',
        column: col('nik', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addUnique({
        schema: 'public',
        table: 'CoachingCase',
        constraint: 'CoachingCase_code_key',
        columns: ['code'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'Personnel',
        constraint: 'Personnel_nik_key',
        columns: ['nik'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'User',
        constraint: 'User_nik_key',
        columns: ['nik'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'CoachingCase',
        index: 'CoachingCase_approvedById_idx_01ef8410',
        columns: ['approvedById'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'CoachingCase',
        index: 'CoachingCase_commitmentById_idx_3e2b61fd',
        columns: ['commitmentById'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'CoachingCase',
        index: 'CoachingCase_createdById_idx_8bf640ed',
        columns: ['createdById'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'CoachingCase',
        index: 'CoachingCase_kpiDefinitionId_idx_a3676780',
        columns: ['kpiDefinitionId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'CoachingCase',
        index: 'CoachingCase_periodId_idx_f0176b8a',
        columns: ['periodId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'CoachingCase',
        index: 'CoachingCase_personnelId_idx_3649ff23',
        columns: ['personnelId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'CoachingCase',
        index: 'CoachingCase_proposedById_idx_5c61bc5f',
        columns: ['proposedById'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'CoachingCase',
        index: 'CoachingCase_status_idx_e98638ab',
        columns: ['status'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Personnel',
        index: 'Personnel_supervisorNik_idx_342edcb9',
        columns: ['supervisorNik'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Personnel',
        index: 'Personnel_teamLeaderNik_idx_8bcbb171',
        columns: ['teamLeaderNik'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Personnel',
        index: 'Personnel_unitId_idx_be785412',
        columns: ['unitId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'CoachingCase',
        foreignKey: {
          name: 'CoachingCase_approvedById_fkey',
          columns: ['approvedById'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'CoachingCase',
        foreignKey: {
          name: 'CoachingCase_commitmentById_fkey',
          columns: ['commitmentById'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'CoachingCase',
        foreignKey: {
          name: 'CoachingCase_createdById_fkey',
          columns: ['createdById'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'CoachingCase',
        foreignKey: {
          name: 'CoachingCase_kpiDefinitionId_fkey',
          columns: ['kpiDefinitionId'],
          references: { schema: 'public', table: 'KpiDefinition', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'CoachingCase',
        foreignKey: {
          name: 'CoachingCase_periodId_fkey',
          columns: ['periodId'],
          references: { schema: 'public', table: 'Period', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'CoachingCase',
        foreignKey: {
          name: 'CoachingCase_personnelId_fkey',
          columns: ['personnelId'],
          references: { schema: 'public', table: 'Personnel', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'CoachingCase',
        foreignKey: {
          name: 'CoachingCase_proposedById_fkey',
          columns: ['proposedById'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Personnel',
        foreignKey: {
          name: 'Personnel_unitId_fkey',
          columns: ['unitId'],
          references: { schema: 'public', table: 'Unit', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
