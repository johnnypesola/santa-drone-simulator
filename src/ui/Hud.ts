import { byId, bySelector } from '../core/dom';
import { NORTH_POLE } from '../world/cities';
import { groundHeight } from '../world/terrain';
import { whereIs } from '../world/whereIs';
import { DamageFigure } from './DamageFigure';
import { DirectionMarkers } from './DirectionMarkers';
import { MiniMap } from './MiniMap';
import type { GameState } from '../game/GameState';
import type { Surroundings } from '../game/Surroundings';
import type { Wind } from '../game/Wind';
import type { Viewport } from '../graphics/Viewport';
import type { Military } from '../hazards/Military';
import type { Messages } from './Messages';

/** Seconds between updates of the numbers and the small map. */
const SLOW_UPDATE = 0.12;

const WAITING_PRESENT =
  '<path d="M1 5h14v10H1z" fill="#c22a24"/><path d="M0 4h16v3H0zM7 4h2v11H7z" fill="#ffd070"/><path d="M4 1h3v3H4zM9 1h3v3H9z" fill="#ffd070"/>';
const DELIVERED_PRESENT =
  '<path d="M1 5h14v10H1zM0 4h16v3H0z" fill="#1d3a2a"/><path d="M3 9l3 3 7-8" fill="none" stroke="#63e08c" stroke-width="2.6"/>';

/** Changes the text only when it is new, so that the browser has nothing to do most of the time. */
function setText(element: HTMLElement, text: string) {
  if (element.textContent !== text) {
    element.textContent = text;
  }
}

function describeRadar({ lock, jets, alert }: Military) {
  if (lock > 0.05) {
    return 'Locking on';
  }
  if (jets.some((jet) => jet.on)) {
    return 'Hunted';
  }
  if (alert > 0.5) {
    return 'On radar';
  }
  return alert > 0.12 ? 'Being looked for' : 'Hidden';
}

/** Everything that is written and drawn on top of the flight. */
export class Hud {
  private readonly altitude = byId('alt');
  private readonly speed = byId('spd');
  private readonly place = byId('where');
  private readonly gust = byId('gust');
  private readonly vane = byId('vane');
  private readonly magic = byId('magic');
  private readonly magicBar = bySelector(this.magic, 'i');
  private readonly magicText = this.magic.lastElementChild as HTMLElement;
  private readonly radar = byId('radar');
  private readonly radarBar = this.radar.firstElementChild as HTMLElement;
  private readonly radarText = this.radar.lastElementChild as HTMLElement;
  private readonly presentsText = byId('left');
  private readonly presents = byId('gifts');

  private readonly damageFigure: DamageFigure;
  private readonly miniMap: MiniMap;
  private readonly markers: DirectionMarkers;

  private untilSlowUpdate = 0;
  private lastPlace = '';
  private lastCount = '';
  private lastDelivered = 0;

  constructor(
    private readonly state: GameState,
    private readonly surroundings: Surroundings,
    private readonly wind: Wind,
    private readonly messages: Messages,
    viewport: Viewport,
  ) {
    this.damageFigure = new DamageFigure(state);
    this.miniMap = new MiniMap(state, surroundings);
    this.markers = new DirectionMarkers(state, viewport);
  }

  /** The sleigh has been moved, so the name of the place is news again. */
  forgetPlace() {
    this.lastPlace = '';
  }

  update(dt: number) {
    this.damageFigure.draw(dt);
    if ((this.untilSlowUpdate -= dt) <= 0) {
      this.untilSlowUpdate = SLOW_UPDATE;
      this.showNumbers();
      this.showPlace();
      this.miniMap.draw();
      this.showPresents();
    }
    this.showMagic();
    this.showRadar();
    this.markers.update(() => this.surroundings.threats());
  }

  private showNumbers() {
    const { pos, speed, yaw } = this.state;
    const { gale, strength } = this.wind;
    this.altitude.textContent = Math.max(0, Math.round(pos.y - groundHeight(pos.x, pos.z))) + ' m';
    this.speed.textContent = Math.round(speed * 3.6) + ' km/h';
    this.gust.textContent = Math.round(strength) + ' m/s';
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    const angle = Math.atan2(gale.x * sin + gale.z * cos, gale.x * cos - gale.z * sin);
    this.vane.style.transform = `rotate(${angle}rad)`;
  }

  private showPlace() {
    const { messages } = this;
    const place = whereIs(this.state.pos.x, this.state.pos.z);
    this.place.textContent = place.text;
    if (place.text === this.lastPlace) {
      return;
    }
    this.lastPlace = place.text;
    if (place.city && messages.isQuiet()) {
      messages.say(place.city === NORTH_POLE ? 'North Pole. You are safe here' : place.city.name);
    } else if (!place.city && !place.home) {
      messages.say(`You have left Finland. This is ${place.text}.`);
    }
  }

  /** One parcel for each present: red while it is in the sack, a green tick once it is delivered. */
  private showPresents() {
    const all = this.state.chimneys.length;
    const delivered = all - this.state.remaining.length;
    const count = delivered + '/' + all;
    if (count === this.lastCount) {
      return;
    }
    this.lastCount = count;
    this.presentsText.textContent =
      delivered === all
        ? `All ${all} delivered. Fly home`
        : `${delivered} delivered, ${all - delivered} left`;
    this.presents.innerHTML = this.state.chimneys
      .map((_, i) => {
        const isNew = i < delivered && i >= this.lastDelivered;
        const picture = i < delivered ? DELIVERED_PRESENT : WAITING_PRESENT;
        return `<svg viewBox="0 0 16 16"${isNew ? ' class="new"' : ''}>${picture}</svg>`;
      })
      .join('');
    this.lastDelivered = delivered;
  }

  private showMagic() {
    const { magic, blessed, freeTurbo } = this.state;
    this.magicBar.style.width = magic + '%';
    this.magic.classList.toggle('low', magic < 20);
    this.magic.classList.toggle('blessed', blessed > 0 || freeTurbo > 0);
    let text = 'Christmas magic';
    if (blessed > 0) {
      text = `Untouchable ${Math.ceil(blessed)} s`;
    } else if (freeTurbo > 0) {
      text = `Free turbo ${Math.ceil(freeTurbo)} s`;
    }
    setText(this.magicText, text);
  }

  private showRadar() {
    const { military } = this.surroundings;
    this.radarBar.style.width = military.alert * 100 + '%';
    this.radar.classList.toggle('seen', military.alert > 0.5);
    this.radar.classList.toggle('hot', military.lock > 0.05 || military.alert >= 1);
    setText(this.radarText, describeRadar(military));
  }
}
