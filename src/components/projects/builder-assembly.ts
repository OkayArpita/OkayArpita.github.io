import { Vector3, type Group } from 'three';
import type { Part } from './assemblies';

export const parts: Part[] = [
  {
    id: 'arm',
    label: 'Arm and geared gripper',
    description:
      'One MG90S raises the arm. The second turns the meshing gears in opposite directions. Opening the jaws hides the 5 cm block.',
    offsets: {
      armMount: [0, 50, -45],
      liftServo: [-38, 50, -45],
      armLink: [0, 50, -80],
      gripServo: [0, 20, -80],
      leftJaw: [-31, 74, -80],
      rightJaw: [31, 74, -80],
      cube: [0, 74, -126],
    },
  },
  {
    id: 'cover',
    label: 'Housing and lid',
    description:
      'The curved shell clears both wheels and supports the arm mount at the top of the chassis.',
    offsets: { housing: [0, 66, 0], lid: [0, 100, 0] },
  },
  {
    id: 'drive',
    label: 'Wheels and gearmotors',
    description:
      'The two N20 gearmotors move the wheels under the changing load. Wheel encoders provide feedback to the balance controller.',
    offsets: {
      wheelL: [0, -48, -80],
      wheelR: [0, -48, 80],
      motorL: [0, -48, -32],
      motorR: [0, -48, 32],
      mountL: [0, -32, -12],
      mountR: [0, -32, 12],
    },
  },
  {
    id: 'control',
    label: 'Controller board',
    description:
      'The board sits above the battery on standoffs. The CAD shows its footprint and mounting points.',
    offsets: { pcb: [0, 19, 0], standoffs: [0, -3, 0] },
  },
  {
    id: 'imu',
    label: 'Inertial sensor',
    description: 'The MPU-6050 measures acceleration and angular velocity for the pitch estimate.',
    offsets: { imu: [0, -85, 0], imuMount: [0, -65, 0] },
  },
  {
    id: 'power',
    label: 'Battery and switch',
    description:
      'The 7.4 V battery sits low between the wheels. The power switch projects through the side of the shell.',
    offsets: { battery: [0, -6, 0], switch: [0, 56, 52] },
  },
  {
    id: 'base',
    label: 'Base plate',
    description:
      'The plate locates the battery and provides mounting points for the drivetrain and controller board.',
    offsets: { base: [0, -23, 0] },
  },
];

// Shaft centres from the holding pose in the STEP assembly, in metres.
// The jaw axes tilt 15° with the wrist. Rotate in that frame before lowering the arm.
const shoulder = new Vector3(0, 0.06604, -0.07867);
const left = new Vector3(-0.01154, 0.07916, -0.11087);
const right = new Vector3(0.01066, 0.07889, -0.11094);
const gearAxis = new Vector3(0, Math.cos(Math.PI / 12), Math.sin(Math.PI / 12));
const liftAxis = new Vector3(1, 0, 0);

export function pose(group: Group, arm: number, jaws: number) {
  const name = group.name;
  if (group.userData.id !== 'arm' || name === 'armMount' || name === 'liftServo') return;
  if (name === 'cube' && jaws > 0) {
    group.visible = false;
    return;
  }
  if (name === 'leftJaw' || name === 'rightJaw') {
    const pivot = name === 'leftJaw' ? left : right;
    const angle = name === 'leftJaw' ? jaws : -jaws;
    group.position.sub(pivot).applyAxisAngle(gearAxis, angle).add(pivot);
    group.rotateOnWorldAxis(gearAxis, angle);
  }
  group.position.sub(shoulder).applyAxisAngle(liftAxis, -arm).add(shoulder);
  group.rotateOnWorldAxis(liftAxis, -arm);
}
