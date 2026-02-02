import React, { useState, useRef, useEffect } from 'react';
import { Restaurant } from '../types';
import { SOUND_SPIN, SOUND_WIN } from '../constants';

interface SlotMachineProps {
  restaurants: Restaurant[];
  onSpinComplete: (winner: Restaurant) => void;
  isSpinning: boolean;
  setIsSpinning: (state: boolean) => void;
}

export const SlotMachine: React.FC<SlotMachineProps> = ({ 
  restaurants, 
  onSpinComplete, 
  isSpinning, 
  setIsSpinning 
}) => {
  const [displayIndex, setDisplayIndex] = useState(0);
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
    if (audioSpinRef.current) audioSpinRef.current.play().catch(() => {});

    let speed = 50; 
    const duration = 3000;
    const startTime = Date.now();

    const spinStep = () => {
      const elapsed = Date.now() - startTime;
      
      // Randomly jump indices
      setDisplayIndex(Math.floor(Math.random() * restaurants.length));

      if (elapsed < duration) {
        spinIntervalRef.current = window.setTimeout(spinStep, speed);
      } else {
        finishSpin();
      }
    };

    spinStep();
  };

  const finishSpin = () => {
    if (audioSpinRef.current) {
      audioSpinRef.current.pause();
      audioSpinRef.current.currentTime = 0;
    }
    
    const winnerIndex = Math.floor(Math.random() * restaurants.length);
    setDisplayIndex(winnerIndex);
    
    if (audioWinRef.current) audioWinRef.current.play().catch(() => {});
    
    setIsSpinning(false);
    onSpinComplete(restaurants[winnerIndex]);
  };

  const currentIndex = displayIndex;
  const currentItem = restaurants[currentIndex];

  if (restaurants.length === 0) {
    return (
      <div className="h-80 w-full flex items-center justify-center bg-base-200 rounded-3xl border border-base-300">
        <p className="text-gray-400 font-sans text-lg animate-pulse">Searching nearby...</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-8 w-full max-w-sm mx-auto z-10">
      
      {/* THE SLOT MACHINE CARD */}
      <div className="relative w-full aspect-[3/4] bg-base-100 rounded-3xl shadow-2xl overflow-hidden border border-base-200">
        
        {/* Content Container */}
        <div className="absolute inset-0 flex flex-col items-center justify-center p-0">
          
          {/* Image Background - COST SAVING: Only show real photo when NOT spinning */}
          <div className="absolute inset-0 bg-gradient-to-br from-orange-100 to-amber-50">
             {isSpinning ? (
               /* 🎰 SPINNING: Show animated food icons instead of photos ($0 cost!) */
               <div className="w-full h-full flex items-center justify-center animate-pulse">
                 <div className="text-center">
                   <span className="text-9xl block animate-bounce">
                     {['🍜', '🍔', '🍛', '🍕', '🥘', '🍣', '🌮', '🍲'][displayIndex % 8]}
                   </span>
                   <p className="text-2xl font-bold text-orange-500 mt-4 animate-pulse">
                     {currentItem?.name || 'Finding...'}
                   </p>
                 </div>
               </div>
             ) : currentItem?.imageUrl ? (
               /* ✅ WINNER: Only now load the actual photo (1 photo per spin = saves $$$) */
               <img 
                 src={currentItem.imageUrl} 
                 alt={currentItem?.name}
                 className="w-full h-full object-cover"
               />
             ) : (
               <div className="w-full h-full flex items-center justify-center">
                 <span className="text-8xl">🍽️</span>
               </div>
             )}
             {/* Gradient Overlay */}
             <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent"></div>
          </div>

          {/* Text Overlay */}
          <div className="absolute bottom-0 left-0 w-full p-6 text-white text-left z-20">
             <div className={`transition-opacity duration-100 ${isSpinning ? 'opacity-50' : 'opacity-100'}`}>
                <h2 className="text-3xl font-bold leading-tight drop-shadow-md">
                  {currentItem?.name}
                </h2>
                <div className="flex items-center gap-3 mt-2">
                   <div className="flex items-center gap-1 text-orange-400">
                     <span>★</span>
                     <span className="font-bold">{currentItem?.rating || 'New'}</span>
                   </div>
                   <div className="text-gray-300 text-sm">
                      {Array(currentItem?.priceLevel || 1).fill('$').join('')}
                   </div>
                   {currentItem?.isHalal && (
                     <span className="badge badge-success badge-sm text-white border-none">Halal</span>
                   )}
                </div>
                <p className="text-gray-300 text-xs mt-2 truncate">{currentItem?.vicinity || 'Nearby'}</p>
             </div>
          </div>
        
        </div>
      </div>

      {/* ACTION BUTTON */}
      <button 
        onClick={handleSpinClick}
        disabled={isSpinning}
        className={`btn btn-circle btn-lg w-20 h-20 shadow-lg border-none transform transition-all active:scale-95 ${isSpinning ? 'bg-gray-400 cursor-not-allowed' : 'bg-brand-primary hover:bg-orange-600 text-white'}`}
      >
        {isSpinning ? (
          <span className="loading loading-spinner loading-md"></span>
        ) : (
          <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
        )}
      </button>

    </div>
  );
};