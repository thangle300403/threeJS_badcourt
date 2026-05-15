import { useEffect, useMemo, useState } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";

const COURT_SCALE = 0.72;
const RUG_WIDTH = 6.1 * COURT_SCALE;
const RUG_HEIGHT = 1;
const RUG_DEPTH = 13.4 * COURT_SCALE;
const LINE_WIDTH = 0.04 * COURT_SCALE;
const TOP_SURFACE_Y = RUG_HEIGHT + 0.001;
const HALF_WIDTH = RUG_WIDTH / 2;
const HALF_DEPTH = RUG_DEPTH / 2;
const SHORT_SERVICE_DISTANCE = 1.98 * COURT_SCALE;
const DOUBLES_LONG_SERVICE_OFFSET = 0.76 * COURT_SCALE;
const SINGLES_WIDTH = 5.18 * COURT_SCALE;
const SINGLES_SIDELINE_X = SINGLES_WIDTH / 2;
const NET_HEIGHT = 1.55;
const NET_THICKNESS = 0.03;
const PLAYER_HEIGHT = 1.75;
const PLAYER_RADIUS = 0.25;
const PLAYER_START_POSITIONS = [
  [-1.25 * COURT_SCALE, 2.8 * COURT_SCALE],
  [1.25 * COURT_SCALE, 2.8 * COURT_SCALE],
  [-1.25 * COURT_SCALE, -2.8 * COURT_SCALE],
  [1.25 * COURT_SCALE, -2.8 * COURT_SCALE],
];
const PORTRAIT_CAMERA = {
  position: [0, 10, 12],
  fov: 50,
};
const PHONE_LANDSCAPE_CAMERA = {
  position: [0, 7, 8],
  fov: 42,
};

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function ResponsiveCamera() {
  const { camera, size } = useThree();

  useEffect(() => {
    const isPhoneLandscape =
      size.width > size.height && size.width <= 950 && size.height <= 500;
    const nextCamera = isPhoneLandscape
      ? PHONE_LANDSCAPE_CAMERA
      : PORTRAIT_CAMERA;

    camera.position.set(...nextCamera.position);
    camera.fov = nextCamera.fov;
    camera.updateProjectionMatrix();
  }, [camera, size.width, size.height]);

  return null;
}

function CourtLine({ position, size }) {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={position}>
      <planeGeometry args={size} />
      <meshStandardMaterial color="white" />
    </mesh>
  );
}

function Net() {
  return (
    <group>
      <mesh position={[0, RUG_HEIGHT + NET_HEIGHT / 2, 0]}>
        <boxGeometry args={[RUG_WIDTH, NET_HEIGHT, NET_THICKNESS]} />
        <meshStandardMaterial color="#111111" transparent opacity={0.35} />
      </mesh>

      <mesh position={[0, RUG_HEIGHT + NET_HEIGHT, 0]}>
        <boxGeometry args={[RUG_WIDTH, LINE_WIDTH, NET_THICKNESS * 1.5]} />
        <meshStandardMaterial color="white" />
      </mesh>

      <mesh position={[-HALF_WIDTH, RUG_HEIGHT + NET_HEIGHT / 2, 0]}>
        <boxGeometry args={[0.08, NET_HEIGHT, 0.08]} />
        <meshStandardMaterial color="#222222" />
      </mesh>

      <mesh position={[HALF_WIDTH, RUG_HEIGHT + NET_HEIGHT / 2, 0]}>
        <boxGeometry args={[0.08, NET_HEIGHT, 0.08]} />
        <meshStandardMaterial color="#222222" />
      </mesh>
    </group>
  );
}

function Player({ position, color, onPointerDown, onPointerMove, onPointerUp }) {
  return (
    <mesh
      position={[
        position[0],
        RUG_HEIGHT + PLAYER_HEIGHT / 2,
        position[1],
      ]}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onLostPointerCapture={onPointerUp}
    >
      <cylinderGeometry args={[PLAYER_RADIUS, PLAYER_RADIUS, PLAYER_HEIGHT, 32]} />
      <meshStandardMaterial color={color} />
    </mesh>
  );
}

function Players({ canMovePlayers, onDraggingChange }) {
  const dragPlane = useMemo(
    () => new THREE.Plane(new THREE.Vector3(0, 1, 0), -RUG_HEIGHT),
    [],
  );
  const dragPoint = useMemo(() => new THREE.Vector3(), []);
  const [activePlayer, setActivePlayer] = useState(null);
  const [players, setPlayers] = useState(PLAYER_START_POSITIONS);

  function movePlayer(index, event) {
    event.ray.intersectPlane(dragPlane, dragPoint);

    const isTopSidePlayer = index < 2;
    const minZ = isTopSidePlayer ? PLAYER_RADIUS : -HALF_DEPTH + PLAYER_RADIUS;
    const maxZ = isTopSidePlayer ? HALF_DEPTH - PLAYER_RADIUS : -PLAYER_RADIUS;
    const nextX = clamp(
      dragPoint.x,
      -HALF_WIDTH + PLAYER_RADIUS,
      HALF_WIDTH - PLAYER_RADIUS,
    );
    const nextZ = clamp(dragPoint.z, minZ, maxZ);

    setPlayers((currentPlayers) =>
      currentPlayers.map((player, playerIndex) =>
        playerIndex === index ? [nextX, nextZ] : player,
      ),
    );
  }

  function handlePointerDown(index, event) {
    event.stopPropagation();

    if (!canMovePlayers) {
      return;
    }

    event.target.setPointerCapture(event.pointerId);
    setActivePlayer(index);
    onDraggingChange(true);
    movePlayer(index, event);
  }

  function handlePointerMove(index, event) {
    if (activePlayer !== index) {
      return;
    }

    event.stopPropagation();
    movePlayer(index, event);
  }

  function handlePointerUp(event) {
    event.stopPropagation();
    event.target.releasePointerCapture(event.pointerId);
    setActivePlayer(null);
    onDraggingChange(false);
  }

  return players.map((position, index) => (
    <Player
      key={index}
      position={position}
      color={index < 2 ? "#d94848" : "#2f72d6"}
      onPointerDown={(event) => handlePointerDown(index, event)}
      onPointerMove={(event) => handlePointerMove(index, event)}
      onPointerUp={handlePointerUp}
    />
  ));
}

function BadmintonCourt() {
  const lineY = TOP_SURFACE_Y;
  const shortServiceZ = SHORT_SERVICE_DISTANCE;
  const doublesLongServiceZ = HALF_DEPTH - DOUBLES_LONG_SERVICE_OFFSET;
  const centerServiceLength = HALF_DEPTH - SHORT_SERVICE_DISTANCE;
  const centerServiceOffset = SHORT_SERVICE_DISTANCE + centerServiceLength / 2;

  return (
    <group>
      <mesh position={[0, RUG_HEIGHT / 2, 0]}>
        <boxGeometry args={[RUG_WIDTH, RUG_HEIGHT, RUG_DEPTH]} />
        <meshStandardMaterial color="#808080" />
      </mesh>

      <CourtLine
        position={[0, lineY, HALF_DEPTH - LINE_WIDTH / 2]}
        size={[RUG_WIDTH, LINE_WIDTH]}
      />
      <CourtLine
        position={[0, lineY, -HALF_DEPTH + LINE_WIDTH / 2]}
        size={[RUG_WIDTH, LINE_WIDTH]}
      />
      <CourtLine
        position={[HALF_WIDTH - LINE_WIDTH / 2, lineY, 0]}
        size={[LINE_WIDTH, RUG_DEPTH]}
      />
      <CourtLine
        position={[-HALF_WIDTH + LINE_WIDTH / 2, lineY, 0]}
        size={[LINE_WIDTH, RUG_DEPTH]}
      />

      <CourtLine position={[0, lineY, 0]} size={[RUG_WIDTH, LINE_WIDTH]} />
      <CourtLine position={[0, lineY, shortServiceZ]} size={[RUG_WIDTH, LINE_WIDTH]} />
      <CourtLine position={[0, lineY, -shortServiceZ]} size={[RUG_WIDTH, LINE_WIDTH]} />
      <CourtLine
        position={[0, lineY, doublesLongServiceZ]}
        size={[RUG_WIDTH, LINE_WIDTH]}
      />
      <CourtLine
        position={[0, lineY, -doublesLongServiceZ]}
        size={[RUG_WIDTH, LINE_WIDTH]}
      />

      <CourtLine
        position={[0, lineY, centerServiceOffset]}
        size={[LINE_WIDTH, centerServiceLength]}
      />
      <CourtLine
        position={[0, lineY, -centerServiceOffset]}
        size={[LINE_WIDTH, centerServiceLength]}
      />

      <CourtLine
        position={[SINGLES_SIDELINE_X, lineY, 0]}
        size={[LINE_WIDTH, RUG_DEPTH]}
      />
      <CourtLine
        position={[-SINGLES_SIDELINE_X, lineY, 0]}
        size={[LINE_WIDTH, RUG_DEPTH]}
      />

      <Net />
    </group>
  );
}

export default function App() {
  const [isDraggingPlayer, setIsDraggingPlayer] = useState(false);
  const [activeTool, setActiveTool] = useState(null);
  const canOrbit = activeTool === "orbit";
  const canMovePlayers = activeTool === "players";
  const showOrbitButton = activeTool === null || activeTool === "orbit";
  const showPlayersButton = activeTool === null || activeTool === "players";

  return (
    <div style={{ position: "relative", width: "100vw", height: "100vh" }}>
      {showOrbitButton && (
        <button
          type="button"
          onClick={() =>
            setActiveTool((currentTool) =>
              currentTool === "orbit" ? null : "orbit",
            )
          }
          style={{
            position: "absolute",
            top: 16,
            left: 16,
            zIndex: 1,
            padding: "10px 14px",
            border: 0,
            borderRadius: 6,
            color: "white",
            background: canOrbit ? "#2563eb" : "#4b5563",
            cursor: "pointer",
            fontSize: 14,
            fontWeight: 600,
          }}
        >
          {canOrbit ? "Tắt xoay sân" : "Mở xoay sân"}
        </button>
      )}
      {showPlayersButton && (
        <button
          type="button"
          onClick={() =>
            setActiveTool((currentTool) =>
              currentTool === "players" ? null : "players",
            )
          }
          style={{
            position: "absolute",
            top: showOrbitButton ? 64 : 16,
            left: 16,
            zIndex: 1,
            padding: "10px 14px",
            border: 0,
            borderRadius: 6,
            color: "white",
            background: canMovePlayers ? "#16a34a" : "#4b5563",
            cursor: "pointer",
            fontSize: 14,
            fontWeight: 600,
          }}
        >
          {canMovePlayers ? "Tắt di chuyển player" : "Mở di chuyển player"}
        </button>
      )}
      <Canvas
        camera={PORTRAIT_CAMERA}
        style={{
          width: "100%",
          height: "100%",
          background: "linear-gradient(to bottom, #87CEEB, #98FB98)",
        }}
      >
        <ResponsiveCamera />

        <ambientLight intensity={1} />

        <directionalLight position={[2, 2, 2]} />

        <BadmintonCourt />

        <Players
          canMovePlayers={canMovePlayers}
          onDraggingChange={setIsDraggingPlayer}
        />

        <OrbitControls
          enablePan={false}
          enableZoom={false}
          enabled={canOrbit && !isDraggingPlayer}
          minPolarAngle={0.1}
          maxPolarAngle={Math.PI / 2 - 0.1}
          target={[0, RUG_HEIGHT / 2, 0]}
        />
      </Canvas>
    </div>
  );
}
