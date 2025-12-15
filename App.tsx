
import React from 'react';
import VoiceAssistant from './components/VoiceAssistant';

const getGreeting = () => {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) {
    return 'Good morning';
  }
  if (hour >= 12 && hour < 17) {
    return 'Good afternoon';
  }
  if (hour >= 17 && hour < 21) {
    return 'Good evening';
  }
  return 'Good night';
};

const App: React.FC = () => {
  return (
    <div className="min-h-screen bg-gray-900 text-white flex flex-col items-center justify-center p-4 font-sans">
      <div className="w-full max-w-2xl mx-auto">
        <header className="text-center mb-8">
          <h1 className="text-4xl md:text-5xl font-bold text-cyan-400">
            Jarvis
          </h1>
          <p className="text-xl text-gray-300 mt-4">{getGreeting()}</p>
          <p className="text-gray-400 mt-2">
            Your Personal AI Assistant
          </p>
        </header>
        <main>
          <VoiceAssistant />
        </main>
        <footer className="text-center mt-8 text-gray-500 text-sm">
          <p>Start the conversation by pressing the microphone button.</p>
          <p>Jarvis will listen and respond in real-time.</p>
        </footer>
      </div>
    </div>
  );
};

export default App;
