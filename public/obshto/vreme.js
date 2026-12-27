// Дати и часове на екрана, в зоната на човека или в българско време.
import { EN } from './ezik.js';
const EZIK = EN ? 'en-GB' : 'bg-BG';
export const BG = 'Europe/Sofia';
export const MOYATA = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || BG; } catch { return BG; } })();
export const data = (ms, zona = BG) => new Intl.DateTimeFormat('en-CA', { timeZone: zona, year: 'numeric', month: '2-digit', day: '2-digit' }).format(ms);
export const chas = (ms, zona = BG) => new Date(ms).toLocaleTimeString(EZIK, { timeZone: zona, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).replace(/ ч\.$/, '');
export const den = (ms, zona = BG) => new Date(ms).toLocaleDateString(EZIK, { timeZone: zona, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
/** Ден от дата във вида 2027-01-04, без часова зона. */
export const denNa = (d, kak = { weekday: 'long', day: 'numeric', month: 'long' }) => new Date(d).toLocaleDateString(EZIK, { timeZone: 'UTC', ...kak });
export const plyus = (d, n) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10);
export const denNomer = (d) => new Date(d).getUTCDay() || 7;
export const koga = (ms, zona = BG) => `${den(ms, zona)}, ${chas(ms, zona)}`;
/** Различава ли се часът там от българския точно тогава. */
export const drug = (ms, zona) => chas(ms, zona) !== chas(ms) || data(ms, zona) !== data(ms);
