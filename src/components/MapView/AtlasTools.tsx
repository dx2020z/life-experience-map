import { Retrospect } from '../Retrospect';
import { useState, useEffect, useRef } from 'react';
import type { ExperienceNode, UserRecord } from '../../core/types';
import type { Chain } from './useArrangement';
import { newUuid } from '../../core/ids';
type Props = {
  pick: (id: string) => void;
  nodes: ExperienceNode[];
  records: Record<string, UserRecord>;
  chains: Chain[];
  save: (c: Chain) => boolean;
  select: (c: Chain) => void;
  edit: () => void;
  close: () => void;
  enter: (name: string) => void;
};
export function AtlasTools({
  nodes,
  records,
  pick,
  chains,
  save,
  select,
  edit,
  close,
  enter,
}: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [review, replay] = useState(false);
  const [draft, set] = useState<Chain | null>(null);
  const [query, search] = useState('');
  const index = new Map(nodes.map((n) => [n.id, n]));
  const extra = [
    ...new Set(nodes.filter((n) => n.id.startsWith('custom:')).map((n) => n.categoryPath[0]!)),
  ];
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  function commit() {
    if (!draft || !draft.name.trim() || draft.ids.length < 2) return;
    const next = { ...draft, name: draft.name.trim() };
    if (save(next)) select(next);
  }
  return (
    <dialog
      className="paper-dialog"
      ref={ref}
      aria-label="星图工具"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <header>
        <h2>{review ? '人生回放' : draft ? '编排个人星座' : '星图工具'}</h2>
        <button aria-label="关闭工具" onClick={close}>
          ×
        </button>
      </header>
      {review ? (
        <>
          <Retrospect records={records} nodes={nodes} pick={pick} />
          <footer>
            <button className="btn" onClick={() => replay(false)}>
              返回工具
            </button>
          </footer>
        </>
      ) : draft ? (
        <>
          <section>
            <p>从当前可见的体验中选择，按加入顺序连线。不会改变体验状态。</p>
            <input
              aria-label="星座名称"
              maxLength={30}
              placeholder="例如，我想过的生活"
              value={draft.name}
              onChange={(e) => set({ ...draft, name: e.target.value })}
            />
            <div className="small-choices chain-selection">
              {draft.ids.map((id, i) => (
                <button
                  key={id}
                  onClick={() => set({ ...draft, ids: draft.ids.filter((key) => key !== id) })}
                >
                  {i + 1} · {index.get(id)?.name ?? '当前不可见'} ×
                </button>
              ))}
            </div>
            <input
              aria-label="查找星座成员"
              placeholder="搜索体验或领域"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
            <div className="star-choices">
              {nodes
                .filter((n) =>
                  [n.name, ...n.categoryPath].some((v) =>
                    v.toLowerCase().includes(query.trim().toLowerCase()),
                  ),
                )
                .map((n) => (
                  <button
                    key={n.id}
                    aria-pressed={draft.ids.includes(n.id)}
                    disabled={draft.ids.includes(n.id)}
                    onClick={() => set({ ...draft, ids: [...draft.ids, n.id] })}
                  >
                    <span>{n.name}</span>
                    <small>{n.categoryPath[0]}</small>
                  </button>
                ))}
            </div>
          </section>
          <footer>
            <button className="btn" onClick={() => set(null)}>
              返回
            </button>
            <button
              className="btn btn--primary"
              disabled={!draft.name.trim() || draft.ids.length < 2}
              onClick={commit}
            >
              保存星座 · {draft.ids.length}
            </button>
          </footer>
        </>
      ) : (
        <section>
          <button className="export-link" onClick={() => replay(true)}>
            人生回放<span aria-hidden="true">年度回顾 · 愿望变化 ↗</span>
          </button>
          <button className="export-link" onClick={edit}>
            编辑布局<span aria-hidden="true">↗</span>
          </button>
          <p>
            长按也能进入编辑。全景可以移动星座，进入领域后可以移动单颗星。布局和个人星座仅保存在此浏览器，不进入同步或备份。
          </p>
          <h3>个人星座</h3>
          {chains.map((c) => (
            <div className="paper-line chain-name" key={c.id}>
              <button disabled={!c.ids.some((id) => index.has(id))} onClick={() => select(c)}>
                {c.name} · {c.ids.filter((id) => index.has(id)).length}
              </button>
              <button
                onClick={() => {
                  set(c);
                  search('');
                }}
              >
                编辑
              </button>
            </div>
          ))}
          <button
            className="export-link"
            onClick={() => {
              set({ name: '', ids: [], id: newUuid() });
              search('');
            }}
          >
            新建个人星座<span aria-hidden="true">＋</span>
          </button>
          {extra.length > 0 && (
            <>
              <h3>有自建体验的领域</h3>
              <div className="small-choices">
                {extra.map((name) => (
                  <button key={name} onClick={() => enter(name)}>
                    {name}
                  </button>
                ))}
              </div>
            </>
          )}
        </section>
      )}
    </dialog>
  );
}
