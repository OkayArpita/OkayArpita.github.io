import type { Group } from 'three';
import * as builder from './builder-assembly';
import * as infusion from './infusion-assembly';
import * as maze from './maze-assembly';

export interface Part {
  id: string;
  label: string;
  description: string;
  // Y-up display coordinates, in millimetres.
  offsets: Record<string, [number, number, number]>;
}

export interface Assembly {
  parts: Part[];
  // Primary displacement is an arm angle in radians or a linear travel in mm.
  pose: (group: Group, displacement: number, jaws: number) => void;
  camera: [number, number, number];
  sectionFrom: 'front' | 'side';
  fixedFrame?: boolean;
  exposure?: number;
  motion: { name: 'arm' | 'travel'; label: string; max: number; parts: string[] };
  jawMax?: number;
}

export const assemblies: Record<'maze-solver' | 'balancing-bot' | 'infusion', Assembly> = {
  'maze-solver': {
    ...maze,
    camera: [-1, 0.76, 1.25],
    sectionFrom: 'side',
    motion: { name: 'arm', label: 'Arm pose', max: 75, parts: ['arm'] },
  },
  'balancing-bot': {
    ...builder,
    camera: [-1, 0.46, 0.56],
    sectionFrom: 'front',
    fixedFrame: true,
    exposure: 0.78,
    motion: { name: 'arm', label: 'Lower arm', max: 52, parts: ['arm'] },
    jawMax: 22,
  },
  infusion: {
    ...infusion,
    camera: [-0.66, 0.72, 1],
    sectionFrom: 'side',
    exposure: 0.8,
    motion: { name: 'travel', label: 'Travel', max: 55, parts: ['actuator', 'syringe'] },
  },
};
