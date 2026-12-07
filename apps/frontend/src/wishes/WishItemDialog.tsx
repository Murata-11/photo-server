import { useEffect, useId, useRef, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '../components/ui/dialog';

export type WishItemMemo = {
  id: number;
  author: '自分' | '相手';
  text: string;
};

export function WishItemDialog({
  title,
  memos,
  appearance,
  saveError,
  onSave,
  onClose,
  restoreFocus,
}: {
  title: string;
  memos: WishItemMemo[];
  appearance: 'light' | 'dark';
  saveError?: string;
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
    trimmedName && (trimmedName !== title || trimmedMemo),
  );

  useEffect(() => {
    const list = history.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, []);

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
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
            {memos.length === 0 ? (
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
            placeholder="日程や気づいたことなど"
            value={memo}
            onChange={(event) => setMemo(event.target.value)}
          />
          {saveError && <p role="alert">{saveError}</p>}
          <div className="wish-action-footer">
            <button type="button" onClick={onClose}>
              キャンセル
            </button>
            <button type="submit" disabled={!canSave}>
              保存
            </button>
          </div>
        </form>
        <p className="wish-memo-preview-note">
          変更はプレビュー中のみ保持され、相手には共有されません。
        </p>
      </DialogContent>
    </Dialog>
  );
}
