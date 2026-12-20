import { useMemo, useState } from 'react';
import { useVaultStore } from '../state/vaultStore';
import { useUiStore, STATUS_META } from '../state/uiStore';
import type { ExperienceNode, NodeStatus } from '../core/types';
import { AGE_RANGE_LABELS, SETTING_LABELS } from '../config/constants';
import { StatusStar } from './StatusStar';

interface DetailDrawerProps {
  node: ExperienceNode;
  onClose: () => void;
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

export function DetailDrawer({ node, onClose, allNodes }: DetailDrawerProps) {
  const snapshot = useVaultStore((s) => s.snapshot);
  const setStatus = useVaultStore((s) => s.setStatus);
  const patchRecord = useVaultStore((s) => s.patchRecord);
  const deleteRecord = useVaultStore((s) => s.deleteRecord);
  const pushToast = useUiStore((s) => s.pushToast);
  const selectNode = useUiStore((s) => s.selectNode);
  const triggerBloom = useUiStore((s) => s.triggerBloom);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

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
    pushToast('success', `已标记为「${STATUS_META[status].label}」`);
  }

  function confirmDelete() {
    deleteRecord(node.id);
    setShowDeleteConfirm(false);
    pushToast('info', '已删除（可通过同步/导入恢复）');
    onClose();
  }

  function handleDelete() {
    setShowDeleteConfirm(true);
  }

  return (
    <div className="side-panel__body" data-testid="detail-drawer">
      <div className="section">
        <p style={{ margin: 0, color: 'var(--text-2)', fontSize: 13 }}>{node.summary}</p>
        <p style={{ margin: '6px 0 0', fontSize: 11, color: 'var(--text-3)' }}>
          {node.categoryPath.join(' / ')} · {SETTING_LABELS[node.dimensions.setting] ?? node.dimensions.setting} ·{' '}
          {AGE_RANGE_LABELS[node.dimensions.ageRange] ?? node.dimensions.ageRange}
        </p>
      </div>

      <div className="section">
        <h3 className="section__title">我的状态</h3>
        <div className="status-group">
          {STATUS_OPTIONS.map((s) => (
            <button
              key={s}
              className={`status-chip ${active?.status === s ? 'status-chip--active' : ''}`}
              style={
                active?.status === s
                  ? { background: STATUS_META[s].color, color: '#070a14', borderColor: 'transparent' }
                  : undefined
              }
              onClick={() => handleStatus(s)}
            >
              <StatusStar status={s} size={16} />
              {STATUS_META[s].label}
            </button>
          ))}
        </div>
        <div style={{ marginTop: 8 }}>
          {!showDeleteConfirm ? (
            <button className="btn btn--sm btn--ghost" onClick={() => handleDelete()}>
              删除这条记录
            </button>
          ) : (
            <div className="row">
              <span style={{ fontSize: 12, color: 'var(--text-2)' }}>确定删除这条记录？（会保留删除标记以便同步）</span>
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

      <div className="section">
        <h3 className="section__title">感受</h3>
        <div className="status-group">
          {FEELINGS.map((f) => (
            <button
              key={f.value}
              className={`status-chip ${active?.feeling === f.value ? 'status-chip--active' : ''}`}
              style={active?.feeling === f.value ? { background: 'var(--star-gold)', color: '#070a14', borderColor: 'transparent' } : undefined}
              onClick={() =>
                patchRecord(node.id, { feeling: active?.feeling === f.value ? undefined : f.value })
              }
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div className="section">
        <div className="field">
          <label htmlFor="story">故事</label>
          <textarea
            id="story"
            value={story}
            maxLength={5000}
            placeholder="记录这段体验发生了什么、你当时在想什么…"
            onChange={(e) => patchRecord(node.id, { story: e.target.value || undefined })}
          />
          <span className="field__hint">{story.length} / 5000</span>
        </div>
      </div>

      <div className="section">
        <h3 className="section__title">日期</h3>
        <div className="chips">
          {dates.map((d) => (
            <span className="chip" key={d}>
              {d}
              <button
                className="chip--remove"
                aria-label={`删除日期 ${d}`}
                onClick={() => patchRecord(node.id, { dates: dates.filter((x) => x !== d) })}
              >
                ×
              </button>
            </span>
          ))}
          <input
            type="date"
            aria-label="添加日期"
            style={{ background: 'var(--bg-3)', border: '1px solid var(--rule-soft)', borderRadius: 2, padding: '2px 6px' }}
            onChange={(e) => {
              const v = e.target.value;
              if (!v) return;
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
            <span className="chip" style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {ev.type === 'url' ? (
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
              onClick={() => patchRecord(node.id, { evidence: evidence.filter((_, j) => j !== i) })}
            >
              ×
            </button>
          </div>
        ))}
        <EvidenceAdder onAdd={(ev) => patchRecord(node.id, { evidence: [...evidence, ev] })} />
      </div>

      <div className="section">
        <h3 className="section__title">是否想再做</h3>
        <div className="status-group">
          {[
            { v: true, l: '想' },
            { v: false, l: '不想' },
          ].map((o) => (
            <button
              key={String(o.v)}
              className={`status-chip ${active?.wantAgain === o.v ? 'status-chip--active' : ''}`}
              style={active?.wantAgain === o.v ? { background: 'var(--star-gold)', color: '#070a14', borderColor: 'transparent' } : undefined}
              onClick={() => patchRecord(node.id, { wantAgain: active?.wantAgain === o.v ? undefined : o.v })}
            >
              {o.l}
            </button>
          ))}
        </div>
      </div>

      {Object.keys(relationGroups).length > 0 && (
        <div className="section">
          <h3 className="section__title">关系</h3>
          {Object.entries(relationGroups).map(([type, list]) => (
            <div key={type} style={{ marginBottom: 6 }}>
              <div style={{ fontSize: 11, color: 'var(--text-3)' }}>{relationLabels[type] ?? type}</div>
              <div className="chips">
                {list.map((r) => (
                  <button key={`${type}-${r.id}-${r.direction}`} className="chip" onClick={() => selectNode(r.id)}>
                    {r.direction === '入' ? '← ' : ''}
                    {r.name}
                    {r.direction === '出' ? ' →' : ''}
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

function EvidenceAdder({ onAdd }: { onAdd: (ev: { type: 'text' | 'url'; value: string }) => void }) {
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
        onAdd({ type, value });
        form.reset();
      }}
    >
      <select name="type" aria-label="证据类型" style={{ background: 'var(--bg-3)', border: '1px solid var(--rule-soft)', borderRadius: 2, padding: '4px 6px' }}>
        <option value="text">文字</option>
        <option value="url">链接</option>
      </select>
      <input
        name="value"
        aria-label="证据内容"
        placeholder="写一句话或粘贴链接"
        style={{ flex: 1, minWidth: 0, background: 'var(--bg-3)', border: '1px solid var(--rule-soft)', borderRadius: 2, padding: '4px 6px' }}
      />
      <button className="btn btn--sm" type="submit">
        添加
      </button>
    </form>
  );
}
