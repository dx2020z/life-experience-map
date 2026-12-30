import { useMemo, useState } from 'react';
import { Visits } from './Visits';
import { day } from './memories';
import { Preferences } from './Preferences';
import { ContextExport } from './ContextExport';
import { useVaultStore } from '../state/vaultStore';
import { useUiStore, STATUS_META } from '../state/uiStore';
import type { CustomNode, ExperienceNode, NodeStatus } from '../core/types';
import { AGE_RANGE_LABELS, SETTING_LABELS } from '../config/constants';
import { StatusStar } from './StatusStar';
import { detailKind } from './MapView/arrange';
import { Celestial } from './MapView/Celestial';
import { Icon } from './Icons';

interface DetailDrawerProps {
  node: ExperienceNode;
  onClose: () => void;
  onEdit: (node: CustomNode) => void;
  onRemoved: () => void;
  /** 所有节点（用于展示关系名称） */
  allNodes: Map<string, ExperienceNode>;
}

const STATUS_OPTIONS: NodeStatus[] = ['wish', 'lit', 'mastered', 'avoid', 'paused', 'hidden'];

const FEELINGS: Array<{ value: 'like' | 'neutral' | 'dislike' | 'complex'; label: string }> = [
  { value: 'like', label: '喜欢' },
  { value: 'neutral', label: '一般' },
  { value: 'dislike', label: '不喜欢' },
  { value: 'complex', label: '复杂' },
];

export function DetailDrawer({ node, onClose, allNodes, onEdit, onRemoved }: DetailDrawerProps) {
  const snapshot = useVaultStore((s) => s.snapshot);
  const setStatus = useVaultStore((s) => s.setStatus);
  const patchRecord = useVaultStore((s) => s.patchRecord);
  const deleteRecord = useVaultStore((s) => s.deleteRecord);
  const pushToast = useUiStore((s) => s.pushToast);
  const selectNode = useUiStore((s) => s.selectNode);
  const triggerBloom = useUiStore((s) => s.triggerBloom);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const [removing, setRemoving] = useState(false);
  const custom = snapshot?.customNodes[node.id];
  const record = snapshot?.records[node.id];
  const active = record && !record.deletedAt ? record : undefined;

  const story = active?.story ?? '';
  const dates = active?.dates ?? [];
  const evidence = active?.evidence ?? [];

  const relationGroups = useMemo(() => {
    const groups: Record<string, Array<{ id: string; name: string; direction: string }>> = {};
    for (const rel of node.relations) {
      const target = allNodes.get(rel.target);
      if (!target) continue;
      const arr = groups[rel.type] ?? [];
      arr.push({ id: target.id, name: target.name, direction: '出' });
      groups[rel.type] = arr;
    }
    for (const other of allNodes.values()) {
      if (other.id === node.id) continue;
      for (const rel of other.relations) {
        if (rel.target !== node.id) continue;
        const arr = groups[rel.type] ?? [];
        arr.push({ id: other.id, name: other.name, direction: '入' });
        groups[rel.type] = arr;
      }
    }
    return groups;
  }, [node, allNodes]);

  const relationLabels: Record<string, string> = {
    similar: '相似',
    complement: '互补',
    prerequisite: '前置关系',
    conflict: '冲突/互斥',
  };

  function handleStatus(status: NodeStatus) {
    setStatus(node.id, status);
    // 任何状态变化都给星一次外扩反馈（不只点亮）：点完是「这颗星变了」
    triggerBloom(node.id);
    if (status === 'hidden' && !useUiStore.getState().showHidden) onClose();
    pushToast('success', `已标记为「${STATUS_META[status].label}」`);
  }

  function confirmDelete() {
    deleteRecord(node.id);
    setShowDeleteConfirm(false);
    pushToast('info', '已删除记录，下次同步时会更新其他设备');
    onClose();
  }

  // Keep the editor mounted at the same position for the lifetime of this selection.
  const [hasStory] = useState(Boolean(story));
  const storyField = (
    <div className="section">
      <div className="field">
        <label htmlFor="story">我的故事{dates[0] && <time>{dates[0]}</time>}</label>
        <textarea
          id="story"
          value={story}
          maxLength={5000}
          placeholder="那一天，你还记得什么？"
          onChange={(e) => patchRecord(node.id, { story: e.target.value || undefined })}
        />
        <span className="field__hint">{story.length} / 5000 自动保存在本机</span>
      </div>
    </div>
  );
  const bloom = useUiStore((s) => s.bloomId === node.id);
  const state = active?.status ?? 'unlit';
  if (
    record &&
    (record.nodeId !== node.id ||
      new Set(record.visits?.map((v) => v.id)).size !== (record.visits?.length ?? 0))
  )
    return (
      <div className="side-panel__body entry" role="alert">
        记录编号有冲突，已暂停此条编辑。请先导出备份检查编号。
      </div>
    );
  return (
    <div className="side-panel__body entry" data-testid="detail-drawer">
      <div className="entry-head">
        <svg aria-hidden="true" viewBox="-62 -62 124 124" className={bloom ? 'sparked' : ''}>
          <Celestial state={state} size={40} kind={detailKind(node)} />
        </svg>
        <div>
          <div className="overline">{node.categoryPath.join(' / ')}</div>
          <h2>{node.name}</h2>
        </div>
      </div>
      {custom && !custom.deletedAt && (
        <div className="custom-actions">
          {removing ? (
            <div role="alert">
              <p>
                移除「{custom.name}
                」和它的全部个人记录？下次同步后，其他设备也会移除。只想收起它可以选择「隐藏」。
              </p>
              <div className="row">
                <button className="btn btn--sm" onClick={() => setRemoving(false)}>
                  取消移除
                </button>
                <button
                  className="btn btn--sm remove-star"
                  onClick={() => {
                    useVaultStore.getState().deleteCustomNode(custom.id);
                    onRemoved();
                    pushToast('info', '已移除自建体验和关联记录');
                  }}
                >
                  确认移除自建体验
                </button>
              </div>
            </div>
          ) : (
            <div className="row">
              <button className="btn btn--sm" onClick={() => onEdit(custom)}>
                编辑自建体验
              </button>
              <button className="btn btn--sm btn--ghost" onClick={() => setRemoving(true)}>
                移除自建体验
              </button>
            </div>
          )}
        </div>
      )}
      <p className="entry-summary">{node.summary}</p>
      <p className="entry-meta">
        {SETTING_LABELS[node.dimensions.setting] ?? node.dimensions.setting} ·{' '}
        {AGE_RANGE_LABELS[node.dimensions.ageRange] ?? node.dimensions.ageRange}
      </p>
      {record?.deletedAt ? (
        <div className="restore">
          <p>这条记录已删除。恢复后可以继续编辑原来的故事。</p>
          <button className="btn" onClick={() => handleStatus(record.status)}>
            恢复这条记录
          </button>
        </div>
      ) : (
        <>
          {hasStory && storyField}
          <div className="entry-status">
            <div className="status-group">
              {STATUS_OPTIONS.map((s) => (
                <button
                  key={s}
                  aria-pressed={active?.status === s}
                  className={`status-chip ${active?.status === s ? 'status-chip--active' : ''}`}
                  style={{ '--state': STATUS_META[s].color } as React.CSSProperties}
                  onClick={() => handleStatus(s)}
                >
                  <StatusStar status={s} size={20} />
                  {STATUS_META[s].label}
                </button>
              ))}
            </div>
          </div>
          {!active ? (
            <p className="sync-advice">先选择一个状态，就能记下故事、偏好和私人备注。</p>
          ) : (
            <>
              {!['lit', 'mastered'].includes(state) && <Preferences record={active} />}
              {!hasStory && storyField}
              {(state === 'lit' || state === 'mastered' || active.visits?.length) && (
                <Visits record={active} />
              )}
              <div className="section">
                <h3 className="section__title">那时的感受</h3>
                <div className="status-group">
                  {FEELINGS.map((f) => (
                    <button
                      key={f.value}
                      className={`status-chip ${active?.feeling === f.value ? 'status-chip--active' : ''}`}
                      style={
                        active?.feeling === f.value
                          ? {
                              background: 'var(--star-gold)',
                              color: '#070a14',
                              borderColor: 'transparent',
                            }
                          : undefined
                      }
                      onClick={() =>
                        patchRecord(node.id, {
                          feeling: active?.feeling === f.value ? undefined : f.value,
                        })
                      }
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {['lit', 'mastered'].includes(state) && <Preferences record={active} />}
              <Preferences record={active} extra />
              <details
                className="subfold"
                open={!!dates.length || !!evidence.length || active?.wantAgain !== undefined}
              >
                <summary>
                  <Icon name="plus" size={17} />
                  日期、证据和再体验意愿
                </summary>
                <div className="section">
                  <h3 className="section__title">日期</h3>
                  <div className="chips">
                    {dates.map((d) => (
                      <span className="chip" key={d}>
                        {d}
                        <button
                          className="chip--remove"
                          aria-label={`删除日期 ${d}`}
                          onClick={() =>
                            patchRecord(node.id, { dates: dates.filter((x) => x !== d) })
                          }
                        >
                          ×
                        </button>
                      </span>
                    ))}
                    <input
                      type="date"
                      max={day()}
                      aria-label="添加日期"
                      style={{
                        background: 'var(--bg-3)',
                        border: '1px solid var(--rule-soft)',
                        borderRadius: 2,
                        padding: '2px 6px',
                      }}
                      onChange={(e) => {
                        const v = e.target.value;
                        if (!v || v > day()) return;
                        const next = Array.from(new Set([...dates, v])).sort();
                        patchRecord(node.id, { dates: next });
                        e.target.value = '';
                      }}
                    />
                  </div>
                </div>

                <div className="section">
                  <h3 className="section__title">证据（文字或链接）</h3>
                  {evidence.map((ev, i) => (
                    <div key={`${ev.value}-${i}`} className="row" style={{ marginBottom: 4 }}>
                      <span
                        className="chip"
                        style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis' }}
                      >
                        {ev.type === 'url' && /^https?:\/\//i.test(ev.value) ? (
                          <a href={ev.value} target="_blank" rel="noopener noreferrer">
                            {ev.value}
                          </a>
                        ) : (
                          ev.value
                        )}
                      </span>
                      <button
                        className="btn btn--sm btn--ghost"
                        aria-label="删除证据"
                        onClick={() =>
                          patchRecord(node.id, { evidence: evidence.filter((_, j) => j !== i) })
                        }
                      >
                        ×
                      </button>
                    </div>
                  ))}
                  <EvidenceAdder
                    onAdd={(ev) => patchRecord(node.id, { evidence: [...evidence, ev] })}
                  />
                </div>

                <div className="section">
                  <h3 className="section__title">还想再体验一次吗？</h3>
                  <div className="status-group">
                    {[
                      { v: true, l: '想' },
                      { v: false, l: '不想' },
                    ].map((o) => (
                      <button
                        key={String(o.v)}
                        className={`status-chip ${active?.wantAgain === o.v ? 'status-chip--active' : ''}`}
                        style={
                          active?.wantAgain === o.v
                            ? {
                                background: 'var(--star-gold)',
                                color: '#070a14',
                                borderColor: 'transparent',
                              }
                            : undefined
                        }
                        onClick={() =>
                          patchRecord(node.id, {
                            wantAgain: active?.wantAgain === o.v ? undefined : o.v,
                            unsureAgain: undefined,
                          })
                        }
                      >
                        {o.l}
                      </button>
                    ))}
                    <button
                      className="status-chip"
                      aria-pressed={!!active.unsureAgain}
                      onClick={() =>
                        patchRecord(node.id, {
                          wantAgain: undefined,
                          unsureAgain: !active.unsureAgain || undefined,
                        })
                      }
                    >
                      视情况而定
                    </button>
                  </div>
                </div>
              </details>
              {active.status !== 'hidden' && <ContextExport nodes={[node]} />}
            </>
          )}
          {active && (
            <div className="remove-entry">
              <div style={{ marginTop: 8 }}>
                {!showDeleteConfirm ? (
                  <button
                    className="btn btn--sm btn--ghost"
                    onClick={() => setShowDeleteConfirm(true)}
                  >
                    删除这条记录
                  </button>
                ) : (
                  <div className="row">
                    <span style={{ fontSize: 12, color: 'var(--text-2)' }}>
                      确定删除这颗星的故事、感受和日期等记录？下次同步时其他设备也会删除。
                    </span>
                    <button className="btn btn--sm btn--danger" onClick={() => confirmDelete()}>
                      确认删除
                    </button>
                    <button className="btn btn--sm" onClick={() => setShowDeleteConfirm(false)}>
                      取消
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}
      {Object.keys(relationGroups).length > 0 && (
        <div className="section">
          <h3 className="section__title">相连的体验</h3>
          {Object.entries(relationGroups).map(([type, list]) => (
            <div key={type} style={{ marginBottom: 6 }}>
              <div style={{ fontSize: 11, color: 'var(--text-3)' }}>
                {relationLabels[type] ?? type}
              </div>
              <div className="chips">
                {list
                  .filter(
                    (r, i) => type === 'prerequisite' || list.findIndex((v) => v.id === r.id) === i,
                  )
                  .map((r) => (
                    <button
                      key={`${type}-${r.id}-${r.direction}`}
                      className="chip"
                      onClick={() => selectNode(r.id)}
                    >
                      {type === 'prerequisite' && r.direction === '入' ? '先试 ' : ''}
                      {r.name}
                      {type === 'prerequisite' && r.direction === '出' ? ' · 下一步' : ''}
                    </button>
                  ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function EvidenceAdder({
  onAdd,
}: {
  onAdd: (ev: { type: 'text' | 'url'; value: string }) => void;
}) {
  const [error, warn] = useState(false);
  return (
    <form
      className="row"
      onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const data = new FormData(form);
        const value = String(data.get('value') ?? '').trim();
        const type = String(data.get('type') ?? 'text') as 'text' | 'url';
        if (!value) return;
        if (type === 'url' && (!/^https?:\/\//i.test(value) || !URL.canParse(value))) {
          warn(true);
          return;
        }
        warn(false);
        onAdd({ type, value });
        form.reset();
      }}
    >
      <select
        name="type"
        aria-label="证据类型"
        style={{
          background: 'var(--bg-3)',
          border: '1px solid var(--rule-soft)',
          borderRadius: 2,
          padding: '4px 6px',
        }}
      >
        <option value="text">文字</option>
        <option value="url">链接</option>
      </select>
      <input
        name="value"
        aria-label="证据内容"
        placeholder="写一句话或粘贴链接"
        style={{
          flex: 1,
          minWidth: 0,
          background: 'var(--bg-3)',
          border: '1px solid var(--rule-soft)',
          borderRadius: 2,
          padding: '4px 6px',
        }}
      />
      <button className="btn btn--sm" type="submit">
        添加
      </button>
      {error && (
        <span className="field__hint" role="alert">
          请填写以 https:// 或 http:// 开头的完整链接。
        </span>
      )}
    </form>
  );
}
