import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Engine, type EngineFrameListener } from '@/gl/Engine';
import { getScrollS, observeTrackResize } from '@/lib/scroll';

export interface GlStageContextValue {
  engine: Engine | null;
  glSupported: boolean;
  attachStory: (trackEl: HTMLElement | null, onFrame: EngineFrameListener) => () => void;
}

const GlStageContext = createContext<GlStageContextValue>({
  engine: null,
  glSupported: false,
  attachStory: () => () => undefined,
});

export function GlStageProvider({ children }: { children: ReactNode }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<Engine | null>(null);
  const [engine, setEngine] = useState<Engine | null>(null);
  const [glSupported, setGlSupported] = useState(true);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const instance = new Engine(canvas, {
      mode: 'ambient',
      onUnavailable: () => {
        setGlSupported(false);
      },
    });
    engineRef.current = instance;
    setEngine(instance);
    setGlSupported(instance.isSupported());

    const handleResize = () => {
      instance.resize();
    };
    window.addEventListener('resize', handleResize, { passive: true });

    return () => {
      window.removeEventListener('resize', handleResize);
      instance.dispose();
      engineRef.current = null;
      setEngine(null);
    };
  }, []);

  const attachStory = useCallback(
    (trackEl: HTMLElement | null, onFrame: EngineFrameListener): (() => void) => {
      const instance = engineRef.current;
      if (!instance) return () => undefined;

      instance.setMode('story');
      const syncScroll = () => {
        instance.setScrollS(getScrollS());
      };

      const cleanupResize = trackEl
        ? observeTrackResize(trackEl, () => {
            instance.resize();
            syncScroll();
          })
        : () => undefined;

      syncScroll();
      instance.setFrameListener(onFrame);
      window.addEventListener('scroll', syncScroll, { passive: true });

      return () => {
        window.removeEventListener('scroll', syncScroll);
        cleanupResize();
        instance.setFrameListener(undefined);
        instance.setMode('ambient');
      };
    },
    [],
  );

  const value = useMemo<GlStageContextValue>(
    () => ({ engine, glSupported, attachStory }),
    [engine, glSupported, attachStory],
  );

  return (
    <GlStageContext.Provider value={value}>
      {glSupported ? (
        <canvas
          id="gl"
          ref={canvasRef}
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-0 h-full w-full"
        />
      ) : null}
      {children}
    </GlStageContext.Provider>
  );
}

export function useGlStage(): GlStageContextValue {
  return useContext(GlStageContext);
}
