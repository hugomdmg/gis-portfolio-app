
import { useEffect, useRef, useState } from "react";
import { loadTile } from "../services/terrainService";

export default function useTerrainTiles(activeKeys) {
  const [loadedTiles, setLoadedTiles] = useState({});
  const [error, setError] = useState(null);
  const loaded = useRef({});

  useEffect(() => {
    let cancelled = false;

    const required = new Set();

    for (const key of activeKeys) {
      const [level, x, y] = key.split("_").map(Number);
      required.add(key);

      if (level === 2) {
        required.add(`1_${Math.floor(x / 5)}_${Math.floor(y / 5)}`);
      }
    }

    const queue = [...required].sort((a, b) =>
      Number(a.split("_")[0]) - Number(b.split("_")[0])
    );

    let cursor = 0;

    async function worker() {
      while (!cancelled && cursor < queue.length) {
        const key = queue[cursor++];
        if (loaded.current[key]) continue;

        const [level, x, y] = key.split("_").map(Number);

        try {
          const tile = await loadTile(level, x, y);

          loaded.current[key] = tile;
          setLoadedTiles(prev =>
            prev[key] ? prev : { ...prev, [key]: tile }
          );
        } catch (err) {
          if (!cancelled) setError(err.message);
        }
      }
    }

    setError(null);
    Promise.all(
      Array.from({ length: Math.min(4, queue.length) }, worker)
    );

    return () => { cancelled = true; };
  }, [activeKeys]);

  return { loadedTiles, error };
}
