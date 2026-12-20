import { useState } from 'react';
import type { CustomNode, Dimensions } from '../core/types';
import { makeCustomId } from '../core/ids';
import { useVaultStore } from '../state/vaultStore';
import { useUiStore } from '../state/uiStore';

interface CustomNodeDialogProps {
  onClose: () => void;
  existingCategories: string[];
  /** 已有自定义节点（编辑时传入） */
  editing?: CustomNode;
}

const DEFAULT_DIMS: Dimensions = {
  cost: 2,
  time: 2,
  energy: 2,
  social: 2,
  risk: 1,
  setting: 'both',
  ageRange: 'adult',
};

export function CustomNodeDialog({ onClose, existingCategories, editing }: CustomNodeDialogProps) {
  const upsertCustomNode = useVaultStore((s) => s.upsertCustomNode);
  const pushToast = useUiStore((s) => s.pushToast);

  const [name, setName] = useState(editing?.name ?? '');
  const [summary, setSummary] = useState(editing?.summary ?? '');
  const [category, setCategory] = useState(editing?.categoryPath[0] ?? existingCategories[0] ?? '我的体验');
  const [subCategory, setSubCategory] = useState(editing?.categoryPath[1] ?? '自定义');
  const [tags, setTags] = useState((editing?.tags ?? []).join(', '));
  const [dims, setDims] = useState<Dimensions>(editing?.dimensions ?? DEFAULT_DIMS);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      pushToast('error', '请填写体验名称');
      return;
    }
    const now = new Date().toISOString();
    const node: CustomNode = {
      id: editing?.id ?? makeCustomId(),
      custom: true,
      name: trimmed.slice(0, 40),
      summary: summary.trim().slice(0, 120),
      categoryPath: [category.trim() || '我的体验', subCategory.trim() || '自定义'],
      tags: tags
        .split(/[,，]/)
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 8),
      dimensions: dims,
      relations: editing?.relations ?? [],
      createdAt: editing?.createdAt ?? now,
      updatedAt: now,
      schemaVersion: 1,
    };
    upsertCustomNode(node);
    pushToast('success', editing ? '自定义体验已更新' : '自定义体验已创建');
    onClose();
  }

  function setDim(key: keyof Dimensions, value: number | string) {
    setDims((d) => ({ ...d, [key]: value }));
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="新建自定义体验"
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,.55)',
        zIndex: 60,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        className="side-panel"
        style={{ width: 'min(440px, 100%)', maxHeight: '90vh', borderRadius: 6, position: 'relative', border: '1px solid var(--rule)' }}
        onSubmit={submit}
      >
        <div className="drawer-head">
          <div className="drawer-head__title">
            <h2>{editing ? '编辑自定义体验' : '新建自定义体验'}</h2>
            <p>默认私有，只保存在本机/你的同步里</p>
          </div>
          <button type="button" className="btn btn--sm btn--ghost" onClick={onClose} aria-label="关闭">
            ×
          </button>
        </div>
        <div className="side-panel__body">
          <div className="field">
            <label htmlFor="cn-name">名称 *</label>
            <input id="cn-name" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} placeholder="例如：半夜去天台看流星" />
          </div>
          <div className="field">
            <label htmlFor="cn-summary">一句话说明</label>
            <input id="cn-summary" value={summary} maxLength={120} onChange={(e) => setSummary(e.target.value)} />
          </div>
          <div className="row">
            <div className="field" style={{ flex: 1 }}>
              <label htmlFor="cn-cat">一级分类</label>
              <input id="cn-cat" value={category} list="cat-list" onChange={(e) => setCategory(e.target.value)} />
              <datalist id="cat-list">
                {existingCategories.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>
            <div className="field" style={{ flex: 1 }}>
              <label htmlFor="cn-sub">二级分类</label>
              <input id="cn-sub" value={subCategory} onChange={(e) => setSubCategory(e.target.value)} />
            </div>
          </div>
          <div className="field">
            <label htmlFor="cn-tags">标签（逗号分隔）</label>
            <input id="cn-tags" value={tags} onChange={(e) => setTags(e.target.value)} placeholder="独处, 夜晚, 户外" />
          </div>
          {(
            [
              ['cost', '成本'],
              ['time', '时间'],
              ['energy', '精力'],
              ['social', '社交'],
              ['risk', '风险'],
            ] as Array<[keyof Dimensions, string]>
          ).map(([key, label]) => (
            <div className="field" key={key}>
              <label>
                {label}：{String(dims[key])}
              </label>
              <input
                type="range"
                min={0}
                max={5}
                step={1}
                value={Number(dims[key])}
                onChange={(e) => setDim(key, Number(e.target.value))}
                className="filter-range"
              />
            </div>
          ))}
          <div className="row">
            <div className="field" style={{ flex: 1 }}>
              <label htmlFor="cn-setting">场景</label>
              <select id="cn-setting" value={dims.setting} onChange={(e) => setDim('setting', e.target.value)}>
                <option value="indoor">室内</option>
                <option value="outdoor">户外</option>
                <option value="both">室内外均可</option>
                <option value="virtual">线上/虚拟</option>
              </select>
            </div>
            <div className="field" style={{ flex: 1 }}>
              <label htmlFor="cn-age">年龄</label>
              <select id="cn-age" value={dims.ageRange} onChange={(e) => setDim('ageRange', e.target.value)}>
                <option value="all">不限</option>
                <option value="teen">青少年</option>
                <option value="adult">成年</option>
                <option value="senior">中老年</option>
                <option value="mixed">全龄皆宜</option>
              </select>
            </div>
          </div>
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <button type="button" className="btn" onClick={onClose}>
              取消
            </button>
            <button type="submit" className="btn btn--primary">
              {editing ? '保存修改' : '创建'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
