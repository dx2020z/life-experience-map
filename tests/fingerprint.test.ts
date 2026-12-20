import { describe, expect, it } from 'vitest';
import { credentialFingerprint } from '../src/sync/fingerprint';

describe('credentialFingerprint', () => {
  it('同一输入稳定得到 8 位十六进制短码', async () => {
    const a = await credentialFingerprint('ghp_example_token_1234567890');
    const b = await credentialFingerprint('ghp_example_token_1234567890');
    expect(a).toBe(b);
    expect(a).toMatch(/^[0-9a-f]{8}$/);
  });

  it('不同输入得到不同短码', async () => {
    const a = await credentialFingerprint('passphrase-one');
    const b = await credentialFingerprint('passphrase-two');
    expect(a).not.toBe(b);
  });

  it('空值显示占位符', async () => {
    expect(await credentialFingerprint('')).toBe('—');
  });

  it('不包含原始凭据的内容', async () => {
    const secret = 'ghp_verysecretvalue';
    const fp = await credentialFingerprint(secret);
    expect(fp).not.toContain('ghp_');
    expect(fp).not.toContain(secret);
  });
});
