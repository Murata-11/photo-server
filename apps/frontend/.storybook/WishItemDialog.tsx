import { useEffect, useId, useRef, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '../src/components/ui/dialog';

export type WishChatMessage = {
  id: number;
  author: '自分' | '相手';
  text: string;
};

export function WishItemDialog({
  mode,
  title,
  messages,
  appearance,
  onRename,
  onSend,
  onClose,
  restoreFocus,
}: {
  mode: 'edit' | 'chat';
  title: string;
  messages: WishChatMessage[];
  appearance: 'light' | 'dark';
  onRename: (title: string) => void;
  onSend: (message: string) => void;
  onClose: () => void;
  restoreFocus: () => void;
}) {
  const key = useId();
  const editing = mode === 'edit';
  const [draft, setDraft] = useState(editing ? title : '');
  const history = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const log = history.current;
    if (log) log.scrollTop = log.scrollHeight;
  }, [messages]);

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        className="wish-preview wish-action-dialog"
        data-appearance={appearance}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          restoreFocus();
        }}
      >
        <DialogTitle className="wish-action-title">
          {editing ? '項目を編集' : '項目のチャット'}
        </DialogTitle>
        <DialogDescription className="wish-action-description">
          {editing ? '項目名を変更します。' : title}
        </DialogDescription>

        {!editing && (
          <div
            ref={history}
            className="wish-chat-history"
            role="log"
            aria-label="この項目の会話"
          >
            {messages.length === 0 ? (
              <p className="wish-chat-empty">まだメッセージがありません。</p>
            ) : (
              <ol>
                {messages.map((entry) => (
                  <li key={entry.id} data-mine={entry.author === '自分'}>
                    <span>{entry.author}</span>
                    <p>{entry.text}</p>
                  </li>
                ))}
              </ol>
            )}
          </div>
        )}

        <form
          className="wish-action-form"
          onSubmit={(event) => {
            event.preventDefault();
            const value = draft.trim();
            if (!value || (editing && value === title)) return;
            if (editing) onRename(value);
            else {
              onSend(value);
              setDraft('');
            }
          }}
        >
          <label htmlFor={key}>{editing ? '項目名' : 'メッセージ'}</label>
          {editing ? (
            <input
              id={key}
              maxLength={120}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && event.nativeEvent.isComposing)
                  event.preventDefault();
              }}
            />
          ) : (
            <textarea
              id={key}
              rows={2}
              maxLength={500}
              placeholder="この項目について話す"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
            />
          )}
          <div className="wish-action-footer">
            {editing && (
              <button type="button" onClick={onClose}>
                キャンセル
              </button>
            )}
            <button
              type="submit"
              disabled={!draft.trim() || (editing && draft.trim() === title)}
            >
              {editing ? '保存' : '送信'}
            </button>
          </div>
        </form>
        {!editing && (
          <p className="wish-chat-preview-note">
            プレビューです。メッセージは相手には送られません。
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}
