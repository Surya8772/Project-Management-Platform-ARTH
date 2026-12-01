import { useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { CanvasErrorBoundary, isWebGLAvailable } from "../../utils/webgl";

function ArchitecturalCluster() {
  const groupRef = useRef(null);

  useFrame((_, delta) => {
    if (groupRef.current) {
      groupRef.current.rotation.y += delta * 0.14;
    }
  });

  const blocks = [
    { pos: [-0.9, 0.45, -0.4], size: [0.55, 0.9, 0.55], color: "#d4d4d8" },
    { pos: [0, 0.75, 0], size: [0.65, 1.5, 0.65], color: "#2563eb" },
    { pos: [0.9, 0.55, 0.35], size: [0.55, 1.1, 0.55], color: "#171717" },
    { pos: [-0.35, 0.3, 0.8], size: [0.5, 0.6, 0.5], color: "#16a34a" },
    { pos: [0.5, 0.35, -0.75], size: [0.5, 0.7, 0.5], color: "#737373" },
  ];

  return (
    <group ref={groupRef} position={[0, -0.45, 0]}>
      <mesh position={[0, 0.03, 0]} receiveShadow>
        <boxGeometry args={[3.0, 0.06, 2.6]} />
        <meshStandardMaterial color="#e4e4e7" roughness={0.75} />
      </mesh>
      {blocks.map((b, idx) => (
        <mesh key={idx} position={b.pos} castShadow receiveShadow>
          <boxGeometry args={b.size} />
          <meshStandardMaterial color={b.color} roughness={0.45} metalness={0.05} />
        </mesh>
      ))}
    </group>
  );
}

export function AuthArchitectural3D() {
  const webglSupported = useMemo(() => isWebGLAvailable(), []);
  if (!webglSupported) return null;

  return (
    <div className="h-64 w-full rounded-xl border border-[#171717]/8 bg-[#fafafa] overflow-hidden">
      <CanvasErrorBoundary fallback={null}>
        <Canvas shadows camera={{ position: [3.2, 2.4, 3.6], fov: 38 }}>
          <color attach="background" args={["#fafafa"]} />
          <ambientLight intensity={0.8} />
          <directionalLight position={[4, 6, 4]} intensity={0.85} castShadow />
          <gridHelper args={[6, 10, "#d4d4d8", "#ececef"]} position={[0, -0.45, 0]} />
          <ArchitecturalCluster />
        </Canvas>
      </CanvasErrorBoundary>
    </div>
  );
}
