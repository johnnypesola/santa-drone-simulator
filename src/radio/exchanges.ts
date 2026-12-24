// The radio. Air defence calmly discusses an unidentified drone with antlers. Everyone on it is made up.
export type Line = [who: string, text: string];

export type Exchange = Line[];

const DUTY = 'Duty officer';

const RADAR = 'Radar';

export const COMMAND = 'Command';

const HORNET = 'Hornet';

const EMERGENCY = 'Emergency line';

const BORDER = 'Border guard';

export const IDLE_TALK: Exchange[] = [
  [
    [RADAR, 'I have a drone. Small, slow, five sets of antlers.'],
    [DUTY, 'Say again the last part.'],
    [RADAR, 'Small, slow.'],
  ],
  [
    [DUTY, 'What is it doing now?'],
    [RADAR, 'Stopping at a house. Now leaving the house.'],
    [DUTY, 'Write "reconnaissance".'],
  ],
  [
    [COMMAND, 'Which model of drone has a sack?'],
    [DUTY, 'We are checking the manual.'],
    [DUTY, 'The manual has no sack.'],
  ],
  [
    [RADAR, 'It has a red light on the front.'],
    [DUTY, 'Navigation light?'],
    [RADAR, 'Nose, sir.'],
  ],
  [
    [COMMAND, 'Is it armed?'],
    [RADAR, 'It has a man on it. He appears to be cheerful.'],
    [COMMAND, 'So, not one of ours.'],
  ],
  [
    [RADAR, 'I am picking up bells.'],
    [DUTY, 'What frequency?'],
    [RADAR, 'Jingle.'],
  ],
  [
    [DUTY, 'Can we call the owner?'],
    [RADAR, 'There is a number on the side. O-H, dash, H-O-H.'],
    [DUTY, 'It rings. Someone laughs, three times, and hangs up.'],
  ],
  [
    [COMMAND, 'I need a description for the press.'],
    [DUTY, 'Bearded.'],
    [COMMAND, 'For the drone.'],
    [DUTY, 'Yes.'],
  ],
  [
    [RADAR, 'My daughter says it is Santa.'],
    [DUTY, 'Is she cleared for this channel?'],
    [RADAR, 'She is six.'],
    [DUTY, 'Then we did not hear it.'],
  ],
  [
    [BORDER, 'It crossed the border without papers.'],
    [DUTY, 'Which border?'],
    [BORDER, 'All of them. It says so every year.'],
  ],
  [
    [COMMAND, 'How long has this been going on?'],
    [RADAR, 'According to records, since about the fourth century.'],
  ],
  [
    [DUTY, 'Coffee is finished.'],
    [COMMAND, 'Now it is an emergency.'],
  ],
  [
    [RADAR, 'The object is losing hair.'],
    [DUTY, 'Collect a sample.'],
    [RADAR, 'It is reindeer.'],
    [DUTY, 'Collect a different sample.'],
  ],
  [
    [COMMAND, 'What does it want?'],
    [DUTY, 'It has eaten porridge at two addresses.'],
  ],
  [
    [RADAR, 'It is flying in a straight line now.'],
    [DUTY, 'Suspicious.'],
    [RADAR, 'Now it is turning.'],
    [DUTY, 'Also suspicious.'],
  ],
  [
    [COMMAND, 'Has anyone tried talking to it?'],
    [DUTY, 'We asked for its intentions.'],
    [DUTY, 'It asked if we had been good.'],
  ],
];

export const HOME_TALK: Exchange[] = [
  [
    [COMMAND, 'It is running for the North Pole. Why the North Pole?'],
    [DUTY, 'Nobody lives there.'],
    [RADAR, 'Somebody has left the lights on.'],
  ],
  [
    [DUTY, 'If it gets home we have to fill in the other form.'],
    [COMMAND, 'How long is the other form?'],
    [DUTY, 'Nobody has ever finished it.'],
  ],
  [
    [RADAR, 'The sack is empty now. It is faster.'],
    [COMMAND, 'What was in it?'],
    [EMERGENCY, 'One caller says skates. She is very happy with them.'],
  ],
  [
    [COMMAND, 'Everyone is watching this one. Nobody shoots down anything else today.'],
    [HORNET, 'Copy. Only the drone with the beard.'],
  ],
  [
    [HORNET, 'Base, I had a train set when I was seven. I never found out who sent it.'],
    [COMMAND, 'Stay off this channel, Hornet.'],
  ],
];

export type Situation = 'goose' | 'turbo' | 'hurt' | 'low' | 'light';

export const SITUATION_TALK: Record<Situation, Exchange[]> = {
  turbo: [
    [
      [RADAR, 'It has accelerated. There was a noise.'],
      [DUTY, 'Engine noise?'],
      [RADAR, 'I would rather not say.'],
    ],
    [[HORNET, 'I am behind it. Permission to close my air intake.']],
    [
      [RADAR, 'New propulsion type detected.'],
      [DUTY, 'Describe it.'],
      [RADAR, 'Cabbage.'],
    ],
  ],
  low: [
    [
      [RADAR, 'Lost it. It is down among the trees.'],
      [DUTY, 'Drones do not hide.'],
      [RADAR, 'This one is good at it.'],
    ],
    [
      [RADAR, 'It has gone below the radar.'],
      [DUTY, 'Look out of the window.'],
      [RADAR, 'I am in a basement, sir.'],
    ],
  ],
  hurt: [
    [
      [RADAR, 'It is damaged. It is still going to the next house.'],
      [DUTY, 'Why?'],
      [RADAR, 'Perhaps they are expecting it.'],
    ],
    [
      [COMMAND, 'Is it smoking?'],
      [DUTY, 'A pipe, or the vehicle?'],
      [RADAR, 'Both.'],
    ],
  ],
  light: [
    [
      [RADAR, 'The object is inside the northern lights.'],
      [DUTY, 'Doing what?'],
      [RADAR, 'Glowing.'],
    ],
  ],
  goose: [
    [
      [RADAR, 'It has hit a goose.'],
      [DUTY, 'Whose goose?'],
    ],
  ],
};

export const DELIVERY_TALK: Exchange[] = [
  [
    [EMERGENCY, 'Caller reports hooves on the roof.'],
    [DUTY, 'How many?'],
    [EMERGENCY, 'She counted twenty.'],
  ],
  [[EMERGENCY, 'A parcel has come down a chimney. It is addressed to the dog.']],
  [
    [EMERGENCY, 'Caller is not frightened. She says thank you.'],
    [DUTY, 'To whom?'],
  ],
  [
    [EMERGENCY, 'A man reports a break-in. Nothing is missing. There is more than before.'],
    [DUTY, 'Is that a crime?'],
    [COMMAND, 'We are looking into it.'],
  ],
  [
    [EMERGENCY, 'Bomb squad has opened the parcel.'],
    [COMMAND, 'And?'],
    [EMERGENCY, 'Socks. They fit.'],
  ],
  [
    [EMERGENCY, 'That was the sixth house.'],
    [COMMAND, 'What is it, some kind of route?'],
  ],
];
