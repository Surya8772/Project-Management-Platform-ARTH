import { useMemo, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { Html, OrbitControls } from "@react-three/drei";
import { useNavigate } from "react-router-dom";
import { Box } from "lucide-react";
import { CanvasErrorBoundary, isWebGLAvailable } from "../../utils/webgl";

const STATUS_LANES = {
  Todo: { x: -1.8, color: "#737373" },
  "In Progress": { x: 0, color: "#2563eb" },
  Completed: { x: 1.8, color: "#16a34a" },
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
          color={hovered ? "#171717" : color}
          roughness={0.42}
          metalness={0.05}
        />
      </mesh>

      {hovered && (
        <Html position={[0, height + 0.35, 0]} center distanceFactor={8}>
          <div className="pointer-events-none whitespace-nowrap rounded-lg border border-[#171717]/15 bg-white px-2.5 py-1.5 text-xs shadow-sm">
            <p className="font-medium text-[#171717] max-w-[180px] truncate">{task.title}</p>
            <p className="font-mono text-[11px] text-[#525252]">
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
    <div className="h-[240px] flex flex-col items-center justify-center rounded-xl border border-[#171717]/8 bg-[#fafafa] p-6 text-center">
      <Box size={18} strokeWidth={1.5} className="text-[#737373] mb-2" />
      <p className="text-sm font-medium text-[#171717]">Task workflow matrix</p>
      <p className="mt-1 text-xs text-[#737373]">
        {tasks.length} tasks organized across Todo, In Progress, and Completed
      </p>
    </div>
  );

  if (tasks.length === 0) {
    return (
      <div className="h-[220px] flex flex-col items-center justify-center rounded-xl border border-[#171717]/8 bg-[#fafafa] p-6 text-center">
        <Box size={18} strokeWidth={1.5} className="text-[#737373] mb-2" />
        <p className="text-sm font-medium text-[#171717]">No tasks to model</p>
        <p className="mt-1 text-xs text-[#737373]">
          Add tasks to inspect priority elevation across workflow lanes
        </p>
      </div>
    );
  }

  if (!webglSupported) return fallback;

  return (
    <div className="space-y-2.5">
      <div className="relative h-[260px] w-full overflow-hidden rounded-xl border border-[#171717]/8 bg-[#fafafa]">
        <CanvasErrorBoundary fallback={fallback}>
          <Canvas shadows camera={{ position: [0, 3.2, 4.8], fov: 42 }}>
            <color attach="background" args={["#fafafa"]} />
            <ambientLight intensity={0.78} />
            <directionalLight position={[4, 7, 4]} intensity={0.8} castShadow />
            <gridHelper args={[8, 12, "#d4d4d8", "#ececef"]} />

            {/* Three status lane bases */}
            {Object.entries(STATUS_LANES).map(([label, lane]) => (
              <mesh key={label} position={[lane.x, 0.02, 0]} receiveShadow>
                <boxGeometry args={[1.45, 0.04, 3.2]} />
                <meshStandardMaterial color="#ededf0" roughness={0.8} />
              </mesh>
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

        <div className="pointer-events-none absolute left-3 bottom-3 rounded-md border border-[#171717]/8 bg-white/95 px-2.5 py-1 text-xs text-[#525252]">
          Height = priority (Low / Medium / High) · click block to open task
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#525252]">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-sm bg-[#737373]" />
            <span>Todo lane (left)</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-sm bg-[#2563eb]" />
            <span>In Progress (center)</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-sm bg-[#16a34a]" />
            <span>Completed (right)</span>
          </span>
        </div>
        <span className="font-mono text-[#737373] tabular-nums">
          Showing {placedTasks.length} of {tasks.length}
        </span>
      </div>
    </div>
  );
}
