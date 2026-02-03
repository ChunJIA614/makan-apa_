import React, { useState, useRef, useEffect } from 'react';
import { Restaurant } from '../types';
import { SOUND_SPIN, SOUND_WIN } from '../constants';

interface SlotMachineProps {
  restaurants: Restaurant[];
  onSpinComplete: (winner: Restaurant) => void;
  isSpinning: boolean;
  setIsSpinning: (state: boolean) => void;
}

// Food emojis for the slot machine reels
const SLOT_SYMBOLS = ['🍜', '🍔', '🍛', '🍕', '🥘', '🍣', '🌮', '🍲', '🍱', '🥡', '🍝', '🍗'];

export const SlotMachine: React.FC<SlotMachineProps> = ({ 
  restaurants, 
  onSpinComplete, 
  isSpinning, 
  setIsSpinning 
}) => {
  const [hasSpun, setHasSpun] = useState(false);
  const [winner, setWinner] = useState<Restaurant | null>(null);
  const [reelPositions, setReelPositions] = useState([0, 0, 0]);
  const [reelStopped, setReelStopped] = useState([false, false, false]);
  const spinIntervalRef = useRef<number | null>(null);
  const audioSpinRef = useRef<HTMLAudioElement | null>(null);
  const audioWinRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    audioSpinRef.current = new Audio(SOUND_SPIN);
    audioWinRef.current = new Audio(SOUND_WIN);
    audioSpinRef.current.loop = true;
  }, []);

  const handleSpinClick = () => {
    if (restaurants.length === 0) return;

    setIsSpinning(true);
    setHasSpun(true);
    setWinner(null);
    setReelStopped([false, false, false]);
    
    if (audioSpinRef.current) audioSpinRef.current.play().catch(() => {});

    const duration = 2500;
    const startTime = Date.now();
    const reelStopTimes = [1200, 1700, 2200];
    const finalPositions = [
      Math.floor(Math.random() * SLOT_SYMBOLS.length),
      Math.floor(Math.random() * SLOT_SYMBOLS.length),
      Math.floor(Math.random() * SLOT_SYMBOLS.length),
    ];

    const animateReels = () => {
      const elapsed = Date.now() - startTime;
      
      setReelPositions(prev => prev.map((pos, i) => {
        if (elapsed >= reelStopTimes[i]) {
          return finalPositions[i];
        }
        return (pos + 1) % SLOT_SYMBOLS.length;
      }));

      setReelStopped(prev => prev.map((stopped, i) => elapsed >= reelStopTimes[i]));

      if (elapsed < duration) {
        spinIntervalRef.current = window.setTimeout(animateReels, 50);
      } else {
        finishSpin();
      }
    };

    animateReels();
  };

  const finishSpin = () => {
    if (audioSpinRef.current) {
      audioSpinRef.current.pause();
      audioSpinRef.current.currentTime = 0;
    }
    
    const winnerIndex = Math.floor(Math.random() * restaurants.length);
    const selectedWinner = restaurants[winnerIndex];
    
    setTimeout(() => {
      setWinner(selectedWinner);
      if (audioWinRef.current) audioWinRef.current.play().catch(() => {});
      setIsSpinning(false);
      onSpinComplete(selectedWinner);
    }, 200);
  };

  if (restaurants.length === 0) {
    return (
      <div className="h-64 w-full flex items-center justify-center">
        <div className="text-center">
          <span className="loading loading-spinner loading-lg text-primary"></span>
          <p className="text-slate-500 mt-4">Finding restaurants nearby...</p>
        </div>
      </div>
    );
  }

  // LANDING STATE - Before first spin
  if (!hasSpun && !isSpinning) {
    return (
      <div className="flex flex-col items-center gap-8 w-full max-w-sm mx-auto">
        {/* Clean Card Design */}
        <div className="w-full bg-white rounded-2xl shadow-lg p-8 text-center">
          <div className="text-6xl mb-4">🍽️</div>
          <h2 className="text-2xl font-bold text-slate-800 mb-2">Ready to decide?</h2>
          <p className="text-slate-500 mb-6">
            Let us pick your next meal from {restaurants.length} nearby restaurants
          </p>
          
          {/* Spin Button */}
          <button 
            onClick={handleSpinClick}
            className="btn btn-primary btn-lg w-full text-white shadow-md"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            Spin to Decide
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-6 w-full max-w-sm mx-auto">
      
      {/* Slot Machine Display */}
      <div className="w-full bg-white rounded-2xl shadow-lg overflow-hidden">
        
        {/* Reels Container */}
        <div className="bg-slate-100 p-6">
          <div className="flex justify-center gap-2">
            {[0, 1, 2].map((reelIndex) => (
              <div 
                key={reelIndex} 
                className={`w-20 h-20 bg-white rounded-xl shadow-inner flex items-center justify-center border-2 transition-all duration-200 ${
                  reelStopped[reelIndex] && !isSpinning ? 'border-primary' : 'border-slate-200'
                }`}
              >
                <span 
                  className={`text-4xl transition-transform ${
                    isSpinning && !reelStopped[reelIndex] ? 'animate-pulse' : ''
                  }`}
                  style={{
                    animation: isSpinning && !reelStopped[reelIndex] ? 'none' : undefined
                  }}
                >
                  {SLOT_SYMBOLS[reelPositions[reelIndex]]}
                </span>
              </div>
            ))}
          </div>
        </div>
        
        {/* Result Section */}
        <div className="p-6">
          {isSpinning ? (
            <div className="text-center">
              <span className="loading loading-dots loading-md text-primary"></span>
              <p className="text-slate-500 mt-2">Finding your match...</p>
            </div>
          ) : winner ? (
            <div className="flex items-start gap-4">
              {winner.imageUrl ? (
                <img src={winner.imageUrl} alt={winner.name} className="w-20 h-20 rounded-xl object-cover flex-shrink-0" />
              ) : (
                <div className="w-20 h-20 rounded-xl bg-slate-100 flex items-center justify-center text-3xl flex-shrink-0">🍽️</div>
              )}
              <div className="flex-1 min-w-0">
                <h3 className="font-bold text-lg text-slate-800 truncate">{winner.name}</h3>
                <div className="flex items-center gap-2 text-sm text-slate-600 mt-1">
                  <span className="text-amber-500">★ {winner.rating || 'New'}</span>
                  <span>•</span>
                  <span>{Array(winner.priceLevel || 1).fill('$').join('')}</span>
                  {winner.isHalal && (
                    <>
                      <span>•</span>
                      <span className="text-green-600">Halal</span>
                    </>
                  )}
                </div>
                <p className="text-xs text-slate-400 truncate mt-1">{winner.vicinity}</p>
              </div>
            </div>
          ) : null}
        </div>
      </div>

      {/* Spin Button */}
      <button 
        onClick={handleSpinClick}
        disabled={isSpinning}
        className={`btn btn-lg w-full shadow-md ${
          isSpinning 
            ? 'btn-disabled' 
            : 'btn-primary text-white'
        }`}
      >
        {isSpinning ? (
          <>
            <span className="loading loading-spinner loading-sm"></span>
            Spinning...
          </>
        ) : (
          <>
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            Spin Again
          </>
        )}
      </button>

    </div>
  );
};