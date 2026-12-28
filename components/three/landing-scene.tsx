"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, Sparkles } from "@react-three/drei";
import { MathUtils, type Group } from "three";
import { Character, type CharacterPose } from "./character";
import { Garment, type GarmentKind } from "./garment";

const RAIL: { kind: GarmentKind; color: string }[] = [
  { kind: "coat", color: "#7a4b2a" },
  { kind: "tee", color: "#e8dcc6" },
  { kind: "trousers", color: "#2f3d5c" },
  { kind: "dress", color: "#9c3d3a" },
  { kind: "tee", color: "#4f6b4a" },
  { kind: "coat", color: "#3a3530" },
  { kind: "trousers", color: "#b08d5e" },
  { kind: "dress", color: "#5b4a7a" },
];

const FLOATING: { kind: GarmentKind; color: string; at: [number, number, number] }[] = [
  { kind: "coat", color: "#8a5a2b", at: [0.48, 1.62, -0.4] },
  { kind: "tee", color: "#e8dcc6", at: [-0.48, 1.62, -0.4] },
  { kind: "trousers", color: "#3d4f75", at: [0.56, 0.42, -0.4] },
];

type Input = { scroll: number; x: number; y: number };

function useInput() {
  const input = useRef<Input>({ scroll: 0, x: 0, y: 0 });
  useEffect(() => {
    const onScroll = () => {
      input.current.scroll = window.scrollY / window.innerHeight;
    };
    const onMove = (event: PointerEvent) => {
      input.current.x = (event.clientX / window.innerWidth) * 2 - 1;
      input.current.y = (event.clientY / window.innerHeight) * 2 - 1;
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pointermove", onMove);
    };
  }, []);
  return input;
}

/** Interpolates a value across the four landing sections. */
function track(scroll: number, stops: number[]) {
  const s = MathUtils.clamp(scroll, 0, stops.length - 1);
  const i = Math.min(Math.floor(s), stops.length - 2);
  return MathUtils.lerp(stops[i], stops[i + 1], MathUtils.smoothstep(s - i, 0, 1));
}

function Stage({ pose }: { pose: CharacterPose }) {
  const input = useInput();
  const { viewport, size } = useThree();
  const mobile = size.width < 768;
  const hero = useRef<Group>(null);
  const figure = useRef<Group>(null);
  const orbit = useRef<Group>(null);
  const rail = useRef<Group>(null);

  useFrame(({ clock }, delta) => {
    const { scroll, x, y } = input.current;
    const w = viewport.width;
    const h = viewport.height;
    const t = clock.elapsedTime;

    if (hero.current) {
      const targetX = mobile ? 0 : track(scroll, [w * 0.24, -w * 0.24, w * 0.28, 0]);
      const targetY = mobile ? track(scroll, [h * 0.02, -h * 0.08, -h * 0.08, -h * 0.06]) : track(scroll, [-h * 0.3, -h * 0.34, -h * 0.34, -h * 0.38]);
      const scale = (mobile ? h * 0.23 : h * 0.34) * track(scroll, [mobile ? 0.82 : 1, mobile ? 0.001 : 0.9, 0.95, mobile ? 0.85 : 0.72]);
      const g = hero.current;
      g.position.x = MathUtils.damp(g.position.x, targetX, 4, delta);
      g.position.y = MathUtils.damp(g.position.y, targetY, 4, delta);
      g.scale.setScalar(MathUtils.damp(g.scale.x, scale, 4, delta));
      g.rotation.x = MathUtils.damp(g.rotation.x, y * 0.04, 3, delta);
      g.rotation.y = MathUtils.damp(g.rotation.y, x * 0.12, 3, delta);
    }

    if (figure.current) {
      const turn = track(scroll, [-0.35, 0.5, Math.PI * 2 - 0.5, Math.PI * 2]);
      figure.current.rotation.y = MathUtils.damp(figure.current.rotation.y, turn + x * 0.35, 3, delta);
    }

    if (orbit.current) {
      const presence = Math.max(1 - MathUtils.clamp(scroll * 1.6, 0, 1), MathUtils.clamp((scroll - 2.4) * 1.6, 0, 1));
      const o = orbit.current;
      o.visible = presence > 0.01;
      o.children.forEach((child, i) => {
        const [fx, fy, fz] = FLOATING[i].at;
        child.position.set(fx, fy + Math.sin(t * 1.3 + i * 2) * 0.05, fz);
        child.rotation.y = Math.sin(t * 0.7 + i) * 0.5;
        child.rotation.z = Math.sin(t * 0.9 + i) * 0.1;
        child.scale.setScalar(Math.max(0.001, presence * 0.28));
      });
    }

    if (rail.current) {
      const presence = 1 - MathUtils.clamp(Math.abs(scroll - 1) * 1.3, 0, 1);
      const r = rail.current;
      r.visible = presence > 0.01;
      const radius = mobile ? w * 0.42 : Math.min(w * 0.2, 2.4);
      r.position.x = mobile ? 0 : w * 0.24;
      r.position.y = mobile ? h * 0.2 : -h * 0.14;
      r.rotation.y = t * 0.18 + scroll * 2;
      r.scale.setScalar(Math.max(0.001, presence));
      r.children.forEach((child, i) => {
        if (i === RAIL.length) {
          child.scale.setScalar(radius);
          child.position.y = mobile ? 0.5 : 0.65;
          return;
        }
        const angle = (i / RAIL.length) * Math.PI * 2;
        child.position.set(Math.cos(angle) * radius, 0, Math.sin(angle) * radius);
        child.rotation.y = -angle + Math.PI / 2;
        child.rotation.z = Math.sin(t * 1.2 + i) * 0.05;
        child.scale.setScalar(mobile ? 0.65 : 0.85);
      });
    }
  });

  return (
    <>
      <group ref={hero} position={[mobile ? 0 : viewport.width * 0.22, mobile ? 0 : -viewport.height * 0.36, 0]} scale={0.001}>
        <group ref={figure}>
          <Character pose={pose} />
        </group>
        <Podium />
        <group ref={orbit}>
          {FLOATING.map(({ kind, color }) => (
            <group key={kind}>
              <Garment kind={kind} color={color} />
            </group>
          ))}
        </group>
        <ContactShadows position={[0, 0.005, 0]} opacity={0.6} scale={1.2} blur={2.4} far={2} resolution={256} />
      </group>
      <group ref={rail} visible={false}>
        {RAIL.map((garment, i) => (
          <group key={i}>
            <Garment {...garment} />
          </group>
        ))}
        <group>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[1, 0.008, 8, 96]} />
            <meshStandardMaterial color="#c9a46a" metalness={0.6} roughness={0.3} />
          </mesh>
        </group>
      </group>
    </>
  );
}

function Podium() {
  const gold = <meshStandardMaterial color="#e0a458" emissive="#e0a458" emissiveIntensity={0.45} metalness={0.6} roughness={0.3} />;
  return (
    <group>
      <mesh position={[0, -0.05, 0]}>
        <cylinderGeometry args={[0.55, 0.6, 0.1, 64]} />
        <meshStandardMaterial color="#2a231c" roughness={0.5} metalness={0.2} />
      </mesh>
      <mesh position={[0, 0, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.55, 0.008, 8, 96]} />
        {gold}
      </mesh>
      <group position={[0, 0, -0.5]}>
        <mesh position={[0, 1.4, 0]}>
          <torusGeometry args={[0.6, 0.01, 8, 64, Math.PI]} />
          {gold}
        </mesh>
        {[-0.6, 0.6].map((x) => (
          <mesh key={x} position={[x, 0.65, 0]}>
            <cylinderGeometry args={[0.01, 0.01, 1.5, 8]} />
            {gold}
          </mesh>
        ))}
        <mesh position={[0, 1.4, -0.02]}>
          <circleGeometry args={[0.59, 64, 0, Math.PI]} />
          <meshBasicMaterial color="#e0a458" transparent opacity={0.07} depthWrite={false} />
        </mesh>
        <mesh position={[0, 0.65, -0.02]}>
          <planeGeometry args={[1.18, 1.5]} />
          <meshBasicMaterial color="#e0a458" transparent opacity={0.07} depthWrite={false} />
        </mesh>
      </group>
    </group>
  );
}

function Lighting() {
  return (
    <>
      <ambientLight intensity={0.35} />
      <pointLight position={[0, -2, 3]} intensity={4} color="#c46a3a" distance={10} />
      <directionalLight position={[3, 5, 4]} intensity={2.2} color="#ffe2b8" />
      <directionalLight position={[-4, 2, -3]} intensity={1.6} color="#e0a458" />
      <Environment resolution={128} frames={1}>
        <Lightformer form="rect" intensity={2} position={[0, 4, 2]} scale={[6, 2, 1]} rotation-x={Math.PI / 2} />
        <Lightformer form="rect" intensity={1.5} color="#e0a458" position={[-4, 1, 0]} scale={[2, 6, 1]} rotation-y={Math.PI / 2} />
        <Lightformer form="rect" intensity={1} position={[4, 1, 1]} scale={[2, 6, 1]} rotation-y={-Math.PI / 2} />
      </Environment>
    </>
  );
}

export default function LandingScene() {
  const [visible, setVisible] = useState(true);
  const [pose, setPose] = useState<CharacterPose>("Idle_Loop");
  const wrapper = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = wrapper.current;
    if (!node) return;
    let onScreen = true;
    const update = () => setVisible(onScreen && document.visibilityState === "visible");
    const observer = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      update();
    });
    observer.observe(node);
    document.addEventListener("visibilitychange", update);

    const onScroll = () => {
      const section = Math.round(window.scrollY / window.innerHeight);
      setPose(section === 1 ? "Walk_Formal_Loop" : section === 2 ? "Idle_Talking_Loop" : "Idle_Loop");
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", update);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  return (
    <div ref={wrapper} className="absolute inset-0">
      <Canvas
        frameloop={visible ? "always" : "never"}
        dpr={[1, 1.75]}
        camera={{ position: [0, 0, 8], fov: 40 }}
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      >
        <Lighting />
        <Sparkles count={70} scale={[12, 7, 5]} size={2} speed={0.3} opacity={0.6} color="#e0a458" />
        <Suspense fallback={null}>
          <Stage pose={pose} />
        </Suspense>
      </Canvas>
    </div>
  );
}
