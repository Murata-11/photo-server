import { useRef, useState, type ChangeEvent } from 'react';
import { AlertCircle, CheckCircle2, Clock3, ImagePlus } from 'lucide-react';
import { Button } from './components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from './components/ui/dialog';
import { api } from './lib/api';
import type { components } from './lib/api.generated';
import { HttpResponseError } from './lib/http-response-error';
import './photo-upload-dialog.css';

type Status = 'waiting' | 'saving' | 'saved' | 'failed' | 'unconfirmed';
type Item = {
  name: string;
  index: number;
  status: Status;
  file?: File;
  reason?: string;
};
type Photo = components['schemas']['Photo'];
const types = ['image/jpeg', 'image/png', 'image/webp'];
const invalidFormat = 'JPEG・PNG・WebPの静止画像を選んでください';
const limitMessage = '1枚50MB以下の画像を選んでください';
const labels: Record<Status, string> = {
  waiting: '未送信',
  saving: '送信中',
  saved: '保存済み',
  failed: '失敗',
  unconfirmed: '保存未確認',
};
const canSend = (item: Item): item is Item & { file: File } =>
  item.file !== undefined &&
  (item.status === 'failed' || item.status === 'waiting');

export function PhotoUploadDialog({
  open,
  onDismiss,
  onSaved,
  onComplete,
}: {
  open: boolean;
  onDismiss: (options: {
    showLibrary: boolean;
    hasUnconfirmed: boolean;
  }) => void;
  onSaved: (photo: Photo) => void;
  onComplete: (count: number) => void;
}) {
  const [items, setItems] = useState<Item[]>([]);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const summary = useRef<HTMLParagraphElement>(null);
  const running = useRef(false);
  const saved = items.filter((item) => item.status === 'saved').length;
  const failed = items.filter((item) => item.status === 'failed').length;
  const waiting = items.filter((item) => item.status === 'waiting').length;
  const unconfirmed = items.filter(
    (item) => item.status === 'unconfirmed',
  ).length;
  const sendsFailed = items.some(
    (item) => item.status === 'failed' && canSend(item),
  );

  async function send(current: Item[]) {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    const next = [...current];
    function update(
      item: Item,
      status: Status,
      reason?: string,
      retry = false,
    ) {
      next[item.index] = {
        index: item.index,
        name: item.name,
        status,
        reason,
        file: retry ? item.file : undefined,
      };
      setItems([...next]);
    }
    try {
      for (const item of current.filter(canSend)) {
        const invalid = !types.includes(item.file.type)
          ? invalidFormat
          : item.file.size > 50 * 1024 * 1024
            ? limitMessage
            : null;
        if (invalid) {
          update(item, 'failed', invalid);
          break;
        }
        update(item, 'saving');
        let photo: Photo;
        try {
          photo = await api.create(item.file);
          if (
            !photo ||
            typeof photo.id !== 'string' ||
            !photo.id ||
            typeof photo.src !== 'string' ||
            typeof photo.name !== 'string'
          ) {
            update(item, 'unconfirmed');
            break;
          }
        } catch (error) {
          if (
            error instanceof HttpResponseError &&
            error.isApplicationResponse
          ) {
            // The app's image-processing 503 is sent before writing files or the DB.
            // Other/unknown 5xx and lost responses may follow a successful save.
            if (error.status === 503)
              update(item, 'failed', error.message, true);
            else if ([400, 401, 403, 413, 415, 422].includes(error.status)) {
              update(item, 'failed', error.message);
            } else update(item, 'unconfirmed');
          } else update(item, 'unconfirmed');
          break;
        }
        update(item, 'saved');
        onSaved(photo);
      }
      if (next.every((item) => item.status === 'saved')) {
        setItems([]);
        onComplete(next.length);
      } else {
        window.requestAnimationFrame(() =>
          summary.current?.focus({ preventScroll: true }),
        );
      }
    } finally {
      running.current = false;
      setBusy(false);
    }
  }

  function choose(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (!open || !files.length || running.current) return;
    const next: Item[] = files.map((file, index) => ({
      name: file.name,
      file,
      index,
      status: 'waiting',
    }));
    setItems(next);
    void send(next);
  }

  function dismiss(showLibrary: boolean) {
    if (running.current) return;
    setItems([]);
    onDismiss({ showLibrary, hasUnconfirmed: unconfirmed > 0 });
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !next && dismiss(false)}>
      <DialogContent className="photo-upload" closeDisabled={busy}>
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
              className="photo-upload-summary"
              ref={summary}
              tabIndex={-1}
              role="status"
            >
              {busy
                ? '写真を追加しています…'
                : unconfirmed
                  ? '保存結果を確認してください'
                  : waiting || sendsFailed
                    ? '写真の追加が途中で止まりました'
                    : '追加できなかった写真があります'}
              <small>
                保存済み {saved}枚・失敗 {failed}枚・未送信 {waiting}枚
                {unconfirmed ? `・保存未確認 ${unconfirmed}枚` : ''}
              </small>
            </p>
            <ul
              className="photo-upload-list"
              aria-label="ファイルごとの追加結果"
            >
              {items.map(({ name, index, status, reason }) => {
                const Icon =
                  status === 'saved'
                    ? CheckCircle2
                    : status === 'failed' || status === 'unconfirmed'
                      ? AlertCircle
                      : Clock3;
                return (
                  <li key={index} data-state={status}>
                    <div className="photo-upload-file">
                      <span className="photo-upload-name">{name}</span>
                      {reason && (
                        <p className="photo-upload-reason">{reason}</p>
                      )}
                    </div>
                    <span className="photo-upload-badge">
                      <Icon size={15} aria-hidden="true" />
                      {labels[status]}
                    </span>
                  </li>
                );
              })}
            </ul>
            {!busy && (
              <>
                <p className="photo-upload-help">
                  {unconfirmed
                    ? '保存未確認の写真は再送しません。重複を防ぐため、一覧で保存されたか確認してください。'
                    : sendsFailed
                      ? '保存済みの写真はそのままです。残りだけを再試行できます。'
                      : waiting
                        ? '選び直しが必要な写真を除いて、未送信の写真を追加できます。'
                        : '保存済みの写真はそのままです。追加できなかった写真は選び直してください。'}
                </p>
                <div className="photo-upload-actions">
                  <Button variant="outline" onClick={() => dismiss(true)}>
                    一覧に戻る
                  </Button>
                  {items.some(canSend) ? (
                    <Button onClick={() => void send(items)}>
                      {unconfirmed
                        ? '未確認を除いて続ける'
                        : sendsFailed
                          ? '残りを再試行'
                          : '未送信を続ける'}
                    </Button>
                  ) : (
                    !saved &&
                    !unconfirmed && (
                      <Button onClick={() => input.current?.click()}>
                        別の写真を選ぶ
                      </Button>
                    )
                  )}
                </div>
                <p className="photo-upload-footnote">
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
          accept={types.join(',')}
          onChange={choose}
        />
      </DialogContent>
    </Dialog>
  );
}
