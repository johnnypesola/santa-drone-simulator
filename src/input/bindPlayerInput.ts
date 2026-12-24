import { isMusicOn, isSoundOn, toggleMusic, toggleSound } from '../audio/audioEngine';
import { byId, bySelector } from '../core/dom';
import { clamp } from '../core/math';
import type { Game } from '../game/Game';

/** Connects the keyboard, the mouse and the buttons to what they do in the game. */
export function bindPlayerInput(game: Game) {
  bindKeyboard(game);
  bindScrollWheel(game);
  bindFlightButtons(game);
  bindMinigames(game);
  bindSettings(game);
}

/** The throttle keys: 1 is faster, -1 is slower. */
function throttleDirection({ key, code }: KeyboardEvent) {
  if (key === '+' || key === '=' || code === 'NumpadAdd' || code === 'KeyE') {
    return 1;
  }
  return key === '-' || code === 'NumpadSubtract' || code === 'KeyQ' ? -1 : 0;
}

function bindKeyboard(game: Game) {
  const { state, controls, throttle, secretMenu, map, visits } = game;

  addEventListener('keydown', (event) => {
    const { code, repeat } = event;
    if (event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }
    if (controls.press(code) && state.running) {
      event.preventDefault();
    }
    const direction = throttleDirection(event);
    // E and Q are letters that a player might type in the menus
    if (direction && (state.flying || (code !== 'KeyE' && code !== 'KeyQ'))) {
      if (!repeat) {
        throttle.change(direction);
        controls.throttleKeys.set(code, direction);
      }
      return;
    }
    if (repeat || secretMenu.listen(event.key)) {
      return;
    }
    if (secretMenu.isOpen) {
      if (code === 'Escape') {
        secretMenu.close();
      }
      return;
    }
    if (!state.running) {
      return;
    }
    if (code === 'KeyN') {
      byId('music').click();
    } else if (state.mode === 'stop' && !state.paused) {
      pressInMinigame(event);
    } else if (code === 'KeyM') {
      map.toggle();
    } else if (map.isOpen) {
      if (code === 'Escape') {
        map.close();
      }
    } else {
      pressInFlight(event);
    }
  });

  function pressInMinigame(event: KeyboardEvent) {
    switch (event.code) {
      case 'Space':
      case 'Enter':
        event.preventDefault();
        visits.current?.press();
        break;
      case 'Escape':
        visits.walkOut();
        break;
      case 'KeyP':
        game.pause(true);
        break;
    }
  }
  function pressInFlight(event: KeyboardEvent) {
    switch (event.code) {
      case 'Space':
        event.preventDefault();
        game.deliveries.throwPresent();
        break;
      case 'KeyR':
        game.injuries.repair();
        break;
      case 'KeyP':
      case 'Escape':
        game.pause(!state.paused);
        break;
    }
  }

  addEventListener('keyup', ({ code }) => {
    if (state.mode === 'stop' && (code === 'Space' || code === 'Enter')) {
      visits.current?.release();
    }
    controls.release(code);
  });
  addEventListener('blur', () => {
    visits.current?.release();
    controls.releaseKeys();
    controls.releaseThrottle();
    if (state.running && !map.isOpen) {
      game.pause(true);
    }
  });
}

function bindScrollWheel({ state, throttle, map, secretMenu }: Game) {
  /** Pixels for a pixel, a line and a page. */
  const unit = [1, 33, 400];
  let scrolled = 0;
  addEventListener(
    'wheel',
    (event) => {
      if (event.ctrlKey || !state.flying || state.paused || map.isOpen || secretMenu.isOpen) {
        return;
      }
      event.preventDefault();
      scrolled -= event.deltaY * unit[event.deltaMode];
      const steps = Math.trunc(scrolled / 100);
      if (steps) {
        scrolled -= steps * 100;
        throttle.change(clamp(steps, -3, 3));
      }
    },
    { passive: false },
  );
}

/** A click runs the action, and gives the keyboard back to the game. */
function onClick(id: string, action: () => void) {
  const button = byId(id);
  button.addEventListener('click', () => {
    action();
    button.blur();
  });
}

function bindFlightButtons(game: Game) {
  onClick('go', () => game.start());
  onClick('again', () => game.playAgain());
  onClick('repair', () => game.injuries.repair());
  onClick('toss', () => game.deliveries.throwPresent());
  byId('hold').addEventListener('click', () => game.pause(true));
  byId('resume').addEventListener('click', () => game.pause(false));
}

function bindMinigames({ state, visits, viewport: { canvas } }: Game) {
  for (const minigame of visits.minigames) {
    bySelector(minigame.ui, '.main').addEventListener('pointerdown', (event) => {
      event.preventDefault();
      minigame.press();
    });
    bySelector(minigame.ui, '.out').addEventListener('click', () => visits.walkOut());
  }
  const aim = ({ clientX, clientY }: PointerEvent) =>
    visits.current?.aim((clientX / innerWidth) * 2 - 1, 1 - (clientY / innerHeight) * 2);
  const isPlaying = () => state.mode === 'stop' && !state.paused;
  canvas.addEventListener('pointermove', (event) => {
    if (isPlaying()) {
      aim(event);
    }
  });
  canvas.addEventListener('pointerdown', (event) => {
    if (isPlaying()) {
      aim(event);
      visits.current?.press();
    }
  });
  for (const type of ['pointerup', 'pointercancel']) {
    addEventListener(type, () => {
      if (state.mode === 'stop') {
        visits.current?.release();
      }
    });
  }
}

function bindSettings({ controls }: Game) {
  const showOnOff = (id: string, on: boolean) => {
    bySelector(byId(id), 'b').textContent = on ? 'on' : 'off';
  };
  const show = () => {
    showOnOff('music', isMusicOn());
    showOnOff('sound', isSoundOn());
    showOnOff('invert', controls.inverted);
    byId('invert').setAttribute('aria-pressed', String(controls.inverted));
  };
  show();
  onClick('music', () => {
    toggleMusic();
    show();
  });
  onClick('sound', () => {
    toggleSound();
    show();
  });
  byId('invert').addEventListener('click', () => {
    controls.toggleInverted();
    show();
  });
}
