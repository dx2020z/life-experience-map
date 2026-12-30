import { useState } from 'react';
import type { UserRecord, Feeling } from '../core/types';
import { newUuid } from '../core/ids';
import { FEELING_META } from '../state/uiStore';
import { useVaultStore } from '../state/vaultStore';
import { day, isExperienceDate, type Visit } from './memories';
export function Visits({ record }: { record: UserRecord }) {
  const patch = useVaultStore((s) => s.patchRecord);
  const [draft, edit] = useState<Visit | null>(null);
  const entries = record.visits ?? [];
  function save(v: Visit) {
    if (!isExperienceDate(v.date)) return;
    const visits = entries.some((o) => o.id === v.id)
      ? entries.map((o) => (o.id === v.id ? v : o))
      : [...entries, v];
    patch(record.nodeId, { visits });
    edit(null);
  }
  return (
    <div className="visit-book">
      <div className="paper-line">
        <h3>历次经历</h3>
        <button
          className="btn btn--sm"
          onClick={() => edit({ id: newUuid(), date: day() })}
          disabled={!!draft}
        >
          记一次经历
        </button>
      </div>
      {draft && (
        <div className="journal-field">
          <label htmlFor="visit-date">哪一天？</label>
          <input
            type="date"
            id="visit-date"
            max={day()}
            value={draft.date}
            onChange={(e) => edit({ ...draft, date: e.target.value })}
          />
          {!isExperienceDate(draft.date) && <span>请选择今天或过去的日期。</span>}
          <div className="small-choices">
            {(Object.keys(FEELING_META) as Feeling[]).map((f) => (
              <button
                key={f}
                aria-label={'这次' + FEELING_META[f]}
                aria-pressed={draft.feeling === f}
                onClick={() => edit({ ...draft, feeling: draft.feeling === f ? undefined : f })}
              >
                {FEELING_META[f]}
              </button>
            ))}
          </div>
          <textarea
            aria-label="这次的故事"
            value={draft.story ?? ''}
            maxLength={5000}
            rows={4}
            placeholder="这次有哪些不同？"
            onChange={(e) => edit({ ...draft, story: e.target.value || undefined })}
          />
          <div className="paper-line">
            <button className="btn btn--ghost" onClick={() => edit(null)}>
              取消
            </button>
            <button
              className="btn btn--primary"
              disabled={!isExperienceDate(draft.date)}
              onClick={() => save(draft)}
            >
              保存这次经历
            </button>
          </div>
        </div>
      )}
      {[...entries]
        .sort((a, b) => b.date.localeCompare(a.date))
        .map((v) => (
          <article key={v.id}>
            <button disabled={!!draft} aria-label={'编辑经历 ' + v.date} onClick={() => edit(v)}>
              编辑
            </button>
            <time>{v.date}</time>
            {v.feeling && <span> · {FEELING_META[v.feeling]}</span>}
            {v.story && <p>{v.story}</p>}
          </article>
        ))}
    </div>
  );
}
