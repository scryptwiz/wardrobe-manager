"use client";

import { Suspense, useEffect, useRef, useState, type RefObject } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { ContactShadows, RoundedBox, useTexture } from "@react-three/drei";
import { MathUtils, SRGBColorSpace, type Group, type Texture } from "three";

export type TurntableControl = { target: number; dragging: boolean };

function fit(texture: Texture, maxW: number, maxH: number): [number, number] {
  const image = texture.image as { width: number; height: number };
  const ratio = image.width / image.height;
  return ratio > maxW / maxH ? [maxW, maxW / ratio] : [maxH * ratio, maxH];
}

function Slab({ front, back, control }: { front: string; back: string; control: RefObject<TurntableControl> }) {
  const [frontMap, backMap] = useTexture([front, back], (textures) => {
    (Array.isArray(textures) ? textures : [textures]).forEach((t) => {
      t.colorSpace = SRGBColorSpace;
      t.anisotropy = 4;
    });
  });
  const group = useRef<Group>(null);
  const [fw, fh] = fit(frontMap, 2.1, 2.8);
  const [bw, bh] = fit(backMap, 2.1, 2.8);
  const w = Math.max(fw, bw) + 0.12;
  const h = Math.max(fh, bh) + 0.12;

  useFrame(({ clock }, delta) => {
    const c = control.current;
    const g = group.current;
    if (!g) return;
    g.rotation.y = MathUtils.damp(g.rotation.y, c.target, c.dragging ? 20 : 6, delta);
    g.position.y = Math.sin(clock.elapsedTime * 1.2) * 0.04;
  });

  return (
    <group ref={group}>
      <RoundedBox args={[w, h, 0.08]} radius={0.04} smoothness={4}>
        <meshStandardMaterial color="#2a241e" roughness={0.5} metalness={0.2} />
      </RoundedBox>
      <mesh position={[0, 0, 0.042]}>
        <planeGeometry args={[fw, fh]} />
        <meshBasicMaterial map={frontMap} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0, -0.042]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[bw, bh]} />
        <meshBasicMaterial map={backMap} toneMapped={false} />
      </mesh>
    </group>
  );
}

export default function TurntableScene({
  front,
  back,
  control,
}: {
  front: string;
  back: string;
  control: RefObject<TurntableControl>;
}) {
  const wrapper = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const node = wrapper.current;
    if (!node) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={wrapper} className="absolute inset-0">
      <Canvas frameloop={visible ? "always" : "never"} dpr={[1, 1.75]} camera={{ position: [0, -0.1, 6.2], fov: 40 }}>
        <ambientLight intensity={0.6} />
        <directionalLight position={[2, 4, 3]} intensity={2} color="#ffe2b8" />
        <pointLight position={[-3, 1, -2]} intensity={8} color="#e0a458" />
        <Suspense fallback={null}>
          <Slab front={front} back={back} control={control} />
        </Suspense>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.7, 0]}>
          <circleGeometry args={[1.25, 64]} />
          <meshStandardMaterial color="#19191b" roughness={0.6} />
        </mesh>
        <ContactShadows position={[0, -1.69, 0]} opacity={0.5} scale={4} blur={2} far={3} resolution={256} />
      </Canvas>
    </div>
  );
}
