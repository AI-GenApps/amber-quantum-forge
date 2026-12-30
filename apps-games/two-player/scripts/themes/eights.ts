import type { studio } from "./studio";
export function eights(k: ReturnType<typeof studio>) {
  const { a, b, light, ink, place, material, cover, disc, path, byte, club, puff, rush, star } = k;
  const card = (paper: string, paint: string) => {
    const frame = byte
      ? path("M-40 -69H40V-60H49V60H40V69H-40V60H-49V-60H-40Z", paper)
      : '<rect x="-49" y="-69" width="98" height="138" rx="' +
        (puff ? 24 : rush ? 4 : 11) +
        '" fill="' +
        paper +
        '" stroke="' +
        ink +
        '" stroke-width="6"/>';
    const eight = byte
      ? path("M-18 -38H18V-30H27V-6H18V6H27V30H18V38H-18V30H-27V6H-18V-6H-27V-30H-18Z", paint) +
        path("M-10 -25H10V-8H-10ZM-10 8H10V25H-10Z", paper)
      : disc(0, -18, 23, paint) +
        disc(0, 19, 26, paint) +
        disc(0, -18, 10, paper) +
        disc(0, 19, 12, paper);
    const pip = path("M0 10L-10 0Q-13 -13 0 -7Q13 -13 10 0Z", paint);
    return material(frame + eight + place(-33, -52, 0.88, 0, pip) + place(33, 52, 0.88, 180, pip));
  };
  return cover(
    place(club ? 61 : 70, club ? 106 : 99, 0.94, club ? -22 : rush ? 7 : -13, card(b, ink)) +
      place(puff ? 116 : 125, 100, 1, rush ? 24 : club ? 9 : 13, card(light, club ? ink : a)) +
      place(28, 36, puff ? 1.5 : 1, 0, star) +
      place(171, 170, 1, 0, star),
  );
}
