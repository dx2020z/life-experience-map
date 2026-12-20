/**
 * ID 规则：
 * - 公共节点：exp.<段>.<段>...（小写字母/数字/连字符，至少两段），发布后不改
 * - 自定义节点：custom:<uuid>
 */

const PUBLIC_ID_RE = /^exp\.[a-z0-9]+(?:-[a-z0-9]+)*(?:\.[a-z0-9]+(?:-[a-z0-9]+)*)+$/;

export function isCustomId(id: string): boolean {
  return id.startsWith('custom:');
}

export function isPublicId(id: string): boolean {
  return PUBLIC_ID_RE.test(id);
}

export function isValidNodeId(id: string): boolean {
  return isCustomId(id) ? id.length > 'custom:'.length : isPublicId(id);
}

/** 生成 uuid；非安全上下文没有 randomUUID 时退回 getRandomValues 手工拼装 */
export function newUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  }
  // RFC 4122 v4
  const b = bytes;
  b[6] = ((b[6] ?? 0) & 0x0f) | 0x40;
  b[8] = ((b[8] ?? 0) & 0x3f) | 0x80;
  const hex = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function makeCustomId(): string {
  return `custom:${newUuid()}`;
}
