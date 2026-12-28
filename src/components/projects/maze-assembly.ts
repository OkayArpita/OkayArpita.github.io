import type { Group } from 'three';

// Offsets are in millimetres in the Y-up display model, with the probe facing -X.
type Part = {
  id: string;
  label: string;
  description: string;
  offsets: Record<string, [number, number, number]>;
};

export const parts: Part[] = [
  {
    id: 'arm',
    label: 'Sampling arm',
    description:
      'Two servo-driven links carry the probe over the bin. Arm pose illustrates the movement of the linkage.',
    offsets: {
      servos: [-36, 32, 0],
      linkHigh: [-53, 38, 30],
      linkLow: [-53, 38, -30],
      probe: [-82, 38, 0],
    },
  },
  {
    id: 'cover',
    label: 'Housing and lid',
    description:
      'The top plate supports the infrared sensors. The shell lifts away to expose the electronics.',
    offsets: {
      housing: [0, 64, 0],
      lid: [0, 96, 0],
    },
  },
  {
    id: 'range',
    label: 'Ultrasonic sensors',
    description: 'Three HC-SR04 modules measure the distance to the walls ahead and on both sides.',
    offsets: {
      front: [-52, -20, 0],
      sideA: [0, 10, 64],
      sideB: [0, 10, -64],
    },
  },
  {
    id: 'sensing',
    label: 'IR and climate sensors',
    description:
      'The infrared pair detects the raised flag. The DHT11 measures temperature and humidity.',
    offsets: {
      irA: [0, 120, 22],
      irB: [0, 120, -22],
      climate: [8, 92, 0],
    },
  },
  {
    id: 'drive',
    label: 'Drivetrain',
    description:
      'Two N20 gearmotors drive the wheels independently. The front ball caster supports the chassis.',
    offsets: {
      wheelA: [0, -50, 85],
      wheelB: [0, -50, -85],
      motorA: [0, -50, 36],
      motorB: [0, -50, -36],
      caster: [0, -95, 0],
    },
  },
  {
    id: 'control',
    label: 'FPGA and interface PCB',
    description:
      'The DE0-Nano runs the navigation logic. The interface PCB connects the controller to the other modules.',
    offsets: {
      pcb: [0, 14, 0],
      fpga: [0, 0, 0],
    },
  },
  {
    id: 'power',
    label: 'Power and motor driver',
    description: 'The battery, voltage regulator and L298N motor driver sit inside the enclosure.',
    offsets: {
      driver: [64, -20, 0],
      regulator: [-20, 35, 0],
      battery: [0, -30, 0],
      switch: [40, 65, 0],
    },
  },
  {
    id: 'base',
    label: 'Chassis and mounts',
    description: 'The printed base locates the sensors and supports the electronics on standoffs.',
    offsets: { base: [0, -68, 0] },
  },
];

// Both 50 mm links turn around parallel shafts. The probe carrier stays upright.
export function pose(group: Group, spread: number, angle: number) {
  const [x, y, z] = group.userData.offset as number[];
  group.position.set(x, y, z).multiplyScalar(spread / 1000);
  const name = group.name;
  if (name === 'probe') {
    group.position.x += 0.05 * (1 - Math.cos(angle));
    group.position.y += 0.05 * Math.sin(angle);
  } else if (name === 'linkLow' || name === 'linkHigh') {
    const x0 = -0.0736,
      y0 = name === 'linkLow' ? 0.024 : 0.036;
    group.rotation.z = -angle;
    group.position.x += x0 * (1 - Math.cos(angle)) - y0 * Math.sin(angle);
    group.position.y += y0 * (1 - Math.cos(angle)) + x0 * Math.sin(angle);
  }
}
