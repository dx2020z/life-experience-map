import { useState, useRef, useEffect } from 'react';
import type { CustomNode, Dimensions, ExperienceNode, RelationType } from '../core/types';
import { makeCustomId } from '../core/ids';
import { useVaultStore } from '../state/vaultStore';
import { useUiStore } from '../state/uiStore';

interface CustomNodeDialogProps {
  onClose: () => void;
  onCreated: (created: CustomNode) => void;
  existingCategories: string[];
  targets: ExperienceNode[];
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

export function CustomNodeDialog({
  onClose,
  onCreated,
  existingCategories,
  targets,
  editing,
}: CustomNodeDialogProps) {
  const upsertCustomNode = useVaultStore((s) => s.upsertCustomNode);
  const pushToast = useUiStore((s) => s.pushToast);

  const [name, setName] = useState(editing?.name ?? '');
  const [summary, setSummary] = useState(editing?.summary ?? '');
  const [category, setCategory] = useState(editing?.categoryPath[0] ?? '我的体验');
  const [subCategory, setSubCategory] = useState(editing?.categoryPath[1] ?? '自定义');
  const [levels, setLevels] = useState(editing?.categoryPath.slice(2) ?? []);
  const [tags, setTags] = useState((editing?.tags ?? []).join(', '));
  const [dims, setDims] = useState<Dimensions>(editing?.dimensions ?? DEFAULT_DIMS);

  const [relations, setRelations] = useState(editing?.relations ?? []);
  const [query, search] = useState('');
  const [relationType, choose] = useState<RelationType>('similar');
  const [stale, markStale] = useState(false);
  const labels: Record<RelationType, string> = {
    similar: '相似',
    complement: '互补',
    prerequisite: '下一步',
    conflict: '互斥',
  };
  const linked = new Set(relations.map((r) => r.target));
  const choices = targets.filter(
    (n) =>
      n.id !== editing?.id &&
      !linked.has(n.id) &&
      (n.name.includes(query.trim()) || n.categoryPath.some((part) => part.includes(query.trim()))),
  );
  const byId = new Map(targets.map((n) => [n.id, n]));
  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (
      editing &&
      useVaultStore.getState().snapshot?.customNodes[editing.id]?.updatedAt !== editing.updatedAt
    ) {
      markStale(true);
      return;
    }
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
      categoryPath: [
        category.trim() || '我的体验',
        subCategory.trim() || '自定义',
        ...levels.map((l) => l.trim()).filter(Boolean),
      ],
      tags: tags
        .split(/[,，]/)
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 8),
      dimensions: dims,
      relations,
      createdAt: editing?.createdAt ?? now,
      updatedAt: now,
      schemaVersion: 1,
    };
    upsertCustomNode(node);
    onCreated(node);
    pushToast('success', editing ? '自定义体验已更新' : '自定义体验已创建');
    onClose();
  }

  function setDim(key: keyof Dimensions, value: number | string) {
    setDims((d) => ({ ...d, [key]: value }));
  }

  const modal = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = modal.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={modal}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={editing ? '编辑自定义体验' : '新建自定义体验'}
      className="custom-dialog"
    >
      <form className="custom-dialog__form" onSubmit={submit}>
        <div className="drawer-head">
          <div className="drawer-head__title">
            <h2>{editing ? '编辑自定义体验' : '新建自定义体验'}</h2>
            <p>
              {editing ? '修改名称或分类会保留这颗星上的记录。' : '先起个名字，其他信息可以留空。'}
            </p>
          </div>
          <button
            type="button"
            className="btn btn--sm btn--ghost"
            onClick={onClose}
            aria-label="关闭"
          >
            ×
          </button>
        </div>
        <div className="custom-dialog__body">
          <div className="field">
            <label htmlFor="cn-name">体验名称 *</label>
            <input
              id="cn-name"
              autoFocus
              required
              value={name}
              maxLength={40}
              onChange={(e) => setName(e.target.value)}
              placeholder="半夜去天台看流星"
            />
          </div>
          <div className="field">
            <label htmlFor="cn-summary">一句话说明</label>
            <input
              id="cn-summary"
              value={summary}
              maxLength={120}
              onChange={(e) => setSummary(e.target.value)}
            />
          </div>
          <div className="row">
            <div className="field" style={{ flex: 1 }}>
              <label htmlFor="cn-cat">一级分类</label>
              <input
                id="cn-cat"
                value={category}
                list="cat-list"
                onChange={(e) => setCategory(e.target.value)}
              />
              <datalist id="cat-list">
                {existingCategories.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>
            <div className="field" style={{ flex: 1 }}>
              <label htmlFor="cn-sub">二级分类</label>
              <input
                id="cn-sub"
                value={subCategory}
                onChange={(e) => setSubCategory(e.target.value)}
              />
            </div>
          </div>
          {levels.map((l, i) => (
            <div className="field" key={i}>
              <label htmlFor={'level' + i}>第 {i + 3} 级分类</label>
              <input
                value={l}
                id={'level' + i}
                maxLength={45}
                onChange={(e) =>
                  setLevels(levels.map((other, k) => (k === i ? e.target.value : other)))
                }
              />
            </div>
          ))}
          <button type="button" className="more-level" onClick={() => setLevels([...levels, ''])}>
            ＋ 增加一层分类
          </button>
          <div className="field">
            <label htmlFor="cn-tags">标签（逗号分隔）</label>
            <input
              id="cn-tags"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              placeholder="独处, 夜晚, 户外"
            />
          </div>
          <details className="subfold star-links">
            <summary>关联其他体验</summary>
            {relations.map((r, i) => {
              const other = byId.get(r.target);
              return (
                other && (
                  <div className="linked-star" key={r.target + i}>
                    <span>
                      {labels[r.type]} · {other.name}
                    </span>
                    <button
                      type="button"
                      className="btn btn--sm btn--ghost"
                      aria-label={'取消关联' + other.name}
                      onClick={() => setRelations(relations.filter((_, j) => j !== i))}
                    >
                      取消关联
                    </button>
                  </div>
                )
              );
            })}
            <div className="field">
              <label htmlFor="cn-type">与这颗星的关系</label>
              <select
                id="cn-type"
                value={relationType}
                onChange={(e) => choose(e.target.value as RelationType)}
              >
                {Object.entries(labels).map(([key, label]) => (
                  <option value={key} key={key}>
                    {label}
                  </option>
                ))}
              </select>
              {relationType === 'prerequisite' && <p>先完成这颗星，再尝试下方选中的体验。</p>}
              <label htmlFor="cn-search">查找体验</label>
              <input
                id="cn-search"
                value={query}
                placeholder="输入体验名称或分类"
                onChange={(e) => search(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') e.preventDefault();
                }}
              />
            </div>
            {query.trim() && (
              <div className="link-results">
                {choices.length === 0 && <p>没有可添加的体验。</p>}
                {choices.map((n) => (
                  <button
                    type="button"
                    key={n.id}
                    aria-label={'关联' + n.name}
                    onClick={() => {
                      setRelations([...relations, { target: n.id, type: relationType }]);
                      search('');
                    }}
                  >
                    <span>＋ {n.name}</span>
                    <small>{n.categoryPath.join(' › ')}</small>
                  </button>
                ))}
              </div>
            )}
          </details>
          <details className="subfold">
            <summary>投入、场景与年龄</summary>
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
                <label htmlFor={'cn-' + key}>
                  {label}：{String(dims[key])}
                </label>
                <input
                  id={'cn-' + key}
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
                <select
                  id="cn-setting"
                  value={dims.setting}
                  onChange={(e) => setDim('setting', e.target.value)}
                >
                  <option value="indoor">室内</option>
                  <option value="outdoor">户外</option>
                  <option value="both">室内外均可</option>
                  <option value="virtual">线上/虚拟</option>
                </select>
              </div>
              <div className="field" style={{ flex: 1 }}>
                <label htmlFor="cn-age">年龄</label>
                <select
                  id="cn-age"
                  value={dims.ageRange}
                  onChange={(e) => setDim('ageRange', e.target.value)}
                >
                  <option value="all">不限</option>
                  <option value="teen">青少年</option>
                  <option value="adult">成年</option>
                  <option value="senior">中老年</option>
                  <option value="mixed">全龄皆宜</option>
                </select>
              </div>
            </div>
          </details>
          {stale && (
            <p role="alert">这颗星已更新或被移除。请先复制需要的文字，再关闭并重新打开。</p>
          )}
          <div className="custom-dialog__foot">
            <button type="button" className="btn" onClick={onClose}>
              取消
            </button>
            <button type="submit" className="btn btn--primary">
              {editing ? '保存修改' : '创建'}
            </button>
          </div>
        </div>
      </form>
    </dialog>
  );
}
