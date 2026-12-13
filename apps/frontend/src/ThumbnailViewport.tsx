import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  type ReactNode,
} from 'react';

export type ThumbnailPriority = 'high' | 'auto' | 'low' | 'native';
type Load = (priority: ThumbnailPriority) => void;
type Register = (element: HTMLElement, load: Load) => () => void;

// Keep one observer and one start queue per visible gallery, not per photo.
function createViewport() {
  const pending = new Map<Element, Load>();
  let observer: IntersectionObserver | undefined;
  let native = false;

  const register: Register = (element, load) => {
    if (native) {
      load('native');
      return () => {};
    }
    pending.set(element, load);
    observer?.observe(element);
    return () => {
      if (pending.get(element) !== load) return;
      pending.delete(element);
      observer?.unobserve(element);
    };
  };

  function start() {
    if (typeof IntersectionObserver === 'undefined') {
      native = true;
      for (const load of pending.values()) load('native');
      pending.clear();
      return () => {
        native = false;
      };
    }
    let highSlots = 2;
    function observe(lookAhead: boolean) {
      observer?.disconnect();
      const current = new IntersectionObserver(
        (entries) => {
          if (observer !== current) return;
          const approaching = entries.filter((entry) => entry.isIntersecting);
          approaching.sort(
            (a, b) =>
              a.boundingClientRect.top - b.boundingClientRect.top ||
              a.boundingClientRect.left - b.boundingClientRect.left,
          );
          for (const entry of approaching) {
            const load = pending.get(entry.target);
            if (!load) continue;
            pending.delete(entry.target);
            current.unobserve(entry.target);
            const bounds = entry.boundingClientRect;
            const visible =
              bounds.top < window.innerHeight && bounds.bottom > 0;
            if (!lookAhead && visible && highSlots > 0) {
              highSlots -= 1;
              load('high');
            } else {
              load(visible ? 'auto' : 'low');
            }
          }
        },
        // Do not prefetch offscreen on first paint. Put one short look-ahead
        // around the viewport after the user begins scrolling.
        { rootMargin: lookAhead ? '160px 0px 160px 0px' : '0px' },
      );
      observer = current;
      for (const element of pending.keys()) current.observe(element);
    }
    const onScroll = () => observe(true);
    observe(false);
    window.addEventListener('scroll', onScroll, { passive: true, once: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      observer?.disconnect();
      observer = undefined;
    };
  }

  return { register, start };
}

const context = createContext<Register | null>(null);

export function ThumbnailViewport({
  enabled,
  children,
}: {
  enabled: boolean;
  children: ReactNode;
}) {
  const viewport = useMemo(createViewport, []);
  useEffect(() => {
    if (enabled) return viewport.start();
  }, [enabled, viewport]);
  return (
    <context.Provider value={enabled ? viewport.register : null}>
      {children}
    </context.Provider>
  );
}

export function useThumbnailViewport() {
  return useContext(context);
}
