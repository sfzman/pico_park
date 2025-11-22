export enum GameStateStatus {
  MENU = 'MENU',
  PLAYING = 'PLAYING',
  GAME_OVER = 'GAME_OVER',
  VICTORY = 'VICTORY'
}

export interface Vector2 {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Player extends Rect {
  id: number;
  color: string;
  vx: number;
  vy: number;
  isGrounded: boolean;
  facingRight: boolean;
  name: string;
  active: boolean; // If controlled by the single player currently
}

export interface Platform extends Rect {
  type: 'wall' | 'ground' | 'glass';
  color?: string;
}

export interface Box extends Rect {
  id: string;
  vx: number;
  vy: number;
  color: string;
  isGrounded: boolean;
}

export interface Button extends Rect {
  id: string;
  triggerId: string; // ID of the door it opens
  isPressed: boolean;
  color: string;
}

export interface Door extends Rect {
  id: string;
  isOpen: boolean;
  color: string;
  requiredKeyId?: string;
}

export interface Key extends Rect {
  id: string;
  targetDoorId: string;
  isCollected: boolean;
  holderId: number | null; // Player ID holding it
  color: string;
}

export interface GameLevel {
  platforms: Platform[];
  boxes: Box[];
  buttons: Button[];
  doors: Door[];
  keys: Key[];
  spawnPoints: Vector2[];
  goal: Rect;
}
