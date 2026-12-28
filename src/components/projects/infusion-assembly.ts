import type { Group } from 'three';
import type { Part } from './assemblies';

export const parts: Part[] = [
  {
    id: 'actuator',
    label: 'Lead screw and carriage',
    description:
      'The shaft holder keeps the nut from turning. Each turn of the M4 screw moves the carriage 0.7 mm.',
    offsets: {
      leadScrew: [0, 0, 0],
      outputShaft: [0, 0, 0],
      nut: [0, 0, 21],
      shaftHolder: [0, 13, 40],
    },
  },
  {
    id: 'syringe',
    label: 'Syringe and piston',
    description:
      'The barrel stays seated in the housing as the carriage pushes the piston towards the outlet.',
    offsets: { barrel: [-13, 28, 0], piston: [13, 28, 0] },
  },
  {
    id: 'motor',
    label: 'Gearmotor and encoder',
    description: 'The N20 gearmotor turns the lead screw. The encoder tracks rotation.',
    offsets: { motor: [-17, 0, 0], motorMount: [-10, 0, -25] },
  },
  {
    id: 'supports',
    label: 'Bearing and bracket',
    description: 'The far bracket holds the bearing that supports the free end of the lead screw.',
    offsets: { bearing: [14, 0, 0], endMount: [8, 0, -25] },
  },
  {
    id: 'switch',
    label: 'Limit switch',
    description: 'The switch sits beside the motor at the end of the carriage path.',
    offsets: { limitSwitch: [0, 0, 20] },
  },
  {
    id: 'base',
    label: 'Printed housing',
    description:
      'The resin housing locates the syringe flange and keeps the drive aligned with the barrel.',
    offsets: { housing: [0, -30, 0] },
  },
];

// The GLB is centred on the motor axis (+X). The STEP thread advances 0.7 mm
// per turn. Positive screw rotation drives the captive nut towards the outlet (-X).
const lead = 0.7;

export function pose(group: Group, travel: number) {
  switch (group.name) {
    case 'leadScrew':
    case 'outputShaft':
      group.rotation.x = (travel / lead) * 2 * Math.PI;
      break;
    case 'piston':
    case 'shaftHolder':
    case 'nut':
      group.position.x = -travel / 1000;
      break;
  }
}
