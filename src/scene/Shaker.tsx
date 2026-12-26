import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Color, DoubleSide, Vector3 } from 'three';
import type { Group, Mesh, MeshBasicMaterial, RingGeometry } from 'three';
import type { Grip } from './grip';
import type { Layout } from './layout';
import { holdPoint } from './layout';
import type { Table } from './table';

const SEGMENTS = 96;
const RING: [number, number, number, number, number, number] = [
  1.03, 1.1, SEGMENTS, 1, Math.PI / 2, -2 * Math.PI,
];
const STILL_RADIUS = 1.9;
const GENTLE = new Color('#ffd51f');
const HARD = new Color('#ff5a4a');

const VERTEX = `
  varying float edge;
  void main() {
    vec4 seen = modelViewMatrix * vec4(position, 1.0);
    edge = 1.0 - abs(dot(normalize(normalMatrix * normal), normalize(seen.xyz)));
    gl_Position = projectionMatrix * seen;
  }
`;
const FRAGMENT = `
  varying float edge;
  uniform vec3 tint;
  void main() {
    gl_FragColor = vec4(tint, 0.04 + 0.4 * pow(edge, 3.0));
    #include <colorspace_fragment>
  }
`;

const middle = new Vector3();
const offset = new Vector3();

interface ShakerProps {
  grip: Grip;
  table: Table;
  layout: Layout;
  still: boolean;
}

export default function Shaker({ grip, table, layout, still }: ShakerProps) {
  const group = useRef<Group>(null);
  const rings = useRef<Group>(null);
  const meter = useRef<Mesh<RingGeometry, MeshBasicMaterial>>(null);
  const uniforms = useMemo(() => ({ tint: { value: new Color('#dfeee6') } }), []);

  useFrame(({ camera }, delta) => {
    if (!group.current || !rings.current || !meter.current) return;
    group.current.visible = grip.held;
    if (!grip.held) {
      table.rest();
      return;
    }
    if (!still) table.shake(holdPoint(layout, grip.point), delta);
    if (table.ball) {
      const { center, radius } = table.ball;
      group.current.position.set(center.x, center.y, center.z);
      group.current.scale.setScalar(radius);
    } else {
      middle.set(0, 0, 0);
      table.dice.forEach(({ position: { x, y, z } }) => middle.add(offset.set(x, y, z)));
      group.current.position.copy(middle.divideScalar(table.dice.length));
      group.current.scale.setScalar(STILL_RADIUS);
    }
    rings.current.quaternion.copy(camera.quaternion);
    meter.current.geometry.setDrawRange(0, Math.round(SEGMENTS * grip.charge) * 6);
    meter.current.material.color.lerpColors(GENTLE, HARD, grip.charge);
  });

  return (
    <group ref={group} visible={false}>
      {!still && (
        <mesh renderOrder={1}>
          <sphereGeometry args={[1, 48, 32]} />
          <shaderMaterial
            uniforms={uniforms}
            vertexShader={VERTEX}
            fragmentShader={FRAGMENT}
            transparent
            depthWrite={false}
          />
        </mesh>
      )}
      <group ref={rings}>
        <mesh renderOrder={2}>
          <ringGeometry args={RING} />
          <meshBasicMaterial color="#0d100f" transparent opacity={0.45} side={DoubleSide} depthTest={false} />
        </mesh>
        <mesh ref={meter} renderOrder={3}>
          <ringGeometry args={RING} />
          <meshBasicMaterial transparent side={DoubleSide} depthTest={false} toneMapped={false} />
        </mesh>
      </group>
    </group>
  );
}
