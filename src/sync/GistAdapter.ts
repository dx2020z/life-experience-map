import {
  SYNC_DESCRIPTION,
  SYNC_FILE_NAME,
  SyncError,
  type EncryptedEnvelope,
  type SyncAdapter,
} from './SyncAdapter';

/**
 * GitHub Gist 适配器（唯一允许出现 api.github.com 与 gist 字样的业务代码）。
 * - 使用 classic PAT，仅需 gist scope。
 * - 远端文件：life-experience-map.enc.json（加密信封 JSON 字符串）。
 * - 首次 push 无 gistId 时 POST /gists 创建 secret gist（public:false）。
 * - 有 gistId 时 PATCH /gists/{id}。
 * - pull：GET /gists/{id}；若 content 被截断（truncated）则用 raw_url 再取一次。
 */

const API_BASE = 'https://api.github.com';
const API_VERSION = '2022-11-28';
const TIMEOUT_MS = 10_000;

export interface GistAdapterOptions {
  token: string;
  gistId?: string;
  /** 测试注入；默认 globalThis.fetch */
  fetchImpl?: typeof fetch;
  /** 测试注入；默认 10s */
  timeoutMs?: number;
  /** 创建 gist 后回调新 id（供调用方保存） */
  onGistId?: (gistId: string) => void;
}

interface GistFile {
  content?: string;
  truncated?: boolean;
  raw_url?: string;
}

interface GistResponse {
  id?: string;
  files?: Record<string, GistFile>;
  message?: string;
}

export class GistAdapter implements SyncAdapter {
  private readonly token: string;
  private gistId: string | undefined;
  private readonly fetchImpl: typeof fetch;
  private readonly timeoutMs: number;
  private readonly onGistId?: (gistId: string) => void;

  constructor(options: GistAdapterOptions) {
    if (!options.token) throw new SyncError('unauthorized', '缺少 GitHub Token');
    this.token = options.token;
    this.gistId = options.gistId;
    this.fetchImpl = options.fetchImpl ?? globalThis.fetch.bind(globalThis);
    this.timeoutMs = options.timeoutMs ?? TIMEOUT_MS;
    this.onGistId = options.onGistId;
  }

  describe(): string {
    return this.gistId ? `gist:${this.gistId}` : 'gist:未创建';
  }

  private headers(): Record<string, string> {
    return {
      Authorization: `Bearer ${this.token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': API_VERSION,
      'Content-Type': 'application/json',
      'User-Agent': 'life-experience-map',
    };
  }

  private async request(url: string, init: RequestInit): Promise<GistResponse> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    let res: Response;
    try {
      res = await this.fetchImpl(url, { ...init, headers: this.headers(), signal: controller.signal });
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        throw new SyncError('timeout', '请求 GitHub 超时（10 秒），请检查网络后重试');
      }
      throw new SyncError('network', '网络错误：无法连接 GitHub');
    } finally {
      clearTimeout(timer);
    }
    if (!res.ok) {
      let message = `GitHub 返回 ${res.status}`;
      try {
        const body = (await res.json()) as GistResponse;
        if (body.message) message = body.message;
      } catch {
        // 忽略解析失败，用状态码兜底
      }
      if (res.status === 401) throw new SyncError('unauthorized', `Token 无效或已过期（${message}）`, 401);
      if (res.status === 403) throw new SyncError('forbidden', `没有权限（${message}）`, 403);
      if (res.status === 404) throw new SyncError('not-found', `Gist 不存在或无权限读取（${message}）`, 404);
      if (res.status === 422) throw new SyncError('bad-request', `请求参数被拒绝（${message}）`, 422);
      if (res.status >= 500) throw new SyncError('server', `GitHub 服务异常（${message}）`, res.status);
      throw new SyncError('unknown', message, res.status);
    }
    return (await res.json()) as GistResponse;
  }

  async pull(): Promise<EncryptedEnvelope | null> {
    if (!this.gistId) return null;
    const data = await this.request(`${API_BASE}/gists/${encodeURIComponent(this.gistId)}`, {
      method: 'GET',
    });
    const file = data.files?.[SYNC_FILE_NAME];
    if (!file) return null;
    let content = file.content ?? '';
    if (file.truncated && file.raw_url) {
      const rawRes = await this.fetchImpl(file.raw_url, {
        method: 'GET',
        headers: { Authorization: `Bearer ${this.token}`, 'User-Agent': 'life-experience-map' },
      });
      if (!rawRes.ok) throw new SyncError('server', `读取完整文件失败（${rawRes.status}）`, rawRes.status);
      content = await rawRes.text();
    }
    try {
      return JSON.parse(content) as EncryptedEnvelope;
    } catch {
      throw new SyncError('unknown', '远端文件不是有效的 JSON');
    }
  }

  async push(envelope: EncryptedEnvelope): Promise<void> {
    const content = JSON.stringify(envelope);
    const files = { [SYNC_FILE_NAME]: { content } };
    if (!this.gistId) {
      const created = await this.request(`${API_BASE}/gists`, {
        method: 'POST',
        body: JSON.stringify({ description: SYNC_DESCRIPTION, public: false, files }),
      });
      if (!created.id) throw new SyncError('unknown', '创建 Gist 成功但没有返回 id');
      this.gistId = created.id;
      this.onGistId?.(created.id);
      return;
    }
    await this.request(`${API_BASE}/gists/${encodeURIComponent(this.gistId)}`, {
      method: 'PATCH',
      body: JSON.stringify({ description: SYNC_DESCRIPTION, files }),
    });
  }
}
