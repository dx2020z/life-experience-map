import { useState, useRef, useEffect } from 'react';
import type { ExperienceNode } from '../core/types';
import { useVaultStore } from '../state/vaultStore';
import { contextFile, choices, defaults, type Format } from './contextFile';
import './journal.css';
type Props = { nodes: ExperienceNode[]; visible?: ExperienceNode[] };
export function ContextExport(props: Props) {
  const [opened, set] = useState(false);
  return (
    <>
      <button className="export-link" onClick={() => set(true)}>
        {props.visible ? '导出给 AI' : '导出这颗星给 AI'}
        <span aria-hidden>↗</span>
      </button>
      {opened && <ExportSheet {...props} close={() => set(false)} />}
    </>
  );
}
function ExportSheet({ nodes, visible, close }: Props & { close: () => void }) {
  const modal = useRef<HTMLDialogElement>(null);
  const snapshot = useVaultStore((s) => s.snapshot)!;
  const [format, setFormat] = useState<Format>('md');
  const [fields, setFields] = useState(defaults);
  const [scope, choose] = useState('all');
  const [message, notify] = useState('');
  const list =
    scope === 'selection'
      ? (visible ?? nodes)
      : scope === 'plans'
        ? nodes.filter((n) =>
            ['wish', 'paused', 'avoid'].includes(snapshot.records[n.id]?.status ?? ''),
          )
        : nodes;
  const file = contextFile(list, snapshot, fields, format);
  useEffect(() => {
    const el = modal.current!;
    el.showModal();
    return () => el.close();
  }, []);
  function save() {
    const url = URL.createObjectURL(new Blob([file.text], { type: 'text/plain;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = '我的人生体验档案.' + format;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <dialog
      className="paper-dialog"
      aria-label="给 AI 的体验档案"
      ref={modal}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onChange={() => notify('')}
    >
      <header>
        <h2>给 AI 的体验档案</h2>
        <button aria-label="关闭导出" onClick={close}>
          ×
        </button>
      </header>
      <section>
        <p>只在本机整理，下载或复制后由你决定分享给谁。隐藏和已删除的记录不会写入。</p>
        {visible && (
          <div className="paper-line">
            <label htmlFor="context-scope">范围</label>
            <select id="context-scope" value={scope} onChange={(e) => choose(e.target.value)}>
              <option value="all">全部可分享记录</option>
              <option value="selection">当前筛选的记录</option>
              <option value="plans">想探索、暂缓与不想探索</option>
            </select>
          </div>
        )}
        <div className="paper-tabs">
          {(['md', 'txt', 'json'] as const).map((k) => (
            <button
              aria-pressed={format === k}
              key={k}
              onClick={() => {
                setFormat(k);
                notify('');
              }}
            >
              {{ md: 'Markdown', txt: '精简文本', json: 'JSON' }[k]}
            </button>
          ))}
        </div>
        <h3>包含哪些信息</h3>
        <p>体验名称与分类始终包含。原文可能含人名、地点或日期，请检查预览。</p>
        <div className="options-grid">
          {(Object.keys(fields) as (keyof typeof fields)[]).map((key) => (
            <label key={key}>
              <input
                type="checkbox"
                checked={fields[key]}
                onChange={() => setFields({ ...fields, [key]: !fields[key] })}
              />
              {choices[key]}
            </label>
          ))}
        </div>
        <h3>完整预览 · {file.count} 条</h3>
        {file.count ? (
          <textarea aria-label="完整预览" rows={8} value={file.text} readOnly />
        ) : (
          <p>此范围内还没有可分享的记录。</p>
        )}
      </section>
      <footer>
        <span role="status">{message}</span>
        <button
          className="btn"
          disabled={!file.count}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(file.text);
              notify('已复制');
            } catch {
              notify('请手动复制预览');
            }
          }}
        >
          复制
        </button>
        <button className="btn btn--primary" disabled={!file.count} onClick={save}>
          下载 .{format}
        </button>
      </footer>
    </dialog>
  );
}
