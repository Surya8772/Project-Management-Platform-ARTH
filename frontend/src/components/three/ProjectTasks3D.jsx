import { useMemo, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { Html, OrbitControls } from "@react-three/drei";
import { useNavigate } from "react-router-dom";
import { Box } from "lucide-react";
import { CanvasErrorBoundary, isWebGLAvailable } from "../../utils/webgl";

const STATUS_LANES = {
  Todo: { x: -1.8, color: "#94a3b8" },
  "In Progress": { x: 0, color: "#1d4ed8" },
  Completed: { x: 1.8, color: "#334155" },
};

const PRIORITY_HEIGHT = {
  Low: 0.45,
  Medium: 0.85,
  High: 1.35,
};

function TaskBlock({ task, position, color, onSelect }) {
  const [hovered, setHovered] = useState(false);
  const height = PRIORITY_HEIGHT[task.priority] || 0.8;

  return (
    <group
      position={position}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        setHovered(false);
        document.body.style.cursor = "auto";
      }}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(task.id);
      }}
    >
      <mesh position={[0, height / 2 + 0.04, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.42, height, 0.42]} />
        <meshStandardMaterial
          color={hovered ? "#111827" : color}
          roughness={0.42}
          metalness={0.05}
        />
      </mesh>

      {hovered && (
        <Html position={[0, height + 0.35, 0]} center distanceFactor={8}>
          <div className="pointer-events-none whitespace-nowrap rounded-lg border border-[#111827]/15 bg-white px-3 py-2 text-xs shadow-[0_8px_24px_rgba(17,24,39,0.06)]">
            <p className="font-medium text-[#111827] max-w-[180px] truncate">{task.title}</p>
            <p className="font-mono text-xs text-[#4b5565]">
              {task.priority} · {task.assignee ? task.assignee.name : "Unassigned"}
            </p>
          </div>
        </Html>
      )}
    </group>
  );
}

export function ProjectTasks3D({ tasks = [] }) {
  const navigate = useNavigate();
  const webglSupported = useMemo(() => isWebGLAvailable(), []);

  const placedTasks = useMemo(() => {
    const counters = { Todo: 0, "In Progress": 0, Completed: 0 };
    return tasks.slice(0, 18).map((task) => {
      const lane = STATUS_LANES[task.status] || STATUS_LANES.Todo;
      const indexInLane = counters[task.status] || 0;
      counters[task.status] = indexInLane + 1;
      const colOffset = (indexInLane % 2 === 0 ? -0.32 : 0.32);
      const rowZ = Math.floor(indexInLane / 2) * 0.72 - 0.9;
      return {
        task,
        position: [lane.x + colOffset, 0, rowZ],
        color: lane.color,
      };
    });
  }, [tasks]);

  const fallback = (
    <div className="h-72 flex flex-col items-center justify-center rounded-xl border border-[#111827]/8 bg-[#f5f7fa] p-6 text-center">
      <Box size={16} strokeWidth={1.5} className="text-[#6b7487] mb-2" />
      <p className="text-sm font-medium text-[#111827]">Task workflow matrix</p>
      <p className="mt-1 text-xs text-[#6b7487]">
        {tasks.length} tasks organized across Todo, In Progress, and Completed
      </p>
    </div>
  );

  if (tasks.length === 0) {
    return (
      <div className="h-72 flex flex-col items-center justify-center rounded-xl border border-[#111827]/8 bg-[#f5f7fa] p-6 text-center">
        <Box size={16} strokeWidth={1.5} className="text-[#6b7487] mb-2" />
        <p className="text-sm font-medium text-[#111827]">No tasks to model</p>
        <p className="mt-1 text-xs text-[#6b7487]">
          Add tasks to inspect priority elevation across workflow lanes
        </p>
      </div>
    );
  }

  if (!webglSupported) return fallback;

  return (
    <div className="space-y-3">
      <div className="relative h-72 w-full overflow-hidden rounded-xl border border-[#111827]/8 bg-[#f5f7fa]">
        <CanvasErrorBoundary fallback={fallback}>
          <Canvas shadows camera={{ position: [0, 3.2, 4.8], fov: 42 }}>
            <color attach="background" args={["#f5f7fa"]} />
            <ambientLight intensity={0.78} />
            <directionalLight
              position={[4, 7, 4]}
              intensity={0.8}
              castShadow
              shadow-mapSize={[1024, 1024]}
            />
            <gridHelper args={[8, 12, "#cbd5e1", "#e5eaf2"]} />

            {/* Three status lane bases with front status ticks */}
            {Object.entries(STATUS_LANES).map(([label, lane]) => (
              <group key={label} position={[lane.x, 0, 0]}>
                <mesh position={[0, 0.02, 0]} receiveShadow>
                  <boxGeometry args={[1.45, 0.04, 3.2]} />
                  <meshStandardMaterial color="#e8ecf2" roughness={0.8} />
                </mesh>
                <mesh position={[0, 0.045, 1.56]}>
                  <boxGeometry args={[1.45, 0.015, 0.08]} />
                  <meshStandardMaterial color={lane.color} roughness={0.5} />
                </mesh>
              </group>
            ))}

            {placedTasks.map(({ task, position, color }) => (
              <TaskBlock
                key={task.id}
                task={task}
                position={position}
                color={color}
                onSelect={(id) => navigate(`/tasks/${id}`)}
              />
            ))}

            <OrbitControls
              enablePan={false}
              minDistance={3}
              maxDistance={8}
              maxPolarAngle={Math.PI / 2.2}
            />
          </Canvas>
        </CanvasErrorBoundary>

        <div className="pointer-events-none absolute left-3 bottom-3 rounded-md border border-[#111827]/8 bg-white/95 px-3 py-1 text-xs text-[#4b5565]">
          Height = priority (Low / Medium / High) · click block to open task
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#4b5565]">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-2">
            <span className="h-2 w-2 rounded-sm bg-[#94a3b8]" />
            <span>Todo lane (left)</span>
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="h-2 w-2 rounded-sm bg-[#1d4ed8]" />
            <span>In Progress (center)</span>
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="h-2 w-2 rounded-sm bg-[#16a34a]" />
            <span>Completed (right)</span>
          </span>
        </div>
        <span className="font-mono text-[#6b7487] tabular-nums">
          Showing {placedTasks.length} of {tasks.length}
        </span>
      </div>
    </div>
  );
}
