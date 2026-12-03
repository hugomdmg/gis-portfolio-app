const API_URL = "http://localhost:8000";
// const API_URL = "https://gis-portfolio-api.vercel.app";


const cache = new Map();
const pending = new Map();

export async function loadTile(level, tileX, tileY) {
  const key = `${level}_${tileX}_${tileY}`;

  if (cache.has(key)) return cache.get(key);
  if (pending.has(key)) return pending.get(key);

  const request = fetch(`${API_URL}/terrain/lod/${level}/${tileX}/${tileY}`)
    .then(response => {
      if (!response.ok) throw new Error(`Error ${response.status}`);
      return response.json();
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
