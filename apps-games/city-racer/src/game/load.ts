import { type CityMap, MAP_FORMAT } from "@city-racer/core/map";

/** `onShare` hears how much of the file has arrived, from 0 to 1. */
export async function loadMap(
  url: string,
  get: typeof fetch = fetch,
  onShare: (share: number) => void = () => {},
): Promise<CityMap> {
  const response = await get(url);
  if (!response.ok) throw new Error(`Could not load the map (HTTP ${response.status})`);
  const map = (await counted(response, onShare).json()) as CityMap;
  if (map.format !== MAP_FORMAT)
    throw new Error(`Map format ${map.format} is not the ${MAP_FORMAT} this build reads`);
  return map;
}

/** The same response, read through so that its bytes can be counted. */
function counted(response: Response, onShare: (share: number) => void): Response {
  // A compressed file arrives larger than its stated length, so the share is capped.
  const length = Number(response.headers?.get("content-length"));
  if (!length || !response.body) return response;
  let received = 0;
  const count = new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, out) {
      received += chunk.byteLength;
      onShare(Math.min(1, received / length));
      out.enqueue(chunk);
    },
  });
  return new Response(response.body.pipeThrough(count));
}
