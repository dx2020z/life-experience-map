import { useEffect, useRef, useState } from 'react';
import { deviceSecretsStore, type DeviceSecrets } from '../storage/deviceSecrets';
import { useVaultStore } from '../state/vaultStore';
import { useSyncStore } from '../state/syncStore';
import { useUiStore } from '../state/uiStore';
import { exportSnapshot, parseImport, applyImport, type ImportMode } from '../storage/exportImport';
import { credentialFingerprint } from '../sync/fingerprint';

/**
 * 设置面板：同步配置、导入导出、冲突日志、隐私说明。
 * token 与同步密码只存本机 deviceSecrets，不显示已保存的值。
 */
export function SettingsPanel() {
  const snapshot = useVaultStore((s) => s.snapshot);
  const replaceSnapshot = useVaultStore((s) => s.replaceSnapshot);
  const updateSync = useVaultStore((s) => s.updateSync);
  const pushToast = useUiStore((s) => s.pushToast);
  const { busy, phase, message, conflicts, verify } = useSyncStore();

  const [token, setToken] = useState('');
  const [passphrase, setPassphrase] = useState('');
  const [gistId, setGistId] = useState(snapshot?.sync?.gistId ?? '');
  const [hasToken, setHasToken] = useState(false);
  const [hasPassphrase, setHasPassphrase] = useState(false);
  const [tokenFp, setTokenFp] = useState('—');
  const [passFp, setPassFp] = useState('—');
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [importMode, setImportMode] = useState<ImportMode>('merge');

  const secretsStore = deviceSecretsStore;

  useEffect(() => {
    void secretsStore.load().then(async (s: DeviceSecrets) => {
      setHasToken(Boolean(s.token));
      setHasPassphrase(Boolean(s.passphrase));
      setTokenFp(await credentialFingerprint(s.token ?? ''));
      setPassFp(await credentialFingerprint(s.passphrase ?? ''));
    });
  }, [secretsStore]);

  async function saveSecrets() {
    const current = await secretsStore.load();
    const next: DeviceSecrets = {
      token: token.trim() ? token.trim() : current.token,
      passphrase: passphrase ? passphrase : current.passphrase,
    };
    if (next.passphrase && next.passphrase.length < 8) {
      pushToast('error', '同步密码至少 8 位');
      return;
    }
    await secretsStore.save(next);
    setToken('');
    setPassphrase('');
    setHasToken(Boolean(next.token));
    setHasPassphrase(Boolean(next.passphrase));
    setTokenFp(await credentialFingerprint(next.token ?? ''));
    setPassFp(await credentialFingerprint(next.passphrase ?? ''));
    pushToast('success', '凭据已保存在本机（不会进导出/同步）');
  }

  async function clearSecrets() {
    await secretsStore.clear();
    setHasToken(false);
    setHasPassphrase(false);
    setTokenFp('—');
    setPassFp('—');
    pushToast('info', '已清除本机凭据');
  }

  function saveGistId() {
    updateSync({ gistId: gistId.trim() || undefined });
    pushToast('success', '同步编号已保存');
  }

  async function copyGistId() {
    const id = snapshot?.sync?.gistId;
    if (!id) {
      pushToast('info', '还没有同步编号，先在本机点「立即同步」创建');
      return;
    }
    try {
      await navigator.clipboard.writeText(id);
      pushToast('success', '已复制同步编号，去手机设置里粘贴');
    } catch {
      pushToast('error', '复制失败，请手动选中编号复制');
    }
  }

  /** 把屏幕上刚填的令牌/密码/编号一并落盘，避免忘了点保存按钮（同步与自检共用） */
  async function persistDraft(): Promise<boolean> {
    const typedToken = token.trim();
    const typedPass = passphrase;
    if (typedToken || typedPass) {
      const current = await secretsStore.load();
      const next: DeviceSecrets = {
        token: typedToken || current.token,
        passphrase: typedPass || current.passphrase,
      };
      if (next.passphrase && next.passphrase.length < 8) {
        pushToast('error', '同步密码至少 8 位');
        return false;
      }
      await secretsStore.save(next);
      setToken('');
      setPassphrase('');
      setHasToken(Boolean(next.token));
      setHasPassphrase(Boolean(next.passphrase));
      setTokenFp(await credentialFingerprint(next.token ?? ''));
      setPassFp(await credentialFingerprint(next.passphrase ?? ''));
    }
    const trimmedGist = gistId.trim();
    if (trimmedGist !== (snapshot?.sync?.gistId ?? '')) {
      updateSync({ gistId: trimmedGist || undefined });
    }
    return true;
  }

  /** 点「立即同步」时，把屏幕上刚填的凭据/编号一并保存 */
  async function handleSyncNow() {
    if (!(await persistDraft())) return;
    await useSyncStore.getState().syncNow();
    // 首次同步会在远端创建 Gist；编号回填到输入框，方便复制到另一台设备
    setGistId(useVaultStore.getState().snapshot?.sync?.gistId ?? '');
  }

  /** 只读自检：不写远端，只验证令牌/密码/编号是否能对上同一个远端。
   *  之前必须先保存屏幕上刚输入的编号与凭据，否则「检查连接」读不到草稿 */
  async function handleVerify() {
    if (!(await persistDraft())) return;
    await useSyncStore.getState().verifyConnection();
  }

  function handleExport() {
    if (!snapshot) return;
    const { fileName, content } = exportSnapshot(snapshot);
    downloadJson(fileName, content);
    const now = new Date().toISOString();
    replaceSnapshot({ ...snapshot, settings: { ...snapshot.settings, lastExportAt: now } });
    pushToast('success', `已导出 ${fileName}`);
  }

  async function handleImportFile(file: File) {
    try {
      const text = await file.text();
      const incoming = parseImport(text);
      if (!snapshot) return;
      if (importMode === 'overwrite') {
        const ok = window.confirm('覆盖导入会替换本机全部记录（先自动导出当前数据作为备份），确定继续？');
        if (!ok) return;
        const backup = exportSnapshot(snapshot);
        downloadJson(backup.fileName, backup.content);
      }
      const result = applyImport(snapshot, incoming, importMode);
      replaceSnapshot(result.snapshot);
      pushToast(
        'success',
        `导入完成（${importMode === 'merge' ? '合并' : '覆盖'}）：新增 ${result.stats.added}，更新 ${result.stats.updated}，删除 ${result.stats.removed}，冲突 ${result.stats.conflicts}`,
      );
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : '导入失败');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  const lastSync = snapshot?.sync?.lastSyncAt;

  return (
    <div className="side-panel__body" data-testid="settings-panel">
      <div className="panel-head">
        <span className="panel-head__title">同步</span>
        <span className="panel-head__meta">你的夜空</span>
      </div>
      <p style={{ fontSize: 12, color: 'var(--text-3)', marginTop: 0 }}>
        数据会先在你本机用同步密码加密（AES-256），再存进一个只有链接的隐藏空间。
        隐藏空间不等于私密：拿到链接的人也能读到密文，但读不出内容。
        令牌需要用经典方式生成，只勾选 gist 一项权限即可。
      </p>
      <div className="field">
        <label htmlFor="sync-token">同步令牌 {hasToken ? '（已保存）' : ''}</label>
        <input id="sync-token" type="password" value={token} onChange={(e) => setToken(e.target.value)} placeholder="只保存在本机，不会上传" autoComplete="off" />
        {hasToken && (
          <span className="field__hint">
            本机已存令牌指纹：<code className="fp">{tokenFp}</code>（手机上也应显示同一串，说明填的是同一个令牌）
          </span>
        )}
      </div>
      <div className="field">
        <label htmlFor="sync-pass">同步密码 {hasPassphrase ? '（已保存）' : ''}</label>
        <input id="sync-pass" type="password" value={passphrase} onChange={(e) => setPassphrase(e.target.value)} placeholder="至少 8 位，用于加密你的星图" autoComplete="off" />
        {hasPassphrase && (
          <span className="field__hint">
            本机已存密码指纹：<code className="fp">{passFp}</code>（两台设备必须一致；不一致就会解密失败）
          </span>
        )}
      </div>
      <div className="field">
        <label htmlFor="sync-gist">同步编号（首次留空，同步后自动创建）</label>
        <input id="sync-gist" value={gistId} onChange={(e) => setGistId(e.target.value)} placeholder="可选：已有同步编号" />
      </div>
      <div className="row">
        <button className="btn btn--sm" onClick={() => void saveSecrets()}>
          保存本机凭据
        </button>
        <button className="btn btn--sm" onClick={saveGistId}>
          保存同步编号
        </button>
        <button className="btn btn--sm" onClick={() => void copyGistId()}>
          复制同步编号
        </button>
        <button className="btn btn--sm btn--ghost" onClick={() => void clearSecrets()}>
          清除本机凭据
        </button>
      </div>

      <div className="row" style={{ marginTop: 10 }}>
        <button className="btn btn--primary" disabled={busy} onClick={() => void handleSyncNow()}>
          {busy ? '同步中…' : '立即同步'}
        </button>
        <button
          className="btn"
          data-testid="verify-sync"
          disabled={verify.phase === 'checking'}
          onClick={() => void handleVerify()}
        >
          {verify.phase === 'checking' ? '检查中…' : '检查连接'}
        </button>
        <label className="row" style={{ fontSize: 12, color: 'var(--text-2)' }}>
          <input
            type="checkbox"
            checked={Boolean(snapshot?.sync?.autoPull)}
            onChange={(e) => updateSync({ autoPull: e.target.checked })}
          />
          打开时自动拉取
        </label>
      </div>
      {verify.message && (
        <p
          data-testid="verify-result"
          className={`verify-line ${verify.phase === 'error' ? 'verify-line--error' : verify.phase === 'ok' ? 'verify-line--ok' : ''}`}
          role="status"
        >
          {verify.message}
        </p>
      )}
      <details className="sync-help">
        <summary>手机怎么连上同一个夜空？</summary>
        <ol>
          <li>电脑上先填好令牌与同步密码，点「立即同步」；首次会自动创建一个同步编号。</li>
          <li>点「复制同步编号」，在手机打开同一个网址 → 设置。</li>
          <li>手机上填同一个令牌、同一个同步密码，粘贴同步编号，点「立即同步」。</li>
          <li>之后勾选「打开时自动拉取」：打开 App 自动取最新；改动后由你在设置里点「立即同步」上传。</li>
        </ol>
        <p>令牌和同步密码只存在本机；同步密码不能忘，忘了就读不回已加密的远端数据。</p>
        <p>
          不确定两台设备是不是同一套配置？两台都点「检查连接」：都显示「连接正常」且远端记录数一致，就说明通了；
          再对照「令牌指纹」「密码指纹」两串短码，两台一样才算填对。
        </p>
      </details>
      {message && (
        <p style={{ fontSize: 12, color: phase === 'error' ? 'var(--danger)' : 'var(--text-2)' }} role="status">
          {message}
        </p>
      )}
      <p style={{ fontSize: 11, color: 'var(--text-3)' }}>
          上次同步：{lastSync ? new Date(lastSync).toLocaleString() : '从未'} · 状态：{syncStatusLabel(snapshot?.sync?.lastSyncStatus)}
      </p>

      {conflicts.length > 0 && (
        <div className="section">
          <h3 className="section__title">冲突日志（最近 {conflicts.length} 条，保留本地）</h3>
          <ul style={{ margin: 0, paddingLeft: 16, fontSize: 12, color: 'var(--text-2)' }}>
            {conflicts.slice(-5).map((c, i) => (
              <li key={`${c.nodeId}-${i}`}>
                {c.nodeId}：{c.winner === 'local' ? '本地' : '远端'}胜出（{new Date(c.at).toLocaleString()}）
              </li>
            ))}
          </ul>
        </div>
      )}

      <h3 className="section__title" style={{ marginTop: 18 }}>
        导入 / 导出
      </h3>
      <div className="row">
        <button className="btn" onClick={handleExport}>
          导出备份
        </button>
        <select
          aria-label="导入模式"
          value={importMode}
          onChange={(e) => setImportMode(e.target.value as ImportMode)}
          style={{ background: 'var(--bg-2)', border: '1px solid var(--rule-soft)', borderRadius: 2, padding: '4px 6px' }}
        >
          <option value="merge">导入：合并（推荐）</option>
          <option value="overwrite">导入：覆盖</option>
        </select>
        <button className="btn" onClick={() => fileRef.current?.click()}>
          选择备份文件导入
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          style={{ display: 'none' }}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void handleImportFile(f);
          }}
        />
      </div>
      <p style={{ fontSize: 11, color: 'var(--text-3)' }}>
        上次导出：{snapshot?.settings.lastExportAt ? new Date(snapshot.settings.lastExportAt).toLocaleString() : '从未'}
        （导出文件含个人记录，请勿公开）
      </p>
    </div>
  );
}

function syncStatusLabel(status: 'ok' | 'error' | undefined): string {
  if (status === 'ok') return '正常';
  if (status === 'error') return '失败';
  return '—';
}

function downloadJson(fileName: string, content: string): void {
  const blob = new Blob([content], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);
}
