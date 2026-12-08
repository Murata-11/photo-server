import { useEffect, useId, useRef, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '../components/ui/dialog';

export type WishItemMemo = {
  id: number | string;
  author: '自分' | '相手';
  text: string;
};

export function WishItemDialog({
  title,
  memos,
  appearance,
  saveError,
  loading = false,
  saving = false,
  historyError,
  onRetryHistory,
  persisted = false,
  onSave,
  onClose,
  restoreFocus,
}: {
  title: string;
  memos: WishItemMemo[];
  appearance: 'light' | 'dark';
  saveError?: string;
  loading?: boolean;
  saving?: boolean;
  historyError?: string;
  onRetryHistory?: () => void;
  persisted?: boolean;
  onSave: (title: string, memo: string) => void;
  onClose: () => void;
  restoreFocus: () => void;
}) {
  const key = useId();
  const [name, setName] = useState(title);
  const [memo, setMemo] = useState('');
  const heading = useRef<HTMLHeadingElement>(null);
  const history = useRef<HTMLDivElement>(null);
  const trimmedName = name.trim();
  const trimmedMemo = memo.trim();
  const canSave = Boolean(
    !loading &&
    !saving &&
    !historyError &&
    trimmedName &&
    (trimmedName !== title || trimmedMemo),
  );

  useEffect(() => {
    const list = history.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [memos]);

  return (
    <Dialog open onOpenChange={(open) => !open && !saving && onClose()}>
      <DialogContent
        className="wish-preview wish-action-dialog"
        data-appearance={appearance}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          heading.current?.focus({ preventScroll: true });
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          restoreFocus();
        }}
      >
        <DialogTitle ref={heading} tabIndex={-1} className="wish-action-title">
          項目のメモ
        </DialogTitle>
        <DialogDescription className="wish-action-description">
          項目名の変更とメモの追加ができます。
        </DialogDescription>

        <form
          className="wish-action-form"
          onSubmit={(event) => {
            event.preventDefault();
            if (canSave) onSave(trimmedName, trimmedMemo);
          }}
        >
          <label htmlFor={`${key}-name`}>項目名</label>
          <input
            id={`${key}-name`}
            maxLength={120}
            readOnly={saving}
            value={name}
            onChange={(event) => setName(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && event.nativeEvent.isComposing)
                event.preventDefault();
            }}
          />
          <h3 id={`${key}-history`} className="wish-memo-heading">
            これまでのメモ
          </h3>
          <div
            ref={history}
            className="wish-memo-history"
            role="region"
            aria-labelledby={`${key}-history`}
            tabIndex={0}
          >
            {loading ? (
              <p role="status">メモを読み込み中です。</p>
            ) : historyError ? (
              <div>
                <p role="alert">{historyError}</p>
                <button type="button" onClick={onRetryHistory}>
                  再読み込み
                </button>
              </div>
            ) : memos.length === 0 ? (
              <p className="wish-memo-empty">まだメモがありません。</p>
            ) : (
              <ol>
                {memos.map((entry) => (
                  <li key={entry.id}>
                    <span>{entry.author}</span>
                    <p>{entry.text}</p>
                  </li>
                ))}
              </ol>
            )}
          </div>

          <label htmlFor={`${key}-memo`}>メモを追加</label>
          <textarea
            id={`${key}-memo`}
            rows={2}
            maxLength={500}
            readOnly={saving}
            placeholder="日程や気づいたことなど"
            value={memo}
            onChange={(event) => setMemo(event.target.value)}
          />
          {saveError && (
            <div>
              <p role="alert">{saveError}</p>
              {persisted && (
                <button
                  type="button"
                  onClick={onRetryHistory}
                  disabled={loading || saving}
                >
                  保存済みのメモを確認
                </button>
              )}
            </div>
          )}
          <div className="wish-action-footer">
            <button type="button" onClick={onClose} disabled={saving}>
              キャンセル
            </button>
            <button type="submit" disabled={!canSave}>
              {saving ? '保存中…' : '保存'}
            </button>
          </div>
        </form>
        <p className="wish-memo-preview-note">
          {persisted
            ? '保存すると、ひよりに入れる2人で共有されます。'
            : '変更はプレビュー中のみ保持され、相手には共有されません。'}
        </p>
      </DialogContent>
    </Dialog>
  );
}
