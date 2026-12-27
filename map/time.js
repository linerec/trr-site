// Hours and years: where the sun stands, how the air looks, and the byte in which a year travels (history.py).
export const yearCode = y => y <= 1000 ? 0 : y <= 1750 ? (y - 1000) / 10 : 75 + (y - 1750) * .7;
export const YEARS = [1080, 1997];
const ease = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
const RAD = Math.PI / 180;

// A long day in early summer 1997: sun up at five, over the south at one, down at nine.
export function sky(hour) {
  const q = hour < 12 ? (7.1 - hour) / 2.9 : (hour - 18.9) / 2.9, late = hour < 12 ? 8.6 - hour : hour - 17.4;
  const night = ease(q), amber = ease(late / 2) * (1 - ease((late - 3) / 1.3)), lamps = ease((q - .39) / .29);
  const t = (hour - 13) / 8, az = (180 + t * 118) * RAD, el = Math.max(3, 59 * Math.cos(Math.min(1.2, Math.abs(t)) * Math.PI / 2) + 1) * RAD;
  const sun = [Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)];
  const day = [.50, .62, .76], dark = [.018, .025, .05], dusk = [.62, .34, .20];
  const mist = day.map((d, k) => (d * (1 - night) + dark[k] * night) * (1 - .55 * amber) + .55 * amber * dusk[k] * (1 - night * .7));
  return {night, amber, lamps, hour, sun, light: Math.max(0, 1 - night * 1.15), mist};
}
export const clock = h => { const m = Math.round(h * 60) % 1440; return (m / 60 | 0) + '시' + (m % 60 ? ' ' + m % 60 + '분' : ''); };
