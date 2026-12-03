
import { useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, Html } from "@react-three/drei";
import * as THREE from "three";
import useTerrainTiles from "../hooks/useTerrainTiles";
import { Clouds } from "./Clouds";

const SEA = "#0878c9";

const LOD = {
  1: { size: 10, maxX: 36, maxY: 12 },
  2: { size: 2, maxX: 180, maxY: 60 },
};

function getVisible(camera) {
  const distance = camera.position.length();
  const level = distance > 2 ? 1 : 2;
  const { size, maxX, maxY } = LOD[level];
  const direction = camera.position.clone().normalize();
  const visible = [];

  for (let y = 0; y < maxY; y++) {
    for (let x = 0; x < maxX; x++) {
      const lon = THREE.MathUtils.degToRad(-180 + (x + .5) * size);
      const lat = THREE.MathUtils.degToRad(-60 + (y + .5) * size);

      const dot =
        direction.x * Math.cos(lat) * Math.cos(lon) +
        direction.y * Math.sin(lat) -
        direction.z * Math.cos(lat) * Math.sin(lon);

      if (dot > 0) visible.push(`${level}_${x}_${y}`);
    }
  }

  return visible;
}

function parentKey(level, x, y) {
  return level === 2
    ? `1_${Math.floor(x / 5)}_${Math.floor(y / 5)}`
    : null;
}

function TerrainTile({ tile }) {
  const geometry = useMemo(() => {
    const { elevations, width, height, bounds, level = 1 } = tile;
    const positions = [], colors = [], indices = [];
    const sea = new THREE.Color(SEA);
    const low = new THREE.Color("#398b45");
    const high = new THREE.Color("#b8a078");
    const snow = new THREE.Color("#ffffff");
    const color = new THREE.Color();

    for (let y = 0; y <= height; y++) {
      for (let x = 0; x <= width; x++) {
        const h = Math.max(0, elevations[Math.min(y, height - 1)][Math.min(x, width - 1)] || 0);
        const lat = bounds.max_lat - y / height * (bounds.max_lat - bounds.min_lat);
        const lon = bounds.min_lon + x / width * (bounds.max_lon - bounds.min_lon);
        const r = 1 + h / 6355 * .08 + level * .00015;
        const phi = THREE.MathUtils.degToRad(90 - lat);
        const theta = THREE.MathUtils.degToRad(lon + 180);

        positions.push(
          -r * Math.sin(phi) * Math.cos(theta),
          r * Math.cos(phi),
          r * Math.sin(phi) * Math.sin(theta)
        );

        if (h <= 0) color.copy(sea);
        else if (h < 1500) color.copy(low).lerp(high, h / 1500);
        else if (h < 3500) color.copy(high).lerp(snow, (h - 1500) / 2000);
        else color.copy(snow);

        colors.push(color.r, color.g, color.b);
      }
    }

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const a = y * (width + 1) + x;
        const b = a + width + 1;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }, [tile]);

  return (
    <mesh geometry={geometry}>
      <meshStandardMaterial
        vertexColors
        side={THREE.DoubleSide}
        roughness={1}
      />
    </mesh>
  );
}

function GlobeScene() {
  const [keys, setKeys] = useState([]);
  const previous = useRef(null);
  const { loadedTiles, error } = useTerrainTiles(keys);

  useFrame(({ camera }) => {
    const distance = camera.position.length();
    const level = distance > 2 ? 1 : 2;
    const direction = camera.position.clone().normalize();
    const old = previous.current;

    if (
      old &&
      old.level === level &&
      Math.abs(old.distance - distance) < .08 &&
      old.direction.dot(direction) > .999
    ) return;

    previous.current = { level, distance, direction };

    const visible = getVisible(camera);

    setKeys(old =>
      old.length === visible.length &&
      visible.every(key => old.includes(key))
        ? old
        : visible
    );
  });

  const render = new Set();

  keys.forEach(key => {
    if (loadedTiles[key]) {
      render.add(key);
      return;
    }

    const [level, x, y] = key.split("_").map(Number);
    const parent = parentKey(level, x, y);

    if (parent && loadedTiles[parent]) render.add(parent);
  });

  const count = keys.filter(key => loadedTiles[key]).length;

  return (
    <>
      <ambientLight intensity={1.5} />
      <directionalLight position={[5, 3, 5]} intensity={2} />

      <mesh>
        <sphereGeometry args={[.999, 180, 90]} />
        <meshStandardMaterial color={SEA} />
      </mesh>

      {[...render].map(key => (
        <TerrainTile key={key} tile={loadedTiles[key]} />
      ))}

      <Clouds />
      <OrbitControls enablePan={false} minDistance={1.3} maxDistance={6} />

      <Html position={[0, 1.3, 0]} center>
        <div className="terrain-loading">
          {error || `LOD ${keys[0]?.split("_")[0] ?? "-"} · ${keys.length ? Math.round(count / keys.length * 100) : 0}%`}
          <br />{render.size} teselas renderizadas
          <br />{count} / {keys.length} teselas cargadas
        </div>
      </Html>
    </>
  );
}

export default function Globe() {
  return (
    <div style={{ width: "100vw", height: "100vh", background: "#07111f" }}>
      <Canvas camera={{ position: [0, 0, 3], fov: 45 }}>
        <GlobeScene />
      </Canvas>
    </div>
  );
}
