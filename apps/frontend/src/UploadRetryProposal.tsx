import { useRef, useState, type ChangeEvent } from 'react';
import { AlertCircle, CheckCircle2, Clock3, ImagePlus } from 'lucide-react';
import { App } from './App';
import { Button } from './components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from './components/ui/dialog';
import { api } from './lib/api';
import './upload-retry-proposal.css';

type Status = 'waiting' | 'saving' | 'saved' | 'failed' | 'unconfirmed';
type Item = { file: File; index: number; status: Status };
const labels: Record<Status, string> = {
  waiting: '未送信',
  saving: '送信中',
  saved: '保存済み',
  failed: '失敗',
  unconfirmed: '保存未確認',
};
export const mockUploadRejection =
  '画像を処理できませんでした。時間をおいて再試行してください';
const isRetryable = ({ status }: Item) =>
  status === 'failed' || status === 'waiting';

export function UploadRetryProposal() {
  const [open, setOpen] = useState(true);
  const [items, setItems] = useState<Item[]>([]);
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  const [successCount, setSuccessCount] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const summary = useRef<HTMLParagraphElement>(null);
  const running = useRef(false);
  const saved = items.filter((item) => item.status === 'saved').length;
  const failed = items.filter((item) => item.status === 'failed').length;
  const waiting = items.filter((item) => item.status === 'waiting').length;
  const unconfirmed = items.filter(
    (item) => item.status === 'unconfirmed',
  ).length;

  async function send(current: Item[]) {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    const next = [...current];
    function update(item: Item, status: Status) {
      next[item.index] = { ...item, status };
      setItems([...next]);
    }
    try {
      for (const item of current.filter(isRetryable)) {
        update(item, 'saving');
        try {
          await api.create(item.file);
          update(item, 'saved');
        } catch (error) {
          // The Story controls which failure is known not to have saved.
          // This message check is a preview stub, not production error detection.
          update(
            item,
            error instanceof Error && error.message === mockUploadRejection
              ? 'failed'
              : 'unconfirmed',
          );
          break;
        }
      }
      setRevision((n) => n + 1);
      if (next.every((item) => item.status === 'saved')) {
        setSuccessCount(next.length);
        setOpen(false);
        setItems([]);
      } else {
        window.requestAnimationFrame(() => summary.current?.focus());
      }
    } finally {
      running.current = false;
      setBusy(false);
    }
  }

  function choose(event: ChangeEvent<HTMLInputElement>) {
    const selected = [...(event.target.files ?? [])];
    event.target.value = '';
    if (!selected.length || running.current) return;
    setSuccessCount(0);
    void send(
      selected.map((file, index) => ({ file, index, status: 'waiting' })),
    );
  }

  function closeOrOpen(next: boolean) {
    if (busy) return;
    setOpen(next);
    if (!next) setItems([]);
  }

  return (
    <>
      <App key={revision} />
      {!open && (
        <aside
          className="upload-proposal-notice"
          aria-label="アップロードの仕様案"
        >
          {successCount > 0 && (
            <p role="status">{successCount}枚の写真を追加しました</p>
          )}
          <Button onClick={() => setOpen(true)}>仕様案の追加画面を開く</Button>
        </aside>
      )}
      <Dialog open={open} onOpenChange={closeOrOpen}>
        <DialogContent className="upload-proposal" closeDisabled={busy}>
          <DialogTitle className="dialog-title">思い出を追加</DialogTitle>
          <DialogDescription className="dialog-description">
            {items.length
              ? '写真ごとの保存結果を確認できます。'
              : 'あなたの一枚が、ふたりの思い出に。'}
          </DialogDescription>
          {!items.length ? (
            <>
              <button
                type="button"
                className="upload-dropzone"
                onClick={() => input.current?.click()}
              >
                <span className="upload-illustration">
                  <ImagePlus size={32} />
                </span>
                <strong>写真を選択する</strong>
                <span>JPEG・PNG・WebP ／ 1枚50MB・6,000万画素まで</span>
              </button>
              <p className="modal-note">
                追加した写真は、ふたりのライブラリに保存されます。
              </p>
            </>
          ) : (
            <>
              <p
                className="upload-proposal-summary"
                ref={summary}
                tabIndex={-1}
                role="status"
              >
                {busy
                  ? '写真を追加しています…'
                  : unconfirmed
                    ? '保存結果を確認してください'
                    : '写真の追加が途中で止まりました'}
                <small>
                  保存済み {saved}枚・失敗 {failed}枚・未送信 {waiting}枚
                  {unconfirmed ? `・保存未確認 ${unconfirmed}枚` : ''}
                </small>
              </p>
              <ul
                className="upload-proposal-list"
                aria-label="ファイルごとの追加結果"
              >
                {items.map(({ file, index, status }) => {
                  const Icon =
                    status === 'saved'
                      ? CheckCircle2
                      : status === 'failed' || status === 'unconfirmed'
                        ? AlertCircle
                        : Clock3;
                  return (
                    <li key={index} data-state={status}>
                      <span className="upload-proposal-name">{file.name}</span>
                      <span className="upload-proposal-badge">
                        <Icon size={15} aria-hidden="true" />
                        {labels[status]}
                      </span>
                    </li>
                  );
                })}
              </ul>
              {!busy && (
                <>
                  <p className="upload-proposal-help">
                    {unconfirmed
                      ? '通信が切れた写真は再送しません。重複を防ぐため、一覧で保存されたか確認してください。'
                      : '保存済みの写真はそのままです。残りだけを再試行できます。'}
                  </p>
                  <div className="upload-proposal-actions">
                    <Button
                      variant="outline"
                      onClick={() => closeOrOpen(false)}
                    >
                      一覧に戻る
                    </Button>
                    {items.some(isRetryable) && (
                      <Button onClick={() => void send(items)}>
                        {unconfirmed ? '未確認を除いて続ける' : '残りを再試行'}
                      </Button>
                    )}
                  </div>
                  <p className="upload-proposal-footnote">
                    閉じると残りの選択は解除されます。
                  </p>
                </>
              )}
            </>
          )}
          <input
            type="file"
            ref={input}
            hidden
            multiple
            accept="image/jpeg,image/png,image/webp"
            onChange={choose}
          />
        </DialogContent>
      </Dialog>
    </>
  );
}
