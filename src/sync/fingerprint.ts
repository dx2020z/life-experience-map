/**
 * 同步凭据指纹：把令牌 / 同步密码变成 8 位十六进制短码，用于两台设备肉眼比对
 * 「是不是填的同一个」。不可逆，只用于自检展示，不参与加密。
 */
export async function credentialFingerprint(value: string): Promise<string> {
  if (!value) return '—';
  const raw = `life-experience-map:${value}`;
  try {
    const subtle = globalThis.crypto?.subtle;
    if (!subtle) throw new Error('no subtle');
    const digest = await subtle.digest('SHA-256', new TextEncoder().encode(raw));
    return Array.from(new Uint8Array(digest).slice(0, 4))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  } catch {
    // 非安全上下文（如局域网 http）没有 WebCrypto：用 FNV-1a 兜底
    let h = 2166136261;
    for (let i = 0; i < raw.length; i += 1) {
      h ^= raw.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return (h >>> 0).toString(16).padStart(8, '0');
  }
}
