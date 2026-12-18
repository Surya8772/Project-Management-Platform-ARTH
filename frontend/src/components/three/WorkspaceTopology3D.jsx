import { useMemo, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { Html, OrbitControls } from "@react-three/drei";
import { useNavigate } from "react-router-dom";
import { Box } from "lucide-react";
import { CanvasErrorBoundary, isWebGLAvailable } from "../../utils/webgl";

function ProjectColumn({ project, position, onHover, onClick }) {
  const [hovered, setHovered] = useState(false);

  const todoH = Math.max(0.08, project.todo * 0.28);
  const progressH = Math.max(0.08, project.inProgress * 0.28);
  const doneH = Math.max(0.08, project.completed * 0.28);

  const hasTodo = project.todo > 0;
  const hasProgress = project.inProgress > 0;
  const hasDone = project.completed > 0;

  let cursorY = 0.08;
  const segments = [];

  if (hasDone) {
    segments.push({ key: "done", y: cursorY + doneH / 2, h: doneH, color: "#334155" });
    cursorY += doneH + 0.03;
  }
  if (hasProgress) {
    segments.push({ key: "prog", y: cursorY + progressH / 2, h: progressH, color: "#1d4ed8" });
    cursorY += progressH + 0.03;
  }
  if (hasTodo) {
    segments.push({ key: "todo", y: cursorY + todoH / 2, h: todoH, color: "#94a3b8" });
  }

  return (
    <group
      position={position}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        document.body.style.cursor = "pointer";
        onHover(project);
      }}
      onPointerOut={() => {
        setHovered(false);
        document.body.style.cursor = "auto";
        onHover(null);
      }}
      onClick={(e) => {
        e.stopPropagation();
        onClick(project.id);
      }}
    >
      {/* Base plinth */}
      <mesh position={[0, 0.04, 0]} receiveShadow castShadow>
        <boxGeometry args={[0.95, 0.08, 0.95]} />
        <meshStandardMaterial color={hovered ? "#111827" : "#e2e8f0"} roughness={0.6} />
      </mesh>

      {segments.length === 0 ? (
        <mesh position={[0, 0.16, 0]} castShadow>
          <boxGeometry args={[0.62, 0.14, 0.62]} />
          <meshStandardMaterial color="#cbd5e1" roughness={0.5} />
        </mesh>
      ) : (
        segments.map((seg) => (
          <mesh key={seg.key} position={[0, seg.y, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.64, seg.h, 0.64]} />
            <meshStandardMaterial color={seg.color} roughness={0.45} metalness={0.05} />
          </mesh>
        ))
      )}

      {hovered && (
        <Html position={[0, cursorY + 0.45, 0]} center distanceFactor={8}>
          <div className="pointer-events-none whitespace-nowrap rounded-lg border border-[#111827]/15 bg-white px-3 py-2 text-xs shadow-[0_8px_24px_rgba(17,24,39,0.06)]">
            <p className="font-medium text-[#111827]">{project.name}</p>
            <p className="font-mono text-xs text-[#4b5565] tabular-nums">
              {project.todo} todo · {project.inProgress} active · {project.completed} done
            </p>
          </div>
        </Html>
      )}
    </group>
  );
}

export function WorkspaceTopology3D({ projects = [], tasks = [] }) {
  const navigate = useNavigate();
  const [hoveredProject, setHoveredProject] = useState(null);
  const webglSupported = useMemo(() => isWebGLAvailable(), []);

  const projectNodes = useMemo(() => {
    const slice = projects.slice(0, 8);
    const byProject = new Map();
    for (const p of slice) {
      byProject.set(p.id, {
        id: p.id,
        name: p.name,
        total: p.task_count ?? 0,
        todo: 0,
        inProgress: 0,
        completed: 0,
      });
    }
    for (const t of tasks) {
      const node = byProject.get(t.project_id);
      if (!node) continue;
      if (t.status === "Todo") node.todo += 1;
      else if (t.status === "In Progress") node.inProgress += 1;
      else if (t.status === "Completed") node.completed += 1;
    }
    return Array.from(byProject.values());
  }, [projects, tasks]);

  const fallbackView = (
    <div className="h-72 flex flex-col justify-center items-center rounded-xl border border-[#111827]/8 bg-[#f5f7fa] p-6 text-center">
      <Box size={16} strokeWidth={1.5} className="text-[#6b7487] mb-2" />
      <p className="text-sm font-medium text-[#111827]">Workspace spatial summary</p>
      <p className="mt-1 text-xs text-[#6b7487]">
        {projectNodes.length} visible projects indexed across task states
      </p>
    </div>
  );

  if (projectNodes.length === 0) {
    return (
      <div className="h-72 flex flex-col justify-center items-center rounded-xl border border-[#111827]/8 bg-[#f5f7fa] p-6 text-center">
        <Box size={16} strokeWidth={1.5} className="text-[#6b7487] mb-2" />
        <p className="text-sm font-medium text-[#111827]">No project geometry yet</p>
        <p className="mt-1 text-xs text-[#6b7487]">
          Create a project to visualize task distribution in 3D
        </p>
      </div>
    );
  }

  if (!webglSupported) {
    return fallbackView;
  }

  const cols = Math.min(4, projectNodes.length);
  const rows = Math.ceil(projectNodes.length / 4);

  return (
    <div className="space-y-3">
      <div className="relative h-72 w-full overflow-hidden rounded-xl border border-[#111827]/8 bg-[#f5f7fa]">
        <CanvasErrorBoundary fallback={fallbackView}>
          <Canvas shadows camera={{ position: [3.6, 3.2, 4.4], fov: 42 }}>
            <color attach="background" args={["#f5f7fa"]} />
            <ambientLight intensity={0.75} />
            <directionalLight
              position={[5, 8, 5]}
              intensity={0.85}
              castShadow
              shadow-mapSize={[1024, 1024]}
            />
            <gridHelper args={[10, 10, "#cbd5e1", "#e5eaf2"]} position={[0, 0, 0]} />

            {projectNodes.map((node, idx) => {
              const col = idx % cols;
              const row = Math.floor(idx / 4);
              const x = (col - (cols - 1) / 2) * 1.4;
              const z = (row - (rows - 1) / 2) * 1.4;
              return (
                <ProjectColumn
                  key={node.id}
                  project={node}
                  position={[x, 0, z]}
                  onHover={setHoveredProject}
                  onClick={(id) => navigate(`/projects/${id}`)}
                />
              );
            })}

            <OrbitControls
              enablePan={false}
              minDistance={3}
              maxDistance={9}
              maxPolarAngle={Math.PI / 2.2}
            />
          </Canvas>
        </CanvasErrorBoundary>

        <div className="pointer-events-none absolute left-3 bottom-3 rounded-md border border-[#111827]/8 bg-white/95 px-3 py-1 text-xs text-[#4b5565]">
          {hoveredProject
            ? `${hoveredProject.name} — click column to open`
            : "Drag to orbit · click a project column to inspect"}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-4 text-xs text-[#4b5565]">
        <span className="inline-flex items-center gap-2">
          <span className="h-2 w-2 rounded-sm bg-[#94a3b8]" />
          <span>Todo</span>
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="h-2 w-2 rounded-sm bg-[#1d4ed8]" />
          <span>In Progress</span>
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="h-2 w-2 rounded-sm bg-[#16a34a]" />
          <span>Completed</span>
        </span>
      </div>
    </div>
  );
}
