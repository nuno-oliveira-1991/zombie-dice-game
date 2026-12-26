import { useMemo } from 'react';
import { DoubleSide, FrontSide, Vector2 } from 'three';
import type { Texture } from 'three';
import type { GroundPoint } from './grip';
import { WALL } from './layout';
import type { Layout, Pit as PitLayout, ZoneLayout } from './layout';
import { createAsphaltTexture, createFeltTexture, createHazardTexture, createRoadLineTexture, createZoneTexture } from './textures';

const GROUND = 72;

interface PaintProps extends GroundPoint {
  texture: Texture;
  width: number;
  depth: number;
}

function Paint({ texture, x, z, width, depth }: PaintProps) {
  return (
    <mesh position={[x, 0.004, z]} rotation-x={-Math.PI / 2} receiveShadow>
      <planeGeometry args={[width, depth]} />
      <meshStandardMaterial map={texture} transparent roughness={0.85} polygonOffset polygonOffsetFactor={-2} />
    </mesh>
  );
}

function Zone({ zone, color }: { zone: ZoneLayout; color: string }) {
  const texture = useMemo(() => createZoneTexture(zone, color), [zone, color]);
  const { x, z, width, depth } = zone;
  return <Paint texture={texture} x={x} z={z} width={width} depth={depth} />;
}

const BUCKET = [
  [0, 0.02],
  [0.78, 0],
  [0.82, 0.06],
  [0.9, 0.55],
  [0.93, 0.58],
  [0.93, 0.66],
  [0.92, 0.69],
  [1.04, 1.4],
  [1.1, 1.43],
  [1.1, 1.5],
  [1.04, 1.5],
].map(([x, y]) => new Vector2(x, y));

function Bucket({ x, z }: GroundPoint) {
  return (
    <mesh position={[x, 0, z]} castShadow receiveShadow>
      <latheGeometry args={[BUCKET, 48]} />
      <meshStandardMaterial color="#8d9698" metalness={0.75} roughness={0.42} side={DoubleSide} />
    </mesh>
  );
}

interface WallProps extends GroundPoint {
  length: number;
  turned?: boolean;
}

function Wall({ x, z, length, turned = false }: WallProps) {
  const hazard = useMemo(() => createHazardTexture(length), [length]);
  return (
    <mesh
      position={[x, WALL.height / 2, z]}
      rotation-y={turned ? Math.PI / 2 : 0}
      castShadow
      receiveShadow
    >
      <boxGeometry args={[length, WALL.height, WALL.thickness]} />
      {[0, 1, 2, 3, 4, 5].map((side) => (
        <meshStandardMaterial
          key={side}
          attach={`material-${side}`}
          color={side === 2 ? '#ffffff' : '#7c7a72'}
          map={side === 2 ? hazard : null}
          roughness={0.9}
          shadowSide={FrontSide}
        />
      ))}
    </mesh>
  );
}

function Pit({ pit: { x, z, halfWidth, halfDepth }, floor }: { pit: PitLayout; floor: Texture }) {
  const across = halfWidth + WALL.thickness / 2;
  const along = halfDepth + WALL.thickness / 2;
  return (
    <>
      <mesh position={[x, 0.006, z]} rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[halfWidth * 2, halfDepth * 2]} />
        <meshStandardMaterial map={floor} color="#8fa596" roughness={1} />
      </mesh>
      <Wall x={x} z={z - along} length={(across + WALL.thickness / 2) * 2} />
      <Wall x={x} z={z + along} length={(across + WALL.thickness / 2) * 2} />
      <Wall x={x - across} z={z} length={halfDepth * 2} turned />
      <Wall x={x + across} z={z} length={halfDepth * 2} turned />
    </>
  );
}

export default function Street({ layout }: { layout: Layout }) {
  const asphalt = useMemo(() => createAsphaltTexture(GROUND / 8), []);
  const felt = useMemo(() => createFeltTexture(), []);
  const roadLine = useMemo(() => createRoadLineTexture(), []);

  return (
    <>
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[GROUND, GROUND]} />
        <meshStandardMaterial map={asphalt} bumpMap={asphalt} bumpScale={1.5} roughness={0.92} />
      </mesh>
      <Paint texture={roadLine} x={0} z={layout.cup.z - 2.9} width={40} depth={0.9} />
      <Zone zone={layout.brains} color="#ece8dc" />
      <Zone zone={layout.shots} color="#ece8dc" />
      <Pit pit={layout.pit} floor={felt} />
      <Bucket {...layout.cup} />
    </>
  );
}
