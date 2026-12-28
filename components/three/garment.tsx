"use client";

import { useEffect, useMemo } from "react";
import { ExtrudeGeometry, Shape } from "three";

export type GarmentKind = "tee" | "trousers" | "coat" | "dress";

const OUTLINES: Record<GarmentKind, [number, number][]> = {
  tee: [
    [-0.12, 0.5], [-0.3, 0.44], [-0.52, 0.2], [-0.4, 0.08], [-0.28, 0.2], [-0.28, -0.5],
    [0.28, -0.5], [0.28, 0.2], [0.4, 0.08], [0.52, 0.2], [0.3, 0.44], [0.12, 0.5], [0, 0.4],
  ],
  trousers: [
    [-0.26, 0.5], [-0.32, -0.6], [-0.08, -0.6], [0, 0.05], [0.08, -0.6], [0.32, -0.6], [0.26, 0.5],
  ],
  coat: [
    [-0.14, 0.55], [-0.34, 0.46], [-0.5, -0.2], [-0.36, -0.24], [-0.28, 0.12], [-0.32, -0.62],
    [0.32, -0.62], [0.28, 0.12], [0.36, -0.24], [0.5, -0.2], [0.34, 0.46], [0.14, 0.55], [0, 0.2],
  ],
  dress: [
    [-0.14, 0.55], [-0.22, 0.4], [-0.16, 0.12], [-0.42, -0.6], [0.42, -0.6], [0.16, 0.12], [0.22, 0.4],
    [0.14, 0.55], [0, 0.42],
  ],
};

export function Garment({ kind, color }: { kind: GarmentKind; color: string }) {
  const geometry = useMemo(() => {
    const shape = new Shape();
    OUTLINES[kind].forEach(([x, y], i) => (i === 0 ? shape.moveTo(x, y) : shape.lineTo(x, y)));
    shape.closePath();
    const geo = new ExtrudeGeometry(shape, {
      depth: 0.06,
      bevelEnabled: true,
      bevelSize: 0.03,
      bevelThickness: 0.03,
      bevelSegments: 3,
    });
    geo.center();
    return geo;
  }, [kind]);

  useEffect(() => () => geometry.dispose(), [geometry]);

  return (
    <group>
      <mesh geometry={geometry}>
        <meshStandardMaterial color={color} roughness={0.8} />
      </mesh>
      <mesh position={[0, 0.5, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.012, 0.012, 0.5, 8]} />
        <meshStandardMaterial color="#c9a46a" metalness={0.6} roughness={0.3} />
      </mesh>
      <mesh position={[0, 0.6, 0]}>
        <cylinderGeometry args={[0.01, 0.01, 0.2, 8]} />
        <meshStandardMaterial color="#c9a46a" metalness={0.6} roughness={0.3} />
      </mesh>
      <mesh position={[0, 0.74, 0]}>
        <torusGeometry args={[0.05, 0.01, 8, 20, Math.PI * 1.4]} />
        <meshStandardMaterial color="#c9a46a" metalness={0.6} roughness={0.3} />
      </mesh>
    </group>
  );
}
