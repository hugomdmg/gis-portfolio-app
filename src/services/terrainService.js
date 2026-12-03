const API_URL = "https://gis-portfolio-api.vercel.app";

// const API_URL = "http://localhost:8000";

const cache = new Map();
const pending = new Map();

export function loadTile(level, x, y) {
  const key = `${level}_${x}_${y}`;

  if (cache.has(key)) return Promise.resolve(cache.get(key));
  if (pending.has(key)) return pending.get(key);

  const request = fetch(`${API_URL}/terrain/lod/${level}/${x}/${y}`)
    .then(res => {
      if (!res.ok) throw new Error(`Error ${res.status}`);
      return res.json();
    })
    .then(data => {
      const tile = { ...data, level };
      cache.set(key, tile);
      return tile;
    })
    .finally(() => pending.delete(key));

  pending.set(key, request);
  return request;
}
