// Types for Ecosys

export interface Species {
  type: string;
  name: string;
  emoji: string;
  role: 'producer' | 'herbivore' | 'carnivore' | 'omnivore' | 'decomposer';
  max: number;
  count: number;
  color: string;
  sprite: string;
}

export interface Resource {
  type: string;
  name: string;
  emoji: string;
  max: number;
  color: string;
}

export interface Policy {
  type: string;
  name: string;
  description: string;
  cost: number;
  duration: number; // -1 = permanent, 0 = instant, >0 = turns
}

export interface Event {
  type: string;
  name: string;
  description: string;
  effect: (game: any) => void;
  duration: number;
  probability: number;
}

export interface Ecosystem {
  name: string;
  description: string;
  species: Species[];
  resources: Resource[];
  policies: Policy[];
}

export interface SaveData {
  turn: number;
  actionsRemaining: number;
  food: number;
  water: number;
  space: number;
  temperature: number;
  light: number;
  species: { type: string; count: number }[];
  activePolicies: { type: string; turnsLeft: number }[];
  grid: number[][];
  ecosystem: string;
}
