import { Suspense, lazy, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import Controls from './components/Controls/Controls';
import FlatDice from './components/FlatDice/FlatDice';
import Hud from './components/Hud/Hud';
import RulesDialog from './components/RulesDialog/RulesDialog';
import Setup from './components/Setup/Setup';
import { canRoll } from './game/rules';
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
  const [state, act, throwDice] = useGame();
  const [rulesOpen, setRulesOpen] = useState(false);
  const { top, bottom, insets } = useInsets();
  const still = useSyncExternalStore(watchReducedMotion, () => reducedMotion.matches);

  const playing = state.phase !== 'idle';
  const openRules = () => setRulesOpen(true);
  const quit = () => {
    setRulesOpen(false);
    act('reset');
  };

  return (
    <>
      <div className={canRoll(state) ? 'stage grabbable' : 'stage'}>
        {hasWebGL ? (
          <Suspense fallback={null}>
            <Scene state={state} insets={insets} still={still} onThrow={throwDice} />
          </Suspense>
        ) : (
          <FlatDice state={state} />
        )}
      </div>
      <div ref={top}>
        <Hud state={state} onRules={openRules} />
      </div>
      <div ref={bottom}>
        {playing ? (
          <Controls state={state} act={act} throwable={hasWebGL} />
        ) : (
          <Setup onStart={(names) => act('start', { names })} onRules={openRules} />
        )}
      </div>
      <RulesDialog
        open={rulesOpen}
        onClose={() => setRulesOpen(false)}
        onQuit={playing ? quit : null}
      />
    </>
  );
}
