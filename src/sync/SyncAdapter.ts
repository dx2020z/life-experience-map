import { decryptJson, encryptJson, isEncryptedEnvelope, type EncryptedEnvelope } from './crypto';

/**
 * 同步适配器接口：业务层只依赖这个接口。
 * 未来的 SupabaseAdapter / 自建后端适配器实现同样的两个方法即可。
 */
export interface SyncAdapter {
  /** 拉取远端加密信封；远端尚无数据返回 null */
  pull(): Promise<EncryptedEnvelope | null>;
  /** 推送加密信封；首次推送时由实现方负责创建并保存远端标识 */
  push(envelope: EncryptedEnvelope): Promise<void>;
  /** 远端标识（如 gistId），用于展示和诊断 */
  describe?(): string;
}

export type SyncErrorCode =
  | 'unauthorized'
  | 'forbidden'
  | 'not-found'
  | 'network'
  | 'timeout'
  | 'bad-request'
  | 'server'
  | 'decrypt'
  | 'unknown';

export class SyncError extends Error {
  readonly code: SyncErrorCode;
  readonly status?: number;

  constructor(code: SyncErrorCode, message: string, status?: number) {
    super(message);
    this.name = 'SyncError';
    this.code = code;
    this.status = status;
  }
}

export const SYNC_FILE_NAME = 'life-experience-map.enc.json';
export const SYNC_DESCRIPTION = 'life-experience-map encrypted vault';

export { encryptJson, decryptJson, isEncryptedEnvelope };
export type { EncryptedEnvelope };
