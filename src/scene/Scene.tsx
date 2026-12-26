import { Suspense, use, useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber';
import {
  Color,
  Fog,
  FrontSide,
  MathUtils,
  MeshPhysicalMaterial,
  NeutralToneMapping,
  PMREMGenerator,
  TextureLoader,
  Vector3,
} from 'three';
import type { PerspectiveCamera, SpotLight } from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { ALL_DICE, COLORS, FACES, canRoll, isComputerTurn, isOver } from '../game/rules';
import type { Color as DieColor, DieState, Face, GameState, Phase } from '../game/rules';
import Die from './Die';
import type { Place } from './Die';
import Grab from './Grab';
import Shaker from './Shaker';
import Street from './Street';
import type { Grip } from './grip';
import { chooseLayout, framePoints } from './layout';
import type { Layout } from './layout';
import { DIE_RADIUS, DIE_SIZE } from './motion';
import { createTable } from './table';
import type { Table } from './table';
import { createFaceTexture } from './textures';

const NIGHT = '#0d100f';
interface Insets {
  top: number;
  bottom: number;
}

interface Located {
  die: DieState;
  place: Place;
  slot: number;
}

const SYMBOLS: Face[] = ['brain', 'escape', 'shot'];
const SYMBOL_URLS = SYMBOLS.map((symbol) => `/images/die-image-${symbol}-green.jpg`);

const fontReady = document.fonts.load('48px "Saira Stencil One"').catch(() => null);

const dieGeometry = new RoundedBoxGeometry(DIE_SIZE, DIE_SIZE, DIE_SIZE, 5, DIE_RADIUS);

function createMaterials(images: HTMLImageElement[]) {
  return Object.fromEntries(
    COLORS.map((color) => {
      const bySymbol = Object.fromEntries(
        SYMBOLS.map((symbol, i) => {
          const texture = createFaceTexture(images[i], color);
          const material = new MeshPhysicalMaterial({
            map: texture,
            shadowSide: FrontSide,
            emissive: '#ffffff',
            emissiveMap: texture,
            emissiveIntensity: 0.45,
            roughness: 0.55,
            specularIntensity: 0.6,
            clearcoat: 0.12,
            clearcoatRoughness: 0.4,
          });
          return [symbol, material];
        }),
      ) as Record<Face, MeshPhysicalMaterial>;
      return [color, FACES[color].map((face) => bySymbol[face])];
    }),
  ) as Record<DieColor, MeshPhysicalMaterial[]>;
}

const pileRank = (die: DieState) => (ALL_DICE.findIndex(({ id }) => id === die.id) * 5) % ALL_DICE.length;

function locateDice({ phase, box, hand, brainDice, shotDice }: GameState) {
  const inHand = phase === 'drawing' || phase === 'drawn' ? 'hover' : 'table';
  const located: Record<string, Located> = {};
  const add = (dice: DieState[], place: Place) =>
    dice.forEach((die, slot) => {
      located[die.id] = { die, place, slot };
    });
  add([...box].sort((a, b) => pileRank(a) - pileRank(b)), 'cup');
  add(hand, inHand);
  add(brainDice, 'brains');
  add(shotDice, 'shots');
  return located;
}

interface DiceProps {
  state: GameState;
  layout: Layout;
  still: boolean;
  grip: Grip;
  table: Table;
}

function Dice({ state, layout, still, grip, table }: DiceProps) {
  const textures = useLoader(TextureLoader, SYMBOL_URLS);
  const materials = useMemo(() => createMaterials(textures.map((t) => t.image)), [textures]);
  const located = locateDice(state);

  return ALL_DICE.map(({ id, color }) => {
    const { die, place, slot } = located[id];
    return (
      <Die
        key={id}
        die={die}
        place={place}
        slot={slot}
        layout={layout}
        geometry={dieGeometry}
        materials={materials[color]}
        still={still}
        grip={grip}
        table={table}
      />
    );
  });
}

function frameCamera(
  camera: PerspectiveCamera,
  points: [number, number, number][],
  elevation: number,
  { width, height }: { width: number; height: number },
  insets: Insets,
) {
  const probe = camera.clone();
  const point = new Vector3();
  const target = new Vector3();
  const direction = new Vector3(0, Math.sin(elevation), Math.cos(elevation));
  const top = 1 - (2 * (insets.top + 8)) / height;
  const bottom = -1 + (2 * (insets.bottom + 8)) / height;
  const sides = 1 - 32 / width;
  probe.aspect = width / height;
  probe.updateProjectionMatrix();
  let distance = 16;

  for (let i = 0; i < 40; i++) {
    probe.position.copy(target).addScaledVector(direction, distance);
    probe.lookAt(target);
    probe.updateMatrixWorld();
    let [minX, maxX, minY, maxY] = [Infinity, -Infinity, Infinity, -Infinity];
    for (const p of points) {
      point.set(...p).project(probe);
      minX = Math.min(minX, point.x);
      maxX = Math.max(maxX, point.x);
      minY = Math.min(minY, point.y);
      maxY = Math.max(maxY, point.y);
    }
    const halfView = distance * Math.tan(MathUtils.degToRad(probe.fov / 2));
    target.x += ((minX + maxX) / 2) * halfView * probe.aspect * 0.7;
    target.z -= (((minY + maxY) / 2 - (top + bottom) / 2) * halfView * 0.7) / Math.sin(elevation);
    const fill = Math.max((maxX - minX) / (2 * sides), (maxY - minY) / (top - bottom));
    distance = MathUtils.clamp(distance * fill ** 0.7, 6, 60);
  }
  return { position: target.clone().addScaledVector(direction, distance), target, distance };
}

interface CameraRigProps {
  layout: Layout;
  insets: Insets;
  still: boolean;
}

function CameraRig({ layout, insets, still }: CameraRigProps) {
  const size = useThree((three) => three.size);
  const camera = useThree((three) => three.camera as PerspectiveCamera);
  const view = useMemo(
    () =>
      frameCamera(camera, framePoints(layout), MathUtils.degToRad(layout.elevation), size, insets),
    [camera, layout, size, insets],
  );
  const current = useRef<{ position: Vector3; target: Vector3 } | null>(null);

  useFrame(({ scene }, delta) => {
    current.current ??= { position: view.position.clone(), target: view.target.clone() };
    const { position, target } = current.current;
    const step = still ? 1 : 1 - Math.exp(-6 * delta);
    position.lerp(view.position, step);
    target.lerp(view.target, step);
    camera.position.copy(position);
    camera.lookAt(target);
    if (!(scene.fog instanceof Fog)) return;
    scene.fog.near = view.distance * 1.05;
    scene.fog.far = view.distance * 2.1;
  });
  return null;
}

function Reflections() {
  const get = useThree((three) => three.get);
  useEffect(() => {
    const { gl, scene } = get();
    const generator = new PMREMGenerator(gl);
    const { texture } = generator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = texture;
    scene.environmentIntensity = 0.28;
    return () => {
      scene.environment = null;
      texture.dispose();
      generator.dispose();
    };
  }, [get]);
  return null;
}

const LAMP = new Color('#ffdfb3');
const LAMP_BY_PHASE: Partial<Record<Phase, Color>> = {
  busted: new Color('#ff2a1a'),
  won: new Color('#7dff8a'),
};

function StreetLamp({ phase }: { phase: Phase }) {
  const light = useRef<SpotLight>(null);
  useFrame((_, delta) => {
    light.current?.color.lerp(LAMP_BY_PHASE[phase] ?? LAMP, 1 - Math.exp(-7 * delta));
  });
  return (
    <spotLight
      ref={light}
      position={[-4.5, 14, 2.5]}
      color={LAMP}
      intensity={900}
      angle={0.62}
      penumbra={0.9}
      castShadow
      shadow-mapSize={[2048, 2048]}
      shadow-camera-near={6}
      shadow-camera-far={40}
      shadow-focus={0.75}
      shadow-bias={-0.0002}
      shadow-normalBias={0.02}
    />
  );
}

interface SceneProps {
  state: GameState;
  insets: Insets;
  still: boolean;
  grip: Grip;
  onThrow: (seed: number) => void;
}

function World({ state, insets, still, grip, onThrow }: SceneProps) {
  use(fontReady);
  const width = useThree((three) => three.size.width);
  const height = useThree((three) => three.size.height);
  const layout = chooseLayout(width, height);
  const table = useMemo(() => createTable(layout.pit), [layout]);
  useEffect(() => grip.equip(table.toss), [grip, table]);
  const beaten = isOver(state) && state.players[state.winner ?? 0].computer;
  return (
    <>
      <CameraRig layout={layout} insets={insets} still={still} />
      <Reflections />
      <hemisphereLight args={['#a9c4d6', '#1b1d1a', 0.55]} />
      <StreetLamp phase={beaten ? 'busted' : state.phase} />
      <Street layout={layout} />
      <Shaker grip={grip} table={table} layout={layout} still={still} />
      <Dice state={state} layout={layout} still={still} grip={grip} table={table} />
      <Grab
        grip={grip}
        ready={canRoll(state) && !isComputerTurn(state)}
        layout={layout}
        onThrow={onThrow}
      />
    </>
  );
}

export default function Scene({ state, insets, still, grip, onThrow }: SceneProps) {
  return (
    <Canvas
      shadows="percentage"
      dpr={[1, 2]}
      camera={{ fov: 32, near: 0.5, far: 120 }}
      gl={{ antialias: true, toneMapping: NeutralToneMapping }}
      aria-hidden="true"
    >
      <color attach="background" args={[NIGHT]} />
      <fog attach="fog" args={[NIGHT, 20, 40]} />
      <Suspense fallback={null}>
        <World state={state} insets={insets} still={still} grip={grip} onThrow={onThrow} />
      </Suspense>
    </Canvas>
  );
}
