import React, { useState } from 'react';
import { GameLoop } from './components/GameLoop';
import { LEVEL_1, COLORS } from './constants';
import { GameStateStatus, Player, Button, Door, Box } from './types';
import { Cat, Play, Users, Trophy, AlertCircle, X } from 'lucide-react';
import { getGameHint } from './services/geminiService';

const App: React.FC = () => {
  const [gameState, setGameState] = useState<GameStateStatus>(GameStateStatus.MENU);
  const [hint, setHint] = useState<string | null>(null);
  const [loadingHint, setLoadingHint] = useState(false);

  const handleGameStart = () => {
    setGameState(GameStateStatus.PLAYING);
    setHint(null);
  };

  const handleGameOver = (status: GameStateStatus) => {
    setGameState(status);
  };

  const handleRequestHint = async (players: Player[], buttons: Button[], doors: Door[], boxes: Box[]) => {
    if (loadingHint) return;
    setLoadingHint(true);
    const hintText = await getGameHint(players, LEVEL_1, buttons, doors, boxes);
    setHint(hintText);
    setLoadingHint(false);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-yellow-100 to-orange-50 flex items-center justify-center p-4 font-sans text-slate-800">
      
      {/* Hint Overlay */}
      {hint && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 max-w-md w-full px-4 animate-bounce-in">
          <div className="bg-white border-2 border-indigo-200 rounded-2xl shadow-xl p-4 flex items-start gap-3">
             <div className="bg-indigo-100 p-2 rounded-full text-indigo-600 shrink-0">
               <Cat size={24} />
             </div>
             <div className="flex-1">
               <h4 className="font-bold text-indigo-900 text-sm mb-1">Game Master says:</h4>
               <p className="text-indigo-800 text-sm leading-relaxed">{hint}</p>
             </div>
             <button onClick={() => setHint(null)} className="text-gray-400 hover:text-gray-600">
               <X size={16} />
             </button>
          </div>
        </div>
      )}

      {gameState === GameStateStatus.MENU && (
        <div className="max-w-md w-full bg-white rounded-3xl shadow-2xl overflow-hidden border-4 border-white transform transition-all hover:scale-105 duration-500">
          <div className="bg-indigo-500 p-8 text-center relative overflow-hidden">
            <div className="absolute top-0 left-0 w-full h-full opacity-10 bg-[radial-gradient(circle,_var(--tw-gradient-stops))] from-white to-transparent"></div>
            <div className="relative z-10">
              <div className="mx-auto bg-white w-20 h-20 rounded-full flex items-center justify-center mb-4 shadow-lg animate-bounce">
                 <Cat size={40} className="text-indigo-500" />
              </div>
              <h1 className="text-4xl font-black text-white tracking-tight mb-2">Meow Park</h1>
              <p className="text-indigo-100 font-medium">Co-op Puzzle Adventure</p>
            </div>
          </div>
          
          <div className="p-8 space-y-4">
            <button 
              onClick={handleGameStart}
              className="w-full py-4 bg-yellow-400 hover:bg-yellow-500 text-yellow-900 font-bold rounded-xl shadow-lg shadow-yellow-200 flex items-center justify-center gap-3 transition-transform active:scale-95"
            >
              <Play size={24} />
              Start Game
            </button>
            
            <div className="bg-slate-50 rounded-xl p-4 border border-slate-100">
              <h3 className="font-bold text-slate-700 mb-2 flex items-center gap-2">
                <Users size={18} /> How to Play
              </h3>
              <ul className="text-sm text-slate-600 space-y-2">
                <li className="flex items-start gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-slate-400 mt-1.5"></span>
                  Use <span className="font-mono bg-white px-1 border rounded text-xs">WASD</span> and <span className="font-mono bg-white px-1 border rounded text-xs">Arrows</span> to control cats.
                </li>
                <li className="flex items-start gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-slate-400 mt-1.5"></span>
                  Work together to push boxes and press buttons.
                </li>
                <li className="flex items-start gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-slate-400 mt-1.5"></span>
                  Reach the goal together!
                </li>
              </ul>
            </div>
          </div>
        </div>
      )}

      {gameState === GameStateStatus.PLAYING && (
        <div className="w-full max-w-5xl animate-fade-in">
          <GameLoop 
             levelData={LEVEL_1} 
             onGameOver={handleGameOver} 
             onRequestHint={handleRequestHint}
          />
        </div>
      )}

      {gameState === GameStateStatus.VICTORY && (
        <div className="text-center animate-pop-in">
           <div className="inline-block p-6 bg-white rounded-full shadow-2xl mb-6 border-4 border-green-100">
              <Trophy size={64} className="text-yellow-400" />
           </div>
           <h2 className="text-5xl font-black text-slate-800 mb-4 text-shadow-sm">Level Clear!</h2>
           <p className="text-xl text-slate-600 mb-8">Great teamwork!</p>
           <button 
              onClick={() => setGameState(GameStateStatus.MENU)}
              className="px-8 py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-full font-bold shadow-xl transition-all hover:-translate-y-1"
           >
             Back to Menu
           </button>
        </div>
      )}
    </div>
  );
};

export default App;
