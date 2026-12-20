import { describe, expect, it } from 'vitest';
import { decryptJson, encryptJson, isEncryptedEnvelope } from '../src/sync/crypto';

describe('WebCrypto 信封', () => {
  it('加解密往返一致', async () => {
    const value = { hello: '世界', n: 42, nested: { ok: true } };
    const env = await encryptJson(value, 'test-passphrase');
    expect(isEncryptedEnvelope(env)).toBe(true);
    const out = await decryptJson<typeof value>(env, 'test-passphrase');
    expect(out).toEqual(value);
  });

  it('错误密码解密失败', async () => {
    const env = await encryptJson({ a: 1 }, 'test-passphrase');
    await expect(decryptJson(env, 'wrong-passphrase')).rejects.toThrow('解密失败');
  });

  it('每次加密的 salt/iv 不同，密文不同', async () => {
    const a = await encryptJson({ a: 1 }, 'test-passphrase');
    const b = await encryptJson({ a: 1 }, 'test-passphrase');
    expect(a.kdf.salt).not.toBe(b.kdf.salt);
    expect(a.cipher.iv).not.toBe(b.cipher.iv);
    expect(a.data).not.toBe(b.data);
  });

  it('密码过短被拒绝', async () => {
    await expect(encryptJson({ a: 1 }, 'short')).rejects.toThrow('至少 8 位');
  });

  it('非法信封被拒绝', async () => {
    expect(isEncryptedEnvelope({ v: 1 })).toBe(false);
    await expect(decryptJson({ v: 1 } as never, 'test-passphrase')).rejects.toThrow('信封格式');
  });

  it('信封不含明文', async () => {
    const env = await encryptJson({ secret: '我的秘密故事' }, 'test-passphrase');
    expect(JSON.stringify(env)).not.toContain('我的秘密故事');
  });
});
