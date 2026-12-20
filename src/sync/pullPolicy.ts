import type { VaultSnapshot } from '../core/types';

/** 打开应用时是否应自动拉取：需要用户开启 autoPull 且已配置 gistId */
export function shouldAutoPull(snapshot: VaultSnapshot | null): boolean {
  return Boolean(snapshot?.sync?.autoPull && snapshot?.sync?.gistId);
}
