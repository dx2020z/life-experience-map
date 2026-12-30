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
import type { ExperienceNode } from '../core/types';
import { ContextExport } from './ContextExport';
export function SettingsPanel({
  nodes,
  visible,
}: {
  nodes: ExperienceNode[];
  visible: ExperienceNode[];
}) {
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
  const [linkExisting, link] = useState(!!snapshot?.sync?.gistId);
  const [pending, wait] = useState(false);
  const working = busy || pending || verify.phase === 'checking';
  const [loaded, loadedSecrets] = useState(false);
  const [clearAsked, askClear] = useState(false);
  const [detachAsked, askDetach] = useState(false);
  async function act(job: () => Promise<void>) {
    if (working) return;
    wait(true);
    try {
      await job();
    } catch {
      pushToast('error', '本机操作未完成，请检查浏览器存储空间并重试。');
    } finally {
      wait(false);
    }
  }

  useEffect(() => {
    void secretsStore
      .load()
      .then(async (s: DeviceSecrets) => {
        setHasToken(Boolean(s.token));
        setHasPassphrase(Boolean(s.passphrase));
        setTokenFp(await credentialFingerprint(s.token ?? ''));
        setPassFp(await credentialFingerprint(s.passphrase ?? ''));
        loadedSecrets(true);
      })
      .catch(() => pushToast('error', '读取同步配置失败，请重新打开设置。'));
  }, [secretsStore, pushToast]);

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
    useSyncStore.setState({ verify: { phase: 'idle', message: null } });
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
    useSyncStore.setState({ verify: { phase: 'idle', message: null } });
    askClear(false);
    setToken('');
    setPassphrase('');
    setHasToken(false);
    setHasPassphrase(false);
    setTokenFp('—');
    setPassFp('—');
    pushToast('info', '已清除本机凭据');
  }

  function saveGistId() {
    if (!gistId.trim()) {
      pushToast('error', '请先填入同步编号');
      return;
    }
    useSyncStore.setState({ verify: { phase: 'idle', message: null } });
    updateSync({ gistId: gistId.trim() });
    pushToast('success', '同步编号已保存');
  }

  async function copyGistId() {
    const id = gistId.trim();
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
    if ((linkExisting || snapshot?.sync?.gistId) && !gistId.trim()) {
      pushToast('error', '请填入另一台设备的同步编号');
      return false;
    }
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
      useSyncStore.setState({ verify: { phase: 'idle', message: null } });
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
    useSyncStore.setState({ verify: { phase: 'idle', message: null } });
    await useSyncStore.getState().syncNow();
    // 首次同步会在远端创建 Gist；编号回填到输入框，方便复制到另一台设备
    const id = useVaultStore.getState().snapshot?.sync?.gistId ?? '';
    setGistId(id);
    if (id) link(true);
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
      const snapshot = useVaultStore.getState().snapshot;
      if (!snapshot) return;
      if (importMode === 'overwrite') {
        const ok = window.confirm(
          '覆盖导入会替换本机全部记录（先自动导出当前数据作为备份），确定继续？',
        );
        if (!ok) return;
        const backup = exportSnapshot(snapshot);
        downloadJson(backup.fileName, backup.content);
      }
      const result = applyImport(snapshot, incoming, importMode);
      replaceSnapshot(result.snapshot);
      setGistId(result.snapshot.sync?.gistId ?? '');
      link(!!result.snapshot.sync?.gistId);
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
  const largeVault = snapshot && new Blob([JSON.stringify(snapshot)]).size >= 512 * 1024;

  const existing = !!snapshot?.sync?.gistId;
  const configured = existing && hasPassphrase && hasToken;
  return (
    <div className="side-panel__body settings" data-testid="settings-panel">
      <div className="panel-head">
        <span className="panel-head__title">同步与备份</span>
        <a
          href="https://duanxiao.me/"
          target="_blank"
          rel="noopener noreferrer"
          style={{ color: 'var(--text-2)', fontSize: 14, lineHeight: '44px', whiteSpace: 'nowrap' }}
        >
          作者主页 ↗
        </a>
      </div>
      <ContextExport nodes={nodes} visible={visible} />
      <p className="intro">
        {configured
          ? '这台设备已保存配置。可以先检查连接，确认两端用的是同一份记录。'
          : '记录默认保存在本机。想在其他设备继续写，先连接同一个 GitHub 隐藏 Gist。'}
      </p>
      <p className="sync-advice">
        升级前请在各设备导出备份。关掉旧页面，联网重开，确认手机和电脑都有「导出给
        AI」再同步。旧版即使只点同步也可能丢失备注和历次经历。
      </p>
      {largeVault && (
        <p className="sync-advice" role="status">
          本机记录已达到 512 KB，建议先导出备份，再同步。
        </p>
      )}
      {!existing && (
        <div className="way">
          <button
            aria-pressed={!linkExisting}
            onClick={() => {
              link(false);
              setGistId('');
            }}
          >
            第一台设备
          </button>
          <button aria-pressed={linkExisting} onClick={() => link(true)}>
            连接已有星图
          </button>
        </div>
      )}
      <fieldset disabled={working || !loaded}>
        <details open={!configured} className="subfold">
          <summary>
            {configured
              ? '查看配置与凭据指纹'
              : '01 ' + (linkExisting ? '使用第一台设备的凭据' : '设置同步凭据')}
          </summary>
          <p className="intro">
            {linkExisting ? (
              '使用同一个令牌和同步密码，不需要重新生成。'
            ) : (
              <>
                在 GitHub 的开发者设置中生成经典令牌，只勾选 <code>gist</code>。
                <a href="https://github.com/settings/tokens/new" target="_blank" rel="noreferrer">
                  前往 GitHub ↗
                </a>
              </>
            )}
          </p>
          <div className="field">
            <label htmlFor="sync-token">
              同步令牌{' '}
              {hasToken && (
                <span>
                  已保存 <code className="fp">{tokenFp}</code>
                </span>
              )}
            </label>
            <input
              id="sync-token"
              type="password"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              autoComplete="off"
              placeholder={hasToken ? '留空沿用已保存的令牌' : '粘贴 GitHub 令牌'}
            />
          </div>
          <div className="field">
            <label htmlFor="sync-pass">
              同步密码{' '}
              {hasPassphrase && (
                <span>
                  已保存 <code className="fp">{passFp}</code>
                </span>
              )}
            </label>
            <input
              id="sync-pass"
              type="password"
              value={passphrase}
              onChange={(e) => setPassphrase(e.target.value)}
              autoComplete="off"
              placeholder={hasPassphrase ? '留空沿用已保存的密码' : '至少 8 位，请妥善保管'}
            />
          </div>
          <p className="intro">
            记录在本机加密后上传。忘记密码将无法解密远端备份。两台设备可以对照上面的短指纹。
          </p>
          <div className="row">
            <button className="btn" onClick={() => void act(saveSecrets)}>
              保存本机凭据
            </button>
            {(hasToken || hasPassphrase) && (
              <button className="btn btn--ghost" onClick={() => askClear(!clearAsked)}>
                {clearAsked ? '取消' : '清除本机凭据'}
              </button>
            )}
          </div>
          {clearAsked && (
            <button className="btn btn--danger" onClick={() => void act(clearSecrets)}>
              确认清除本机的令牌与密码
            </button>
          )}
        </details>
        <div className="sync-id">
          <h3>
            {!configured && '02 '}
            {existing || linkExisting ? '同步编号' : '创建同步编号'}
          </h3>
          {existing || linkExisting ? (
            <>
              <div className="field">
                <label htmlFor="sync-gist">填入第一台设备上的编号</label>
                <input
                  id="sync-gist"
                  value={gistId}
                  onChange={(e) => setGistId(e.target.value)}
                  placeholder="粘贴同步编号"
                />
              </div>
              <div className="row">
                <button className="btn" onClick={saveGistId}>
                  保存同步编号
                </button>
                <button className="btn" onClick={() => void copyGistId()}>
                  复制同步编号
                </button>
                {existing && (
                  <button className="btn btn--ghost" onClick={() => askDetach(!detachAsked)}>
                    {detachAsked ? '取消' : '断开连接'}
                  </button>
                )}
              </div>
              {detachAsked && existing && (
                <div className="restore">
                  <p>
                    仅移除本机同步编号并关闭自动拉取。本机记录、远端内容与凭据均保留。请先保存好原编号。
                  </p>
                  <button
                    className="btn btn--danger"
                    onClick={() => {
                      updateSync({
                        gistId: undefined,
                        autoPull: false,
                        lastSyncAt: undefined,
                        lastSyncStatus: undefined,
                      });
                      setGistId('');
                      link(false);
                      askDetach(false);
                      useSyncStore.setState({
                        message: null,
                        verify: { phase: 'idle', message: null },
                        conflicts: [],
                      });
                    }}
                  >
                    确认断开此设备
                  </button>
                </div>
              )}
            </>
          ) : (
            <p className="intro">
              点「立即同步」生成编号。然后在另一台设备选择「连接已有星图」，填入相同的令牌、密码和编号。
            </p>
          )}
        </div>
        <h3>
          {!configured && '03 '}
          {existing || linkExisting ? '检查并同步' : '第一次同步'}
        </h3>
        <div className="row">
          <button className="btn btn--primary" onClick={() => void act(handleSyncNow)}>
            {busy ? '同步中…' : '立即同步'}
          </button>
          <button className="btn" data-testid="verify-sync" onClick={() => void act(handleVerify)}>
            {verify.phase === 'checking' ? '检查中…' : '检查连接'}
          </button>
        </div>
        <p className="intro">
          两项操作都会保存本机输入。「检查连接」只读取远端。修改记录后，请点「立即同步」上传。
        </p>
        <label className="row">
          <input
            type="checkbox"
            checked={!!snapshot?.sync?.autoPull}
            onChange={(e) => updateSync({ autoPull: e.target.checked })}
          />
          打开时自动拉取，不自动上传
        </label>
      </fieldset>
      {verify.message &&
        !token &&
        !passphrase &&
        gistId.trim() === (snapshot?.sync?.gistId ?? '') && (
          <p
            data-testid="verify-result"
            className={`verify-line ${verify.phase === 'error' ? 'verify-line--error' : verify.phase === 'ok' ? 'verify-line--ok' : ''}`}
            role="status"
          >
            {verify.message}
          </p>
        )}
      {message && (
        <p
          style={{ fontSize: 14, color: phase === 'error' ? 'var(--danger)' : 'var(--text-2)' }}
          role="status"
        >
          {message}
        </p>
      )}
      <p style={{ fontSize: 14, color: 'var(--text-3)' }}>
        上次同步：{lastSync ? new Date(lastSync).toLocaleString() : '从未'} · 状态：
        {syncStatusLabel(snapshot?.sync?.lastSyncStatus)}
      </p>

      {conflicts.length > 0 && (
        <div className="section">
          <h3 className="section__title">冲突日志（最近 {conflicts.length} 条，保留本地）</h3>
          <ul style={{ margin: 0, paddingLeft: 16, fontSize: 14, color: 'var(--text-2)' }}>
            {conflicts.slice(-5).map((c, i) => (
              <li key={`${c.nodeId}-${i}`}>
                {c.nodeId}：{c.winner === 'local' ? '本地' : '远端'}胜出（
                {new Date(c.at).toLocaleString()}）
              </li>
            ))}
          </ul>
        </div>
      )}

      <h3 className="section__title" style={{ marginTop: 18 }}>
        备份与迁移
      </h3>
      <div className="row">
        <button className="btn" disabled={working} onClick={handleExport}>
          导出备份
        </button>
        <select
          aria-label="导入模式"
          value={importMode}
          onChange={(e) => setImportMode(e.target.value as ImportMode)}
          style={{
            background: 'var(--bg-2)',
            border: '1px solid var(--rule-soft)',
            borderRadius: 2,
            padding: '4px 6px',
          }}
        >
          <option value="merge">导入：合并（推荐）</option>
          <option value="overwrite">导入：覆盖</option>
        </select>
        <button className="btn" disabled={working} onClick={() => fileRef.current?.click()}>
          选择备份文件导入
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          style={{ display: 'none' }}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void act(() => handleImportFile(f));
          }}
        />
      </div>
      <p style={{ fontSize: 14, color: 'var(--text-3)' }}>
        上次导出：
        {snapshot?.settings.lastExportAt
          ? new Date(snapshot.settings.lastExportAt).toLocaleString()
          : '从未'}
        （含个人记录和同步编号，请勿公开。手动布局和个人星座只留在此浏览器，不随备份或同步迁移。）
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
