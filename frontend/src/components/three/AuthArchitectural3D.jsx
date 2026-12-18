import { useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Html, OrbitControls } from "@react-three/drei";
import { CanvasErrorBoundary, isWebGLAvailable } from "../../utils/webgl";

const POLICY_PILLARS = [
  {
    key: "ownership",
    label: "Ownership",
    rule: "project:update · project:delete",
    x: -1.15,
    height: 1.05,
    color: "#111827",
  },
  {
    key: "membership",
    label: "Membership",
    rule: "project:view · task:create",
    x: 0,
    height: 1.4,
    color: "#1d4ed8",
  },
  {
    key: "completion",
    label: "Completion",
    rule: "task:complete · assignee + details",
    x: 1.15,
    height: 0.85,
    color: "#334155",
  },
];

function PolicyPillar({ pillar, onHover }) {
  const [hovered, setHovered] = useState(false);

  return (
    <group
      position={[pillar.x, 0.06, 0]}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        document.body.style.cursor = "pointer";
        onHover(pillar);
      }}
      onPointerOut={() => {
        setHovered(false);
        document.body.style.cursor = "auto";
        onHover(null);
      }}
    >
      {/* Plinth */}
      <mesh position={[0, 0.04, 0]} receiveShadow castShadow>
        <boxGeometry args={[0.82, 0.08, 0.92]} />
        <meshStandardMaterial color={hovered ? "#111827" : "#cbd5e1"} roughness={0.65} />
      </mesh>
      {/* Policy column */}
      <mesh position={[0, pillar.height / 2 + 0.08, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.56, pillar.height, 0.56]} />
        <meshStandardMaterial color={pillar.color} roughness={0.42} metalness={0.05} />
      </mesh>
      {/* Drafting cap */}
      <mesh position={[0, pillar.height + 0.11, 0]} castShadow>
        <boxGeometry args={[0.62, 0.06, 0.62]} />
        <meshStandardMaterial color={hovered ? "#1d4ed8" : "#94a3b8"} roughness={0.4} />
      </mesh>

      {hovered && (
        <Html position={[0, pillar.height + 0.48, 0]} center distanceFactor={8}>
          <div className="pointer-events-none whitespace-nowrap rounded-lg border border-[#111827]/15 bg-white px-3 py-2 text-xs shadow-[0_8px_24px_rgba(17,24,39,0.06)]">
            <p className="font-medium text-[#111827]">{pillar.label}</p>
            <p className="font-mono text-xs text-[#4b5565]">{pillar.rule}</p>
          </div>
        </Html>
      )}
    </group>
  );
}

function ArchitecturalCluster({ onHover }) {
  const groupRef = useRef(null);

  useFrame((_, delta) => {
    if (groupRef.current) {
      groupRef.current.rotation.y += delta * 0.14;
    }
  });

  return (
    <group ref={groupRef} position={[0, -0.5, 0]}>
      <mesh position={[0, 0.03, 0]} receiveShadow>
        <boxGeometry args={[3.4, 0.06, 1.55]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.78} />
      </mesh>
      {POLICY_PILLARS.map((pillar) => (
        <PolicyPillar key={pillar.key} pillar={pillar} onHover={onHover} />
      ))}
    </group>
  );
}

export function AuthArchitectural3D() {
  const [hoveredPillar, setHoveredPillar] = useState(null);
  const webglSupported = useMemo(() => isWebGLAvailable(), []);
  if (!webglSupported) return null;

  return (
    <div className="relative h-72 w-full rounded-xl border border-[#111827]/8 bg-[#f5f7fa] overflow-hidden">
      <CanvasErrorBoundary fallback={null}>
        <Canvas shadows camera={{ position: [2.8, 2.3, 3.9], fov: 38 }}>
          <color attach="background" args={["#f5f7fa"]} />
          <ambientLight intensity={0.8} />
          <directionalLight
            position={[4, 6, 4]}
            intensity={0.85}
            castShadow
            shadow-mapSize={[1024, 1024]}
          />
          <gridHelper args={[6, 10, "#cbd5e1", "#e5eaf2"]} position={[0, -0.5, 0]} />
          <ArchitecturalCluster onHover={setHoveredPillar} />
          <OrbitControls
            enablePan={false}
            enableZoom={false}
            minPolarAngle={Math.PI / 5}
            maxPolarAngle={Math.PI / 2.2}
          />
        </Canvas>
      </CanvasErrorBoundary>

      <div className="pointer-events-none absolute left-3 bottom-3 rounded-md border border-[#111827]/8 bg-white/95 px-3 py-1 text-xs text-[#4b5565]">
        {hoveredPillar
          ? `${hoveredPillar.label} — ${hoveredPillar.rule}`
          : "Hover a policy pillar · drag to inspect PBAC gates"}
      </div>
    </div>
  );
}
