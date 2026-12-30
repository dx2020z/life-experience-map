import { isValidNodeId } from './ids';
import { z } from 'zod';
import type { VaultSnapshot } from './types';

/** zod v4 校验 schema：导入 / 同步 / 本地快照读取都走这里 */

const dimSchema = z.number().int().min(0).max(5);

export const relationTypeSchema = z.enum(['similar', 'prerequisite', 'complement', 'conflict']);
export const settingSchema = z.enum(['indoor', 'outdoor', 'both', 'virtual']);
export const ageRangeSchema = z.enum(['all', 'teen', 'adult', 'senior', 'mixed']);
export const nodeStatusSchema = z.enum(['wish', 'lit', 'mastered', 'avoid', 'paused', 'hidden']);
export const feelingSchema = z.enum(['like', 'neutral', 'dislike', 'complex']);

export const relationSchema = z.object({
  type: relationTypeSchema,
  target: z.string().min(1),
  weight: z.number().min(0).max(1).optional(),
});

export const dimensionsSchema = z.object({
  cost: dimSchema,
  time: dimSchema,
  energy: dimSchema,
  social: dimSchema,
  risk: dimSchema,
  setting: settingSchema,
  ageRange: ageRangeSchema,
});

export const experienceNodeSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(80),
  summary: z.string().max(200),
  categoryPath: z.array(z.string().min(1)).min(1),
  tags: z.array(z.string()).max(8),
  dimensions: dimensionsSchema,
  relations: z.array(relationSchema),
  attribution: z.string().optional(),
  createdAt: z.string().optional(),
  updatedAt: z.string().optional(),
});

export const customNodeSchema = z.object({
  id: z.string().startsWith('custom:'),
  custom: z.literal(true),
  name: z.string().min(1).max(40),
  summary: z.string().max(120),
  categoryPath: z.array(z.string().min(1)).min(1),
  tags: z.array(z.string()).max(8),
  dimensions: dimensionsSchema,
  relations: z.array(relationSchema),
  createdAt: z.string(),
  updatedAt: z.string(),
  deletedAt: z.string().optional(),
  schemaVersion: z.literal(1),
});

export const evidenceSchema = z.object({
  type: z.enum(['text', 'url']),
  value: z.string().min(1),
});

export const userRecordSchema = z.object({
  nodeId: z.string().min(1),
  status: nodeStatusSchema,
  feeling: feelingSchema.optional(),
  story: z.string().max(5000).optional(),
  dates: z.array(z.string()).optional(),
  evidence: z.array(evidenceSchema).optional(),
  wantAgain: z.boolean().optional(),
  unsureAgain: z.boolean().optional(),
  note: z.string().max(2000).optional(),
  reasons: z.partialRecord(nodeStatusSchema, z.string().max(500)).optional(),
  interest: z.enum(['有点好奇', '很想做', '特别期待']).optional(),
  company: z.enum(['独自', '朋友', '家人', '新认识的人', '不限']).optional(),
  important: z.boolean().optional(),
  visits: z
    .array(
      z.object({
        id: z.string().min(1),
        date: z.iso.date(),
        story: z.string().max(5000).optional(),
        feeling: feelingSchema.optional(),
      }),
    )
    .refine((items) => new Set(items.map((v) => v.id)).size === items.length, '经历编号重复')
    .optional(),
  changes: z.array(z.object({ at: z.string(), status: nodeStatusSchema })).optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
  deletedAt: z.string().optional(),
  schemaVersion: z.literal(1),
  visibility: z.enum(['private', 'anonymous', 'status-only', 'story']).optional(),
});

export const vaultSettingsSchema = z.object({
  theme: z.enum(['dark', 'light', 'system']),
  reducedMotion: z.boolean().optional(),
  lastExportAt: z.string().optional(),
});

export const syncInfoSchema = z.object({
  gistId: z.string().optional(),
  lastSyncAt: z.string().optional(),
  lastSyncStatus: z.enum(['ok', 'error']).optional(),
  autoPull: z.boolean().optional(),
});

export const vaultSnapshotSchema = z
  .object({
    schemaVersion: z.literal(1),
    exportedAt: z.string().optional(),
    deviceId: z.string().min(1),
    records: z.record(z.string(), userRecordSchema),
    customNodes: z.record(z.string(), customNodeSchema),
    settings: vaultSettingsSchema,
    sync: syncInfoSchema.optional(),
  })
  // Preserve opaque legacy keys. Only addressable stars can be edited by a record ID.
  // Do not accept any alias that points at a second, existing record.
  .refine(
    (v) =>
      Object.entries(v.records).every(
        ([id, r]) => id === r.nodeId || (!isValidNodeId(id) && !Object.hasOwn(v.records, r.nodeId)),
      ) && Object.entries(v.customNodes).every(([id, c]) => id === c.id),
    '星体编号与记录不一致',
  );

export type ParsedVaultSnapshot = z.infer<typeof vaultSnapshotSchema>;

/** 把 zod 错误压成一句可读中文 */
export function formatZodError(error: z.ZodError): string {
  const first = error.issues[0];
  if (!first) return '数据格式不正确';
  const path = first.path.length > 0 ? first.path.join('.') : '根';
  return `${path}: ${first.message}`;
}

export function safeParseVaultSnapshot(input: unknown): VaultSnapshot | null {
  const result = vaultSnapshotSchema.safeParse(input);
  return result.success ? (result.data as VaultSnapshot) : null;
}
