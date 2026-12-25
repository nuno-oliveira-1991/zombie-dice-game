import { useMemo } from 'react';
import { DoubleSide, Vector2 } from 'three';
import type { Texture } from 'three';
import type { GroundPoint } from './grip';
import type { Layout, ZoneLayout } from './layout';
import { createAsphaltTexture, createRoadLineTexture, createZoneTexture } from './textures';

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
  [0.78, 0.02],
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

export default function Street({ layout }: { layout: Layout }) {
  const asphalt = useMemo(() => createAsphaltTexture(GROUND / 8), []);
  const roadLine = useMemo(() => createRoadLineTexture(), []);

  return (
    <>
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[GROUND, GROUND]} />
        <meshStandardMaterial map={asphalt} bumpMap={asphalt} bumpScale={1.5} roughness={0.92} />
      </mesh>
      <Paint texture={roadLine} x={0} z={layout.cup.z - 2.6} width={40} depth={0.9} />
      <Zone zone={layout.brains} color="#ece8dc" />
      <Zone zone={layout.shots} color="#ece8dc" />
      <Bucket {...layout.cup} />
    </>
  );
}
