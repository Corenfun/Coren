import { useEffect, useRef, useState, type RefObject } from 'react';
import { Engine, type EngineFrameListener } from '@/gl/Engine';
import { getScrollS, observeTrackResize } from '@/lib/scroll';

export interface ScrollEngineHandle {
  engine: Engine | null;
  glSupported: boolean;
}

export function useScrollEngine(
  canvasRef: RefObject<HTMLCanvasElement | null>,
  trackRef: RefObject<HTMLElement | null>,
  onFrame?: EngineFrameListener,
): ScrollEngineHandle {
  const engineRef = useRef<Engine | null>(null);
  const onFrameRef = useRef<EngineFrameListener | undefined>(onFrame);
  const [glSupported, setGlSupported] = useState(true);
  const [engineInstance, setEngineInstance] = useState<Engine | null>(null);

  useEffect(() => {
    onFrameRef.current = onFrame;
  }, [onFrame]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const track = trackRef.current;
    if (!canvas || !track) return;

    const engine = new Engine(canvas, {
      onUnavailable: () => {
        setGlSupported(false);
      },
      onFrame: (sample, scrollState, reducedMotion) => {
        onFrameRef.current?.(sample, scrollState, reducedMotion);
      },
    });
    engineRef.current = engine;
    setEngineInstance(engine);
    setGlSupported(engine.isSupported());

    const syncScroll = () => {
      engine.setScrollS(getScrollS());
    };

    const cleanupResize = observeTrackResize(track, () => {
      engine.resize();
      syncScroll();
    });

    syncScroll();
    window.addEventListener('scroll', syncScroll, { passive: true });

    return () => {
      window.removeEventListener('scroll', syncScroll);
      cleanupResize();
      engine.dispose();
      engineRef.current = null;
      setEngineInstance(null);
    };
  }, [canvasRef, trackRef]);

  return { engine: engineInstance, glSupported };
}
