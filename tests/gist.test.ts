import { describe, expect, it, vi } from 'vitest';
import { GistAdapter } from '../src/sync/GistAdapter';
import { SYNC_FILE_NAME } from '../src/sync/SyncAdapter';
import type { EncryptedEnvelope } from '../src/sync/SyncAdapter';

const ENVELOPE: EncryptedEnvelope = {
  v: 1,
  kdf: { name: 'PBKDF2', hash: 'SHA-256', iterations: 600000, salt: 'c2FsdA==' },
  cipher: { name: 'AES-GCM', iv: 'aXY=' },
  data: 'ZGF0YQ==',
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

describe('GistAdapter', () => {
  it('首次 push 创建 secret gist 并回调 gistId', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse({ id: 'new-gist-id' }, 201));
    let saved: string | undefined;
    const adapter = new GistAdapter({ token: 'test-token', fetchImpl: fetchImpl as unknown as typeof fetch, onGistId: (id) => (saved = id) });
    await adapter.push(ENVELOPE);
    expect(saved).toBe('new-gist-id');
    const [url, init] = fetchImpl.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://api.github.com/gists');
    expect(init.method).toBe('POST');
    const body = JSON.parse(String(init.body)) as { public: boolean; files: Record<string, { content: string }> };
    expect(body.public).toBe(false);
    expect(body.files[SYNC_FILE_NAME]?.content).toBe(JSON.stringify(ENVELOPE));
    const headers = init.headers as Record<string, string>;
    expect(headers.Authorization).toBe('Bearer test-token');
    expect(headers['X-GitHub-Api-Version']).toBe('2022-11-28');
  });

  it('有 gistId 时 push 走 PATCH', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse({ id: 'existing' }));
    const adapter = new GistAdapter({ token: 'test-token', gistId: 'existing', fetchImpl: fetchImpl as unknown as typeof fetch });
    await adapter.push(ENVELOPE);
    const [url, init] = fetchImpl.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://api.github.com/gists/existing');
    expect(init.method).toBe('PATCH');
  });

  it('pull 读取文件内容', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse({ files: { [SYNC_FILE_NAME]: { content: JSON.stringify(ENVELOPE) } } }));
    const adapter = new GistAdapter({ token: 'test-token', gistId: 'abc', fetchImpl: fetchImpl as unknown as typeof fetch });
    const env = await adapter.pull();
    expect(env).toEqual(ENVELOPE);
    expect((fetchImpl.mock.calls[0] as [string])[0]).toBe('https://api.github.com/gists/abc');
  });

  it('没有 gistId 时 pull 返回 null 且不发请求', async () => {
    const fetchImpl = vi.fn();
    const adapter = new GistAdapter({ token: 'test-token', fetchImpl: fetchImpl as unknown as typeof fetch });
    expect(await adapter.pull()).toBeNull();
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('truncated 时用 raw_url 再取一次', async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ files: { [SYNC_FILE_NAME]: { content: '{"partial"', truncated: true, raw_url: 'https://raw.example/f' } } }))
      .mockResolvedValueOnce(new Response(JSON.stringify(ENVELOPE), { status: 200 }));
    const adapter = new GistAdapter({ token: 'test-token', gistId: 'abc', fetchImpl: fetchImpl as unknown as typeof fetch });
    const env = await adapter.pull();
    expect(env).toEqual(ENVELOPE);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    expect((fetchImpl.mock.calls[1] as [string])[0]).toBe('https://raw.example/f');
  });

  it('401/404 映射为可读错误', async () => {
    const fetch401 = vi.fn().mockResolvedValue(jsonResponse({ message: 'Bad credentials' }, 401));
    const a1 = new GistAdapter({ token: 'test-token', gistId: 'x', fetchImpl: fetch401 as unknown as typeof fetch });
    await expect(a1.pull()).rejects.toMatchObject({ code: 'unauthorized' });
    const fetch404 = vi.fn().mockResolvedValue(jsonResponse({ message: 'Not Found' }, 404));
    const a2 = new GistAdapter({ token: 'test-token', gistId: 'x', fetchImpl: fetch404 as unknown as typeof fetch });
    await expect(a2.pull()).rejects.toMatchObject({ code: 'not-found' });
  });

  it('超时映射为 timeout', async () => {
    const fetchImpl = vi.fn().mockImplementation((_url: string, init: RequestInit) => {
      return new Promise((_resolve, reject) => {
        init.signal?.addEventListener('abort', () => {
          const err = new Error('aborted');
          err.name = 'AbortError';
          reject(err);
        });
      });
    });
    const adapter = new GistAdapter({ token: 'test-token', gistId: 'x', fetchImpl: fetchImpl as unknown as typeof fetch, timeoutMs: 20 });
    await expect(adapter.pull()).rejects.toMatchObject({ code: 'timeout' });
  });
});
