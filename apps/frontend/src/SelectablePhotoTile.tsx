import { useEffect, useRef, useState } from 'react';
import { Check, Heart, ImageOff, Images } from 'lucide-react';
import {
  useThumbnailViewport,
  type ThumbnailPriority,
} from './ThumbnailViewport';
import type { components } from './lib/api.generated';
type Photo = components['schemas']['Photo'];

export function SelectablePhotoTile({
  photo,
  selected,
  selecting,
  onOpen,
  onToggle,
  onLongPress,
  onKeyboardSelect,
  onPointerStart,
}: {
  photo: Photo;
  selected: boolean;
  selecting: boolean;
  onOpen: () => void;
  onToggle: () => void;
  onLongPress: () => void;
  onKeyboardSelect: () => void;
  onPointerStart: () => void;
}) {
  const tile = useRef<HTMLDivElement>(null);
  const register = useThumbnailViewport();
  const [request, setRequest] = useState<{
    src: string;
    priority: ThumbnailPriority;
  }>();
  const [result, setResult] = useState<{
    src: string;
    status: 'loaded' | 'error';
  }>();
  const active = request?.src === photo.src ? request : undefined;
  const status = result?.src === photo.src ? result.status : 'pending';
  useEffect(() => {
    if (!register || !tile.current || active) return;
    return register(tile.current, (priority) =>
      setRequest({ src: photo.src, priority }),
    );
  }, [active, photo.src, register]);

  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const origin = useRef<{ x: number; y: number } | null>(null);
  function cancel() {
    clearTimeout(timer.current);
    timer.current = undefined;
    origin.current = null;
  }
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <div
      ref={tile}
      className={`photo-tile ${selected ? 'selected' : ''}`}
      data-uploaded-at={photo.createdAt}
      data-thumbnail-state={register ? status : undefined}
    >
      <button
        className="photo-open"
        aria-label={`${photo.name}を${selecting ? '選択' : '開く'}`}
        aria-pressed={selecting ? selected : undefined}
        aria-description={
          selecting ? undefined : '長押し、またはShiftとEnterで複数選択'
        }
        onPointerDown={(event) => {
          if (event.button !== 0 || event.isPrimary === false) return;
          onPointerStart();
          cancel();
          if (selecting) return;
          origin.current = { x: event.clientX, y: event.clientY };
          timer.current = setTimeout(() => {
            timer.current = undefined;
            origin.current = null;
            onLongPress();
          }, 500);
        }}
        onPointerMove={(event) => {
          if (
            origin.current &&
            Math.hypot(
              event.clientX - origin.current.x,
              event.clientY - origin.current.y,
            ) > 10
          )
            cancel();
        }}
        onPointerUp={cancel}
        onPointerCancel={cancel}
        onPointerLeave={cancel}
        onContextMenu={(event) => event.preventDefault()}
        onKeyDown={(event) => {
          if (event.shiftKey && (event.key === 'Enter' || event.key === ' ')) {
            event.preventDefault();
            cancel();
            onKeyboardSelect();
          }
        }}
        onClick={selecting ? onToggle : onOpen}
      >
        {!register ? (
          <img
            loading="lazy"
            draggable={false}
            src={photo.src}
            alt={photo.name}
          />
        ) : (
          <>
            <img
              key={photo.src}
              className={
                status === 'loaded' ? undefined : 'photo-thumbnail-pending'
              }
              loading={active?.priority === 'native' ? 'lazy' : 'eager'}
              fetchPriority={
                active?.priority === 'native' ? undefined : active?.priority
              }
              draggable={false}
              src={status === 'error' ? undefined : active?.src}
              alt={photo.name}
              onLoad={() => {
                if (active) setResult({ src: active.src, status: 'loaded' });
              }}
              onError={() => {
                if (active) setResult({ src: active.src, status: 'error' });
              }}
            />
            {status !== 'loaded' && (
              <span className="photo-thumbnail-placeholder" aria-hidden="true">
                {status === 'error' ? (
                  <>
                    <ImageOff size={18} />
                    <span>読み込めません</span>
                  </>
                ) : (
                  <Images size={18} />
                )}
              </span>
            )}
          </>
        )}
        <span className="tile-shade" />
        <span className="tile-name">{photo.name}</span>
      </button>
      {selecting && (
        <button
          className="photo-select"
          aria-label={`${photo.name}の選択を${selected ? '解除' : '追加'}`}
          aria-pressed={selected}
          onPointerDown={onPointerStart}
          onClick={onToggle}
        >
          <Check size={16} />
        </button>
      )}
      {photo.favorite && (
        <Heart className="tile-heart" size={17} fill="white" />
      )}
    </div>
  );
}
