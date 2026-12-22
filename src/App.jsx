import { Suspense, lazy, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import Controls from './components/Controls/Controls';
import FlatDice from './components/FlatDice/FlatDice';
import Hud from './components/Hud/Hud';
import RulesDialog from './components/RulesDialog/RulesDialog';
import { useGame } from './game/useGame';

const Scene = lazy(() => import('./scene/Scene'));

const hasWebGL = (() => {
  try {
    const context = document.createElement('canvas').getContext('webgl2');
    context?.getExtension('WEBGL_lose_context')?.loseContext();
    return Boolean(context);
  } catch {
    return false;
  }
})();

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const watchReducedMotion = (onChange) => {
  reducedMotion.addEventListener('change', onChange);
  return () => reducedMotion.removeEventListener('change', onChange);
};

function useInsets() {
  const top = useRef(null);
  const bottom = useRef(null);
  const [insets, setInsets] = useState({ top: 0, bottom: 0 });

  useLayoutEffect(() => {
    const measure = () => {
      const next = { top: top.current.offsetHeight, bottom: bottom.current.offsetHeight };
      setInsets((old) => (old.top === next.top && old.bottom === next.bottom ? old : next));
    };
    const observer = new ResizeObserver(measure);
    observer.observe(top.current);
    observer.observe(bottom.current);
    measure();
    return () => observer.disconnect();
  }, []);

  return { top, bottom, insets };
}

export default function App() {
  const [state, act] = useGame();
  const [rulesOpen, setRulesOpen] = useState(false);
  const { top, bottom, insets } = useInsets();
  const still = useSyncExternalStore(watchReducedMotion, () => reducedMotion.matches);

  return (
    <>
      <div className="stage">
        {hasWebGL ? (
          <Suspense fallback={null}>
            <Scene state={state} insets={insets} still={still} />
          </Suspense>
        ) : (
          <FlatDice state={state} />
        )}
      </div>
      <Hud ref={top} state={state} />
      <Controls ref={bottom} state={state} act={act} onRules={() => setRulesOpen(true)} />
      <RulesDialog open={rulesOpen} onClose={() => setRulesOpen(false)} />
    </>
  );
}
