import '@fontsource/special-elite';
import '@fontsource/vt323';
import './styles/base.css';
import './styles/menus.css';
import './styles/hud.css';
import './styles/endings.css';
import './styles/minigames.css';
import type { Game } from './game/Game';

declare global {
  interface Window {
    /** The running game, for tests and for trying things out in the console. */
    sleigh?: Game;
  }
}

const startButton = document.querySelector<HTMLButtonElement>('#go')!;

async function start() {
  // loaded on its own, so that the title is on the screen while the country is being built
  const { Game } = await import('./game/Game');
  const game = new Game();
  window.sleigh = game;
  game.run();
  startButton.disabled = false;
  startButton.textContent = 'Fly';
}

start().catch((error: unknown) => {
  console.error(error);
  startButton.textContent = 'The game could not start. Reload to try again.';
});
