// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import { useEffect, useRef, useState } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import {
  ThumbnailViewport,
  useThumbnailViewport,
  type ThumbnailPriority,
} from './ThumbnailViewport';

const instances: FakeObserver[] = [];
class FakeObserver {
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
  constructor(
    private callback: IntersectionObserverCallback,
    readonly options?: IntersectionObserverInit,
  ) {
    instances.push(this);
  }
  emit(entries: IntersectionObserverEntry[]) {
    this.callback(entries, this as unknown as IntersectionObserver);
  }
}
function entry(
  id: string,
  top: number,
  isIntersecting = true,
): IntersectionObserverEntry {
  const bounds = new DOMRect(20, top, 50, 50);
  return {
    target: screen.getByTestId(id),
    isIntersecting,
    boundingClientRect: bounds,
    intersectionRect: isIntersecting ? bounds : new DOMRect(),
    intersectionRatio: isIntersecting ? 1 : 0,
    rootBounds: null,
    time: 0,
  };
}
function Probe({ id }: { id: string }) {
  const item = useRef<HTMLDivElement>(null);
  const register = useThumbnailViewport();
  const [priority, setPriority] = useState<ThumbnailPriority>();
  useEffect(() => {
    if (item.current) return register?.(item.current, setPriority);
  }, [register]);
  return (
    <div ref={item} data-testid={id}>
      {priority ?? 'waiting'}
    </div>
  );
}

afterEach(() => {
  cleanup();
  instances.length = 0;
  vi.unstubAllGlobals();
});

it('prioritizes the first two visible tiles, keeps distant tiles waiting, and adds a bounded scroll look-ahead', () => {
  vi.stubGlobal('IntersectionObserver', FakeObserver);
  const result = render(
    <ThumbnailViewport enabled>
      <Probe id="a" />
      <Probe id="b" />
      <Probe id="c" />
      <Probe id="d" />
      <Probe id="e" />
    </ThumbnailViewport>,
  );
  const first = instances[0];
  if (!first) throw new Error('Missing initial observer');
  expect(first.options?.rootMargin).toBe('0px');
  expect(first.observe).toHaveBeenCalledTimes(5);
  act(() =>
    first.emit([
      entry('c', 110),
      entry('b', 50),
      entry('a', 10),
      entry('d', 4000, false),
    ]),
  );
  expect(screen.getByTestId('a').textContent).toBe('high');
  expect(screen.getByTestId('b').textContent).toBe('high');
  expect(screen.getByTestId('c').textContent).toBe('auto');
  expect(screen.getByTestId('d').textContent).toBe('waiting');

  act(() => window.dispatchEvent(new Event('scroll')));
  const second = instances[1];
  if (!second) throw new Error('Missing scroll observer');
  expect(second.options?.rootMargin).toBe('160px 0px 160px 0px');
  expect(first.disconnect).toHaveBeenCalledOnce();
  expect(second.observe).toHaveBeenCalledTimes(2);
  act(() => first.emit([entry('e', 70)]));
  expect(screen.getByTestId('e').textContent).toBe('waiting');
  act(() =>
    second.emit([entry('d', window.innerHeight + 100), entry('e', 50)]),
  );
  expect(screen.getByTestId('d').textContent).toBe('low');
  expect(screen.getByTestId('e').textContent).toBe('auto');
  expect(second.unobserve).toHaveBeenCalledTimes(2);
  act(() => second.emit([entry('a', 50)]));
  expect(screen.getByTestId('a').textContent).toBe('high');
  result.unmount();
  expect(second.disconnect).toHaveBeenCalledOnce();
});

it('falls back to browser-native lazy loading without IntersectionObserver', () => {
  vi.stubGlobal('IntersectionObserver', undefined);
  render(
    <ThumbnailViewport enabled>
      <Probe id="a" />
    </ThumbnailViewport>,
  );
  expect(screen.getByTestId('a').textContent).toBe('native');
});

it('does not attach a viewport observer in the other galleries', () => {
  vi.stubGlobal('IntersectionObserver', FakeObserver);
  render(
    <ThumbnailViewport enabled={false}>
      <Probe id="a" />
    </ThumbnailViewport>,
  );
  expect(screen.getByTestId('a').textContent).toBe('waiting');
  expect(instances).toHaveLength(0);
});
