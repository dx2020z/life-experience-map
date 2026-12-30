import type { UserRecord } from '../core/types';
import { useVaultStore } from '../state/vaultStore';
export function Preferences({ record, extra = false }: { record: UserRecord; extra?: boolean }) {
  const commit = useVaultStore((s) => s.patchRecord);
  const patch = (data: Partial<UserRecord>) => commit(record.nodeId, data);
  const status = record.status;
  const prompt = {
    wish: '是什么让你想试试？',
    paused: '还在等什么条件？',
    avoid: '有什么顾虑？',
    lit: '这段经历对你意味着什么？',
    mastered: '什么让你一直在做？',
    hidden: '留给自己的话',
  }[status];
  const reason = record.reasons?.[status] ?? '';
  if (extra)
    return (
      <div className="journal-field">
        <span>同行方式</span>
        <div className="small-choices" id="companions">
          {(['独自', '朋友', '家人', '新认识的人', '不限'] as const).map((v) => (
            <button
              key={v}
              aria-pressed={record.company === v}
              onClick={() => patch({ company: record.company === v ? undefined : v })}
            >
              {v}
            </button>
          ))}
        </div>
        <label className="favorite">
          <input
            type="checkbox"
            checked={!!record.important}
            onChange={(e) => patch({ important: e.target.checked || undefined })}
          />
          对我很重要
        </label>
        <label htmlFor="aside-note">私人备注</label>
        <textarea
          id="aside-note"
          maxLength={2000}
          rows={3}
          placeholder="只给自己看，默认不带入 AI 档案"
          value={record.note ?? ''}
          onChange={(e) => patch({ note: e.target.value || undefined })}
        />
      </div>
    );
  return (
    <div className="journal-field">
      {status === 'wish' && (
        <div className="small-choices">
          {(['有点好奇', '很想做', '特别期待'] as const).map((v) => (
            <button
              key={v}
              aria-pressed={record.interest === v}
              onClick={() => patch({ interest: record.interest === v ? undefined : v })}
            >
              {v}
            </button>
          ))}
        </div>
      )}
      <label htmlFor="why">{prompt}</label>
      <textarea
        id="why"
        maxLength={500}
        rows={2}
        value={reason}
        placeholder="可选，留下一句话"
        onChange={(e) => patch({ reasons: { ...record.reasons, [status]: e.target.value } })}
      />
    </div>
  );
}
