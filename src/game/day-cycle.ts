const frames = [
  { at: 0, sunlight: 1, evening: 0, night: 0, azimuth: 3.3, altitude: .31 },
  { at: 102, sunlight: 1, evening: 0, night: 0, azimuth: 3.75, altitude: .92 },
  { at: 170, sunlight: .69, evening: 1, night: 0, azimuth: 4.63, altitude: .30 },
  { at: 215, sunlight: .18, evening: .04, night: 1, azimuth: 5.2, altitude: .53 },
  { at: 292, sunlight: .18, evening: 0, night: 1, azimuth: 7.06, altitude: .77 },
  { at: 328, sunlight: .53, evening: .65, night: .27, azimuth: 8.06, altitude: .4 },
  { at: 360, sunlight: 1, evening: 0, night: 0, azimuth: Math.PI * 2 + 3.3, altitude: .31 },
] as const;

export function cityLight(seconds: number) {
  const now = ((seconds % 360) + 360) % 360;
  const next = frames.findIndex((frame) => frame.at > now);
  const a = frames[next - 1];
  const b = frames[next];
  const phase = (now - a.at) / (b.at - a.at);
  const smooth = phase * phase * (3 - 2 * phase);
  const mix = (x: number, y: number) => x + (y - x) * smooth;
  return {
    period: now < 111 || now >= 340 ? 'Dia' : now < 195 ? 'Tarde' : 'Noite',
    sunlight: mix(a.sunlight, b.sunlight),
    evening: mix(a.evening, b.evening),
    night: mix(a.night, b.night),
    azimuth: mix(a.azimuth, b.azimuth),
    altitude: mix(a.altitude, b.altitude),
  };
}
