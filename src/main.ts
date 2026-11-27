import './style.css';
import { App } from './ui/app';

const app = document.getElementById('app')!;

// Fixed 1440×1024 canvas, scaled to fit the window (meeting-room TV screen share).
function fit() {
  const s = Math.min(window.innerWidth / 1440, window.innerHeight / 1024);
  app.style.transform = `translate(-50%, -50%) scale(${s})`;
}
window.addEventListener('resize', fit);
fit();

// Wait for the pixel fonts so the first frame doesn't flash fallback glyphs.
const fonts = document.fonts
  ? Promise.all([document.fonts.load('20px "Do Hyeon"', '퇴근 서바이벌'), document.fonts.load('12px "Press Start 2P"', '09:00')]).catch(() => [])
  : Promise.resolve([]);
void fonts.then(() => new App(app));
