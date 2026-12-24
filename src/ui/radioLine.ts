import { soundEffects } from '../audio/soundEffects';
import { byId } from '../core/dom';

const element = byId('radio');

/** Shows what somebody says on the radio. Without a text, the radio goes quiet. */
export function showRadioLine(who: string, text: string) {
  if (!text) {
    element.replaceChildren();
    return;
  }
  const name = document.createElement('b');
  name.textContent = who + ': ';
  element.replaceChildren(name, text);
  soundEffects.radio();
}
