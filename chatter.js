// The radio. Air defence calmly discusses an unidentified drone with antlers. Everyone on it is made up.
const D = 'Duty officer', R = 'Radar', C = 'Command', H = 'Hornet', E = 'Emergency line', B = 'Border guard';
// Each entry is a short exchange: [speaker, line], in order.
const IDLE = [
  [[R, 'I have a drone. Small, slow, five sets of antlers.'], [D, 'Say again the last part.'], [R, 'Small, slow.']],
  [[D, 'What is it doing now?'], [R, 'Stopping at a house. Now leaving the house.'], [D, 'Write "reconnaissance".']],
  [[C, 'Which model of drone has a sack?'], [D, 'We are checking the manual.'], [D, 'The manual has no sack.']],
  [[R, 'It has a red light on the front.'], [D, 'Navigation light?'], [R, 'Nose, sir.']],
  [[C, 'Is it armed?'], [R, 'It has a man on it. He appears to be cheerful.'], [C, 'So, not one of ours.']],
  [[R, 'I am picking up bells.'], [D, 'What frequency?'], [R, 'Jingle.']],
  [[D, 'Can we call the owner?'], [R, 'There is a number on the side. O-H, dash, H-O-H.'], [D, 'It rings. Someone laughs, three times, and hangs up.']],
  [[C, 'I need a description for the press.'], [D, 'Bearded.'], [C, 'For the drone.'], [D, 'Yes.']],
  [[R, 'My daughter says it is Santa.'], [D, 'Is she cleared for this channel?'], [R, 'She is six.'], [D, 'Then we did not hear it.']],
  [[B, 'It crossed the border without papers.'], [D, 'Which border?'], [B, 'All of them. It says so every year.']],
  [[C, 'How long has this been going on?'], [R, 'According to records, since about the fourth century.']],
  [[D, 'Coffee is finished.'], [C, 'Now it is an emergency.']],
  [[R, 'The object is losing hair.'], [D, 'Collect a sample.'], [R, 'It is reindeer.'], [D, 'Collect a different sample.']],
  [[C, 'What does it want?'], [D, 'It has eaten porridge at two addresses.']],
  [[R, 'It is flying in a straight line now.'], [D, 'Suspicious.'], [R, 'Now it is turning.'], [D, 'Also suspicious.']],
  [[C, 'Has anyone tried talking to it?'], [D, 'We asked for its intentions.'], [D, 'It asked if we had been good.']],
];
const HOME = [
  [[C, 'It is running for the North Pole. Why the North Pole?'], [D, 'Nobody lives there.'], [R, 'Somebody has left the lights on.']],
  [[D, 'If it gets home we have to fill in the other form.'], [C, 'How long is the other form?'], [D, 'Nobody has ever finished it.']],
  [[R, 'The sack is empty now. It is faster.'], [C, 'What was in it?'], [E, 'One caller says skates. She is very happy with them.']],
  [[C, 'Everyone is watching this one. Nobody shoots down anything else today.'], [H, 'Copy. Only the drone with the beard.']],
  [[H, 'Base, I had a train set when I was seven. I never found out who sent it.'], [C, 'Stay off this channel, Hornet.']],
];
const ON = {
  turbo: [[[R, 'It has accelerated. There was a noise.'], [D, 'Engine noise?'], [R, 'I would rather not say.']], [[H, 'I am behind it. Permission to close my air intake.']], [[R, 'New propulsion type detected.'], [D, 'Describe it.'], [R, 'Cabbage.']]],
  low: [[[R, 'Lost it. It is down among the trees.'], [D, 'Drones do not hide.'], [R, 'This one is good at it.']], [[R, 'It has gone below the radar.'], [D, 'Look out of the window.'], [R, 'I am in a basement, sir.']]],
  hurt: [[[R, 'It is damaged. It is still going to the next house.'], [D, 'Why?'], [R, 'Perhaps they are expecting it.']], [[C, 'Is it smoking?'], [D, 'A pipe, or the vehicle?'], [R, 'Both.']]],
  light: [[[R, 'The object is inside the northern lights.'], [D, 'Doing what?'], [R, 'Glowing.']]],
  goose: [[[R, 'It has hit a goose.'], [D, 'Whose goose?']]],
};
const GIFT = [
  [[E, 'Caller reports hooves on the roof.'], [D, 'How many?'], [E, 'She counted twenty.']], [[E, 'A parcel has come down a chimney. It is addressed to the dog.']], [[E, 'Caller is not frightened. She says thank you.'], [D, 'To whom?']],
  [[E, 'A man reports a break-in. Nothing is missing. There is more than before.'], [D, 'Is that a crime?'], [C, 'We are looking into it.']], [[E, 'Bomb squad has opened the parcel.'], [C, 'And?'], [E, 'Socks. They fit.']], [[E, 'That was the sixth house.'], [C, 'What is it, some kind of route?']],
];
export class Chatter {
  constructor(show) { this.show = show; this.reset(); }
  reset() { this.queue = []; this.left = 0; this.next = 14; this.decks = new Map(); this.gifts = 0; this.quiet = {}; this.home = false; this.show('', ''); }
  // every exchange in a set is used once before any comes round again
  deal(set) { let d = this.decks.get(set); if (!d || !d.length) this.decks.set(set, d = set.map((_, i) => i).sort(() => Math.random() - .5)); return set[d.pop()]; }
  say(lines) { this.queue = lines.slice(); this.left = 0; this.next = Math.max(this.next, 22 + Math.random() * 16); }
  now(text, who = C) { this.say([[who, text]]); }        // urgent: cuts in on whoever is talking
  gift() { this.say(GIFT[this.gifts++ % GIFT.length]); }
  on(what, wait = 75) { if (this.quiet[what] > 0 || this.queue.length || this.left > 0) return; this.quiet[what] = wait; this.say(this.deal(ON[what])); }
  tick(dt) {
    for (const k in this.quiet) this.quiet[k] -= dt;
    if (this.left > 0 && (this.left -= dt) > 0) return; if (this.queue.length) { const [who, text] = this.queue.shift(); this.left = 1.9 + text.length * .045; this.show(who, text); return; }
    this.show('', ''); if ((this.next -= dt) < 0) this.say(this.deal(this.home && Math.random() < .7 ? HOME : IDLE));
  }
}
