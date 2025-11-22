import React, { useEffect, useRef, useState, useCallback } from 'react';
import { 
  GameLevel, Player, Platform, Vector2, Rect, Box, Button, Door, Key, GameStateStatus 
} from '../types';
import { 
  GRAVITY, JUMP_FORCE, MOVE_SPEED, FRICTION, MAX_FALL_SPEED, PLAYER_SIZE, 
  COLORS, CANVAS_WIDTH, CANVAS_HEIGHT, ACCELERATION 
} from '../constants';
import { Gamepad2, RefreshCw, ArrowUp, ArrowLeft, ArrowRight, Sparkles } from 'lucide-react';

interface GameLoopProps {
  levelData: GameLevel;
  onGameOver: (status: GameStateStatus) => void;
  onRequestHint: (players: Player[], buttons: Button[], doors: Door[], boxes: Box[]) => void;
}

// Helper for collision detection
const checkAABB = (r1: Rect, r2: Rect) => {
  return (
    r1.x < r2.x + r2.w &&
    r1.x + r1.w > r2.x &&
    r1.y < r2.y + r2.h &&
    r1.y + r1.h > r2.y
  );
};

export const GameLoop: React.FC<GameLoopProps> = ({ levelData, onGameOver, onRequestHint }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const requestRef = useRef<number>();
  
  // Game State Refs (Mutable for performance)
  const playersRef = useRef<Player[]>([
    { id: 1, x: levelData.spawnPoints[0].x, y: levelData.spawnPoints[0].y, w: PLAYER_SIZE.w, h: PLAYER_SIZE.h, vx: 0, vy: 0, isGrounded: false, facingRight: true, color: COLORS.player1, name: 'Blue', active: true },
    { id: 2, x: levelData.spawnPoints[1].x, y: levelData.spawnPoints[1].y, w: PLAYER_SIZE.w, h: PLAYER_SIZE.h, vx: 0, vy: 0, isGrounded: false, facingRight: true, color: COLORS.player2, name: 'Pink', active: false }
  ]);
  
  const buttonsRef = useRef<Button[]>(JSON.parse(JSON.stringify(levelData.buttons)));
  const doorsRef = useRef<Door[]>(JSON.parse(JSON.stringify(levelData.doors)));
  const boxesRef = useRef<Box[]>(JSON.parse(JSON.stringify(levelData.boxes)));
  const keysRef = useRef<Key[]>(JSON.parse(JSON.stringify(levelData.keys)));
  
  // Input State
  const keysPressed = useRef<{ [key: string]: boolean }>({});
  const [activePlayerId, setActivePlayerId] = useState<number>(1); // For single player switching

  // --- PHYSICS ENGINE ---
  const updatePhysics = () => {
    const players = playersRef.current;
    const boxes = boxesRef.current;
    
    // 1. Apply Controls
    players.forEach(p => {
      // Desktop Controls: WASD for P1, Arrows for P2
      // Mobile/Simulated: Check 'active' status and map universal keys to that player
      let moveDir = 0;
      let jump = false;

      if (p.id === 1) {
        if (keysPressed.current['a'] || (p.active && keysPressed.current['ArrowLeft'])) moveDir = -1;
        if (keysPressed.current['d'] || (p.active && keysPressed.current['ArrowRight'])) moveDir = 1;
        if ((keysPressed.current['w'] || (p.active && keysPressed.current['ArrowUp'])) && p.isGrounded) jump = true;
      } else {
        if (keysPressed.current['ArrowLeft'] && !players[0].active) moveDir = -1; // Fallback if P1 not active
        if (keysPressed.current['ArrowRight'] && !players[0].active) moveDir = 1;
        if (keysPressed.current['ArrowUp'] && !players[0].active && p.isGrounded) jump = true;
        
        // If we are in split keyboard mode (both active implied by inputs), handle separately? 
        // For now, simplified: keys map to specific players if present, or active player gets arrow keys.
        if (keysPressed.current['ArrowLeft'] && !p.active && players[0].active) { /* P2 specific keys if implemented */ }
      }

      // Apply movement force
      if (moveDir !== 0) {
        p.vx += moveDir * ACCELERATION;
        p.facingRight = moveDir > 0;
      } else {
        p.vx *= FRICTION;
      }
      
      // Clamp speed
      p.vx = Math.max(Math.min(p.vx, MOVE_SPEED), -MOVE_SPEED);

      // Apply Jump
      if (jump) {
        p.vy = JUMP_FORCE;
        p.isGrounded = false;
      }

      // Gravity
      p.vy += GRAVITY;
      p.vy = Math.min(p.vy, MAX_FALL_SPEED);
    });

    // 2. Box Physics (Gravity & Friction)
    boxes.forEach(b => {
      b.vy += GRAVITY;
      b.vx *= FRICTION; // High friction for heavy boxes
    });

    // 3. Move & Collide (Players)
    players.forEach(p => {
      // X Movement
      p.x += p.vx;
      handleCollisions(p, 'x');
      
      // Y Movement
      p.y += p.vy;
      p.isGrounded = false; // Assume falling until proven otherwise
      handleCollisions(p, 'y');
      
      // Map boundaries
      if (p.x < 0) p.x = 0;
      if (p.x > CANVAS_WIDTH - p.w) p.x = CANVAS_WIDTH - p.w;
      if (p.y > CANVAS_HEIGHT + 100) { // Fell off
        resetLevel();
      }
    });

    // 4. Move & Collide (Boxes)
    boxes.forEach(b => {
       b.x += b.vx;
       handleBoxCollisions(b, 'x');
       b.y += b.vy;
       b.isGrounded = false;
       handleBoxCollisions(b, 'y');
    });

    // 5. Interactions
    // Buttons
    const buttons = buttonsRef.current;
    const doors = doorsRef.current;
    
    buttons.forEach(btn => {
      // Check if any player or box is on the button
      const isPressed = 
        players.some(p => checkAABB(p, btn)) || 
        boxes.some(b => checkAABB(b, btn));
      
      btn.isPressed = isPressed;
      
      // Open/Close associated door
      const door = doors.find(d => d.id === btn.triggerId);
      if (door) {
        door.isOpen = isPressed;
      }
    });

    // Keys
    const keys = keysRef.current;
    keys.forEach(key => {
       if (!key.isCollected) {
         const collector = players.find(p => checkAABB(p, key));
         if (collector) {
           key.isCollected = true;
           key.holderId = collector.id;
         }
       }
    });

    // Goal
    const allPlayersAtGoal = players.every(p => checkAABB(p, levelData.goal));
    if (allPlayersAtGoal) {
      onGameOver(GameStateStatus.VICTORY);
    }
  };

  const handleCollisions = (entity: Player | Box, axis: 'x' | 'y') => {
    const platforms = levelData.platforms;
    const doors = doorsRef.current.filter(d => !d.isOpen); // Closed doors are walls
    const boxes = boxesRef.current;

    const collidables = [...platforms, ...doors, ...boxes];

    for (const obstacle of collidables) {
      if (obstacle === entity) continue; // Don't collide with self

      if (checkAABB(entity, obstacle)) {
        if (axis === 'x') {
          if (entity.vx > 0) { // Moving right
            entity.x = obstacle.x - entity.w;
          } else if (entity.vx < 0) { // Moving left
            entity.x = obstacle.x + obstacle.w;
          }
          
          // If it's a player hitting a box, try to push it
          if ('id' in entity && 'color' in entity && (entity as Player).id) {
             if (boxes.includes(obstacle as Box)) {
                const box = obstacle as Box;
                // Push box
                box.vx = entity.vx * 0.8; // Transfer momentum
             }
          }
          
          entity.vx = 0;
        } else { // axis === 'y'
          if (entity.vy > 0) { // Falling
            entity.y = obstacle.y - entity.h;
            entity.isGrounded = true;
            entity.vy = 0;
          } else if (entity.vy < 0) { // Jumping up
            entity.y = obstacle.y + obstacle.h;
            entity.vy = 0;
          }
        }
      }
    }
  };

  const handleBoxCollisions = (box: Box, axis: 'x' | 'y') => {
     const platforms = levelData.platforms;
     const doors = doorsRef.current.filter(d => !d.isOpen);
     const otherBoxes = boxesRef.current.filter(b => b !== box);
     
     const collidables = [...platforms, ...doors, ...otherBoxes];

     for (const obstacle of collidables) {
       if (checkAABB(box, obstacle)) {
         if (axis === 'x') {
           if (box.vx > 0) box.x = obstacle.x - box.w;
           else if (box.vx < 0) box.x = obstacle.x + obstacle.w;
           box.vx = 0;
         } else {
           if (box.vy > 0) {
             box.y = obstacle.y - box.h;
             box.isGrounded = true;
             box.vy = 0;
           } else if (box.vy < 0) {
             box.y = obstacle.y + obstacle.h;
             box.vy = 0;
           }
         }
       }
     }
  };

  const resetLevel = () => {
     playersRef.current.forEach((p, i) => {
       p.x = levelData.spawnPoints[i].x;
       p.y = levelData.spawnPoints[i].y;
       p.vx = 0;
       p.vy = 0;
     });
     boxesRef.current = JSON.parse(JSON.stringify(levelData.boxes));
     buttonsRef.current = JSON.parse(JSON.stringify(levelData.buttons));
     doorsRef.current = JSON.parse(JSON.stringify(levelData.doors));
  };

  // --- RENDER ---
  const draw = (ctx: CanvasRenderingContext2D) => {
    // Clear
    ctx.fillStyle = '#fefce8';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    // Goal
    ctx.fillStyle = COLORS.goal;
    ctx.strokeStyle = '#7e22ce';
    ctx.lineWidth = 2;
    const goal = levelData.goal;
    ctx.strokeRect(goal.x, goal.y, goal.w, goal.h);
    ctx.globalAlpha = 0.2;
    ctx.fillRect(goal.x, goal.y, goal.w, goal.h);
    ctx.globalAlpha = 1.0;
    ctx.fillStyle = '#7e22ce';
    ctx.font = '16px sans-serif';
    ctx.fillText("GOAL", goal.x + 10, goal.y - 10);

    // Buttons
    buttonsRef.current.forEach(b => {
      ctx.fillStyle = b.isPressed ? COLORS.buttonOn : b.color;
      ctx.fillRect(b.x, b.y + (b.isPressed ? 5 : 0), b.w, b.h - (b.isPressed ? 5 : 0));
    });

    // Doors
    doorsRef.current.forEach(d => {
      if (d.isOpen) {
         ctx.strokeStyle = d.color;
         ctx.setLineDash([5, 5]);
         ctx.strokeRect(d.x, d.y, d.w, d.h);
         ctx.setLineDash([]);
      } else {
         ctx.fillStyle = d.color;
         ctx.fillRect(d.x, d.y, d.w, d.h);
         // Door detail
         ctx.fillStyle = '#475569';
         ctx.beginPath();
         ctx.arc(d.x + d.w/2, d.y + d.h/2, 4, 0, Math.PI*2);
         ctx.fill();
      }
    });

    // Platforms
    levelData.platforms.forEach(p => {
      ctx.fillStyle = COLORS.ground;
      // Rounded corners for ground
      if (p.type === 'ground') {
          ctx.beginPath();
          ctx.roundRect(p.x, p.y, p.w, p.h, 5);
          ctx.fill();
      } else {
          ctx.fillRect(p.x, p.y, p.w, p.h);
      }
    });

    // Boxes
    boxesRef.current.forEach(b => {
      ctx.fillStyle = b.color;
      ctx.fillRect(b.x, b.y, b.w, b.h);
      // Box detail
      ctx.strokeStyle = '#b45309';
      ctx.lineWidth = 2;
      ctx.strokeRect(b.x + 5, b.y + 5, b.w - 10, b.h - 10);
      
      // Eyes
      ctx.fillStyle = 'white';
      ctx.beginPath(); ctx.arc(b.x + 15, b.y + 20, 4, 0, Math.PI*2); ctx.fill();
      ctx.beginPath(); ctx.arc(b.x + 35, b.y + 20, 4, 0, Math.PI*2); ctx.fill();
      ctx.fillStyle = 'black';
      ctx.beginPath(); ctx.arc(b.x + 15 + (b.vx > 0 ? 1 : -1), b.y + 20, 1.5, 0, Math.PI*2); ctx.fill();
      ctx.beginPath(); ctx.arc(b.x + 35 + (b.vx > 0 ? 1 : -1), b.y + 20, 1.5, 0, Math.PI*2); ctx.fill();
    });
    
    // Keys
    keysRef.current.forEach(k => {
      if (!k.isCollected) {
         ctx.fillStyle = k.color;
         ctx.beginPath();
         ctx.arc(k.x + k.w/2, k.y + k.h/2, k.w/2, 0, Math.PI*2);
         ctx.fill();
         // Floating animation
         k.y = k.y + Math.sin(Date.now() / 200) * 0.5;
      }
    });

    // Players
    playersRef.current.forEach(p => {
      // Shadow
      ctx.fillStyle = 'rgba(0,0,0,0.2)';
      ctx.beginPath();
      ctx.ellipse(p.x + p.w/2, p.y + p.h, p.w/2, 4, 0, 0, Math.PI*2);
      ctx.fill();

      ctx.fillStyle = p.color;
      
      // Body (Squash and stretch?)
      let dw = p.w;
      let dh = p.h;
      let dx = p.x;
      let dy = p.y;
      
      // Simple visual squash
      if (Math.abs(p.vy) > 2) { dw -= 4; dh += 4; dx += 2; dy -= 4; }
      if (p.isGrounded && Math.abs(p.vx) > 0.1) {
          // Walking bob
          dy += Math.sin(Date.now() / 100) * 2;
      }

      ctx.beginPath();
      ctx.roundRect(dx, dy, dw, dh, 8);
      ctx.fill();
      
      // Active Indicator
      if (p.active && playersRef.current.length > 1) {
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.stroke();
        
        // Triangle indicator above head
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.moveTo(dx + dw/2, dy - 15);
        ctx.lineTo(dx + dw/2 - 5, dy - 25);
        ctx.lineTo(dx + dw/2 + 5, dy - 25);
        ctx.fill();
      }

      // Face
      ctx.fillStyle = '#fff';
      const eyeOffsetX = p.facingRight ? 6 : -6;
      // Eyes
      ctx.beginPath(); ctx.arc(dx + dw/2 + eyeOffsetX - 6, dy + 12, 4, 0, Math.PI*2); ctx.fill();
      ctx.beginPath(); ctx.arc(dx + dw/2 + eyeOffsetX + 6, dy + 12, 4, 0, Math.PI*2); ctx.fill();
      ctx.fillStyle = '#000';
      ctx.beginPath(); ctx.arc(dx + dw/2 + eyeOffsetX - 6, dy + 12, 1.5, 0, Math.PI*2); ctx.fill();
      ctx.beginPath(); ctx.arc(dx + dw/2 + eyeOffsetX + 6, dy + 12, 1.5, 0, Math.PI*2); ctx.fill();
      
      // Ears
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.moveTo(dx + 4, dy + 2);
      ctx.lineTo(dx + 4, dy - 8);
      ctx.lineTo(dx + 14, dy + 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(dx + dw - 4, dy + 2);
      ctx.lineTo(dx + dw - 4, dy - 8);
      ctx.lineTo(dx + dw - 14, dy + 2);
      ctx.fill();
      
      // Holding key?
      const heldKey = keysRef.current.find(k => k.holderId === p.id);
      if (heldKey) {
         ctx.fillStyle = heldKey.color;
         ctx.beginPath();
         ctx.arc(dx + dw/2 + (p.facingRight ? 15 : -15), dy + 20, 6, 0, Math.PI*2);
         ctx.fill();
      }
    });
  };

  const animate = useCallback(() => {
    updatePhysics();
    const canvas = canvasRef.current;
    if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) draw(ctx);
    }
    requestRef.current = requestAnimationFrame(animate);
  }, [levelData, onGameOver]); // Dependencies usually empty for loop, but these refs are stable

  useEffect(() => {
    requestRef.current = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(requestRef.current!);
  }, [animate]);

  // Input Listeners
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => { keysPressed.current[e.key] = true; };
    const handleKeyUp = (e: KeyboardEvent) => { keysPressed.current[e.key] = false; };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  // Touch Controls (Exposed via global keysPressed for simplicity)
  const handleTouchStart = (key: string) => { keysPressed.current[key] = true; };
  const handleTouchEnd = (key: string) => { keysPressed.current[key] = false; };
  
  const toggleActivePlayer = () => {
     const players = playersRef.current;
     const currentIndex = players.findIndex(p => p.active);
     const nextIndex = (currentIndex + 1) % players.length;
     
     players.forEach((p, i) => p.active = i === nextIndex);
     setActivePlayerId(players[nextIndex].id);
  };

  const handleGetHint = () => {
     onRequestHint(playersRef.current, buttonsRef.current, doorsRef.current, boxesRef.current);
  };

  return (
    <div className="relative w-full max-w-3xl mx-auto aspect-video bg-gray-800 rounded-xl overflow-hidden shadow-2xl border-4 border-gray-700">
      <canvas
        ref={canvasRef}
        width={CANVAS_WIDTH}
        height={CANVAS_HEIGHT}
        className="w-full h-full object-contain bg-yellow-50"
      />
      
      {/* Top Bar UI */}
      <div className="absolute top-4 left-4 right-4 flex justify-between items-start pointer-events-none">
        <div className="flex gap-2 pointer-events-auto">
           <button 
             onClick={resetLevel}
             className="bg-white/90 p-2 rounded-full shadow hover:bg-white transition-colors text-gray-700"
             title="Restart Level"
           >
             <RefreshCw size={20} />
           </button>
           <button
             onClick={handleGetHint}
             className="bg-indigo-100/90 p-2 rounded-full shadow hover:bg-indigo-200 transition-colors text-indigo-700 flex items-center gap-1 px-3"
           >
             <Sparkles size={18} />
             <span className="text-sm font-bold hidden sm:inline">Hint</span>
           </button>
        </div>
        <div className="bg-black/50 text-white px-3 py-1 rounded-full text-sm backdrop-blur-sm">
           Level 1
        </div>
      </div>

      {/* Mobile Controls Overlay */}
      <div className="absolute bottom-4 left-4 right-4 flex justify-between items-end pointer-events-auto sm:hidden">
        <div className="flex gap-2">
           <button 
             onTouchStart={() => handleTouchStart('ArrowLeft')} onTouchEnd={() => handleTouchEnd('ArrowLeft')}
             className="w-14 h-14 bg-white/30 backdrop-blur-md rounded-full flex items-center justify-center active:bg-white/50 border border-white/40 text-white"
           >
             <ArrowLeft size={28} />
           </button>
           <button 
             onTouchStart={() => handleTouchStart('ArrowRight')} onTouchEnd={() => handleTouchEnd('ArrowRight')}
             className="w-14 h-14 bg-white/30 backdrop-blur-md rounded-full flex items-center justify-center active:bg-white/50 border border-white/40 text-white"
           >
             <ArrowRight size={28} />
           </button>
        </div>
        
        <div className="flex gap-4">
           <button 
             onClick={toggleActivePlayer}
             className="w-12 h-12 bg-purple-500/80 rounded-full flex items-center justify-center text-white font-bold shadow-lg border-2 border-purple-300"
           >
             P{activePlayerId}
           </button>
           <button 
             onTouchStart={() => handleTouchStart('ArrowUp')} onTouchEnd={() => handleTouchEnd('ArrowUp')}
             className="w-16 h-16 bg-blue-500/80 rounded-full flex items-center justify-center active:bg-blue-600 shadow-lg border-2 border-blue-300 text-white"
           >
             <ArrowUp size={32} />
           </button>
        </div>
      </div>

      {/* Desktop Hint */}
      <div className="absolute bottom-2 left-1/2 -translate-x-1/2 text-gray-400 text-xs hidden sm:block pointer-events-none opacity-50">
        WASD (P1) • Arrows (P2) • Jump on Heads to stack!
      </div>
    </div>
  );
};
