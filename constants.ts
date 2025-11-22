import { GameLevel } from './types';

export const GRAVITY = 0.6;
export const JUMP_FORCE = -12;
export const MOVE_SPEED = 4;
export const FRICTION = 0.8;
export const MAX_FALL_SPEED = 15;
export const ACCELERATION = 0.8;

export const PLAYER_SIZE = { w: 32, h: 32 };
export const CANVAS_WIDTH = 800;
export const CANVAS_HEIGHT = 450; // 16:9 aspect ratio

export const COLORS = {
  player1: '#3b82f6', // Blue-500
  player1Light: '#93c5fd',
  player2: '#ec4899', // Pink-500
  player2Light: '#f9a8d4',
  ground: '#475569', // Slate-600
  buttonOff: '#ef4444', // Red-500
  buttonOn: '#22c55e', // Green-500
  doorClosed: '#94a3b8', // Slate-400
  doorOpen: '#cbd5e1', // Slate-300 (faded)
  box: '#f59e0b', // Amber-500
  key: '#eab308', // Yellow-500
  goal: '#a855f7', // Purple-500
};

// Mock Level Data
export const LEVEL_1: GameLevel = {
  platforms: [
    // Floor
    { x: 0, y: 400, w: 800, h: 50, type: 'ground' },
    // Walls
    { x: 0, y: 0, w: 20, h: 450, type: 'wall' },
    { x: 780, y: 0, w: 20, h: 450, type: 'wall' },
    // Middle Platform high
    { x: 300, y: 280, w: 200, h: 20, type: 'ground' },
    // Obstacle Wall
    { x: 200, y: 300, w: 30, h: 100, type: 'wall' },
  ],
  boxes: [
    { id: 'b1', x: 400, y: 200, w: 50, h: 50, vx: 0, vy: 0, isGrounded: false, color: COLORS.box }
  ],
  buttons: [
    { id: 'btn1', x: 100, y: 390, w: 40, h: 10, triggerId: 'door1', isPressed: false, color: COLORS.buttonOff },
    { id: 'btn2', x: 450, y: 270, w: 40, h: 10, triggerId: 'door2', isPressed: false, color: COLORS.buttonOff }
  ],
  doors: [
    { id: 'door1', x: 250, y: 300, w: 20, h: 100, isOpen: false, color: COLORS.doorClosed },
    { id: 'door2', x: 600, y: 300, w: 20, h: 100, isOpen: false, color: COLORS.doorClosed }
  ],
  keys: [
    { id: 'key1', x: 380, y: 240, w: 20, h: 20, targetDoorId: 'doorFinal', isCollected: false, holderId: null, color: COLORS.key }
  ],
  spawnPoints: [
    { x: 50, y: 300 },
    { x: 100, y: 300 }
  ],
  goal: { x: 700, y: 320, w: 60, h: 80 }
};