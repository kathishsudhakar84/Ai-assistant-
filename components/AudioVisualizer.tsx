
import React from 'react';

const AudioVisualizer: React.FC<{ isRecording: boolean }> = ({ isRecording }) => {
  const bars = [0, 0.2, 0.4, 0.1, 0.5, 0.3, 0];

  return (
    <div className="flex justify-center items-center h-10 space-x-1.5" aria-hidden="true">
      {bars.map((delay, index) => (
        <div
          key={index}
          className={`w-1.5 rounded-full transition-all duration-300 ${
            isRecording ? 'bg-cyan-400' : 'bg-gray-600'
          }`}
          style={{
            height: isRecording ? '100%' : '4px',
            transformOrigin: 'bottom',
            animation: isRecording
              ? `sound-wave 0.8s ${delay}s infinite alternate ease-in-out`
              : 'none',
          }}
        />
      ))}
    </div>
  );
};

export default AudioVisualizer;
