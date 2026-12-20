import type { VaultSnapshot } from '../core/types';
import { newUuid } from '../core/ids';

export function createDefaultSnapshot(deviceId?: string): VaultSnapshot {
  return {
    schemaVersion: 1,
    deviceId: deviceId ?? newUuid(),
    records: {},
    customNodes: {},
    settings: { theme: 'dark' },
  };
}
