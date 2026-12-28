"use client";

import { useEffect, useMemo } from "react";
import { useAnimations, useGLTF } from "@react-three/drei";
import { Mesh, MeshStandardMaterial } from "three";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";

export const CHARACTER_MODEL = "/models/character.glb";

const PALETTE: Record<string, { color: string; roughness: number; metalness: number }> = {
  M_Main: { color: "#d9c7ad", roughness: 0.45, metalness: 0.05 },
  M_Joints: { color: "#8a5a2b", roughness: 0.35, metalness: 0.4 },
};

export type CharacterPose = "Idle_Loop" | "Idle_Talking_Loop" | "Walk_Formal_Loop";

/** The owner character. Swap CHARACTER_MODEL to replace it with a personalised avatar. */
export function Character({ pose = "Idle_Loop" }: { pose?: CharacterPose }) {
  const { scene, animations } = useGLTF(CHARACTER_MODEL);

  const model = useMemo(() => {
    const copy = clone(scene);
    copy.traverse((node) => {
      if (node instanceof Mesh) {
        const source = node.material as MeshStandardMaterial;
        const style = PALETTE[source.name];
        if (style) node.material = new MeshStandardMaterial(style);
        node.frustumCulled = false;
      }
    });
    return copy;
  }, [scene]);

  const { actions } = useAnimations(animations, model);

  useEffect(() => {
    const action = actions[pose] ?? actions.Idle_Loop;
    action?.reset().fadeIn(0.5).play();
    return () => {
      action?.fadeOut(0.5);
    };
  }, [actions, pose]);

  return <primitive object={model} />;
}

useGLTF.preload(CHARACTER_MODEL);
