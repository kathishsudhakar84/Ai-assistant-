
import React, { useRef, useEffect } from 'react';
import { useVoiceAssistant } from '../hooks/useVoiceAssistant';
import MicrophoneIcon from './icons/MicrophoneIcon';
import StopIcon from './icons/StopIcon';
import VolumeIcon from './icons/VolumeIcon';
import RetryIcon from './icons/RetryIcon';
import LanguageIcon from './icons/LanguageIcon';
import SpeakerIcon from './icons/SpeakerIcon';
import type { TranscriptEntry } from '../types';
import AudioVisualizer from './AudioVisualizer';

const languageOptions = {
    'auto': 'Auto-detect',
    'en-US': 'English (US)',
    'en-IN': 'English (India)',
    'es-ES': 'Español (España)',
    'fr-FR': 'Français (France)',
    'de-DE': 'Deutsch (Deutschland)',
    'it-IT': 'Italiano (Italia)',
    'pt-BR': 'Português (Brasil)',
    'ja-JP': '日本語 (日本)',
    'ta-IN': 'தமிழ் (இந்தியா)',
};

const TranscriptDisplay: React.FC<{
  transcripts: TranscriptEntry[];
  currentInput: string;
  currentOutput: string;
  isRecording: boolean;
  speakingTranscriptId: string | null;
  speakText: (transcript: TranscriptEntry) => void;
}> = ({ transcripts, currentInput, currentOutput, isRecording, speakingTranscriptId, speakText }) => {
  const endOfMessagesRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endOfMessagesRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [transcripts, currentInput, currentOutput]);

  return (
    <div className="bg-gray-800 rounded-lg p-4 h-80 overflow-y-auto space-y-4">
      {transcripts.map((entry) => (
        <div
          key={entry.id}
          className={`group flex items-end gap-2 ${
            entry.sender === 'user' ? 'justify-end' : 'justify-start'
          }`}
        >
          {entry.sender === 'assistant' && (
             <button
                onClick={() => speakText(entry)}
                disabled={isRecording || !!speakingTranscriptId}
                className="text-gray-400 hover:text-white transition-opacity duration-200 opacity-0 group-hover:opacity-100 disabled:opacity-25 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-cyan-400 rounded-full"
                aria-label="Play audio for this message"
             >
                {speakingTranscriptId === entry.id ? (
                    <div className="w-5 h-5 border-2 border-t-transparent border-cyan-400 rounded-full animate-spin"></div>
                ) : (
                    <SpeakerIcon className="w-5 h-5" />
                )}
             </button>
          )}
          <div
            className={`max-w-xs md:max-w-md p-3 rounded-xl ${
              entry.sender === 'user'
                ? 'bg-blue-600 rounded-br-none'
                : 'bg-gray-600 rounded-bl-none'
            }`}
          >
            <p className="text-white">{entry.text}</p>
          </div>
        </div>
      ))}
      {currentInput && (
        <div className="flex justify-end">
          <div className="max-w-xs md:max-w-md p-3 rounded-xl bg-blue-600/50 rounded-br-none">
            <p className="text-white/70 italic">{currentInput}</p>
          </div>
        </div>
      )}
      {currentOutput && (
        <div className="flex justify-start">
          <div className="max-w-xs md:max-w-md p-3 rounded-xl bg-gray-600/50 rounded-bl-none">
            <p className="text-white/70 italic">{currentOutput}</p>
          </div>
        </div>
      )}
      <div ref={endOfMessagesRef} />
    </div>
  );
};

const ErrorDisplay: React.FC<{ message: string; onRetry: () => void }> = ({ message, onRetry }) => (
    <div className="text-center p-4 bg-red-900/50 border border-red-700 rounded-lg flex flex-col items-center justify-center h-48">
        <p className="text-red-300 mb-4">{message}</p>
        <button
            onClick={onRetry}
            className="flex items-center justify-center px-5 py-2 bg-yellow-500 text-black font-semibold rounded-lg shadow-md hover:bg-yellow-600 transition-colors focus:outline-none focus:ring-2 focus:ring-yellow-400 focus:ring-opacity-75"
            aria-label="Retry connection"
        >
            <RetryIcon className="w-5 h-5 mr-2" />
            Retry
        </button>
    </div>
);

const VoiceAssistant: React.FC = () => {
    const { 
        isRecording, 
        isConnecting, 
        status, 
        transcripts, 
        currentInput, 
        currentOutput, 
        volume, 
        setVolume, 
        language,
        setLanguage,
        error, 
        retryConnection, 
        toggleAssistant,
        speakingTranscriptId,
        speakText
    } = useVoiceAssistant();

    const getStatusIndicatorColor = () => {
        if (error) return 'bg-red-500';
        if (isRecording) return 'bg-green-400';
        if (isConnecting) return 'bg-yellow-400';
        return 'bg-gray-500';
    };

    return (
        <div className="bg-gray-800/50 backdrop-blur-sm p-6 rounded-2xl shadow-2xl border border-gray-700 w-full space-y-6">
            <div className="flex items-center justify-center space-x-3">
                <div className={`w-3 h-3 rounded-full transition-colors ${getStatusIndicatorColor()}`}></div>
                <p className="text-gray-300 font-mono text-sm">{status}</p>
            </div>

            <TranscriptDisplay
              transcripts={transcripts}
              currentInput={currentInput}
              currentOutput={currentOutput}
              isRecording={isRecording}
              speakingTranscriptId={speakingTranscriptId}
              speakText={speakText}
            />

            <div className="pt-2">
                {error ? (
                    <ErrorDisplay message={error} onRetry={retryConnection} />
                ) : (
                    <div className="space-y-4">
                        <div className="flex items-center justify-center space-x-6">
                            <div className="flex items-center space-x-3" title={`Volume: ${Math.round(volume * 100)}%`}>
                                <VolumeIcon className="w-6 h-6 text-gray-400" />
                                <input
                                    type="range"
                                    min="0"
                                    max="1"
                                    step="0.01"
                                    value={volume}
                                    onChange={(e) => setVolume(parseFloat(e.target.value))}
                                    className="w-32 h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-cyan-500"
                                    aria-label="Volume control"
                                />
                            </div>
                            <div className="flex items-center space-x-2">
                                <LanguageIcon className="w-6 h-6 text-gray-400"/>
                                <select 
                                    value={language} 
                                    onChange={e => setLanguage(e.target.value)}
                                    disabled={isRecording || isConnecting}
                                    className="bg-gray-700 border border-gray-600 text-white text-sm rounded-lg focus:ring-cyan-500 focus:border-cyan-500 p-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
                                    aria-label="Select language"
                                >
                                    {Object.entries(languageOptions).map(([code, name]) => (
                                        <option key={code} value={code}>{name}</option>
                                    ))}
                                </select>
                            </div>
                        </div>

                         <div className="flex flex-col justify-center items-center space-y-2 pt-4">
                            <AudioVisualizer isRecording={isRecording} />
                            <button
                                onClick={toggleAssistant}
                                disabled={isConnecting}
                                aria-label={isRecording ? 'Stop assistant' : 'Start assistant'}
                                className={`relative flex items-center justify-center w-24 h-24 rounded-full transition-all duration-300 ease-in-out focus:outline-none focus:ring-4 focus:ring-opacity-50
                                ${isRecording ? 'bg-red-600 hover:bg-red-700 focus:ring-red-500' : 'bg-cyan-500 hover:bg-cyan-600 focus:ring-cyan-400'}
                                ${isConnecting ? 'cursor-not-allowed opacity-50' : ''}
                                `}
                            >
                                {isRecording && <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>}
                                {isConnecting ? (
                                    <div className="w-10 h-10 border-4 border-t-transparent border-white rounded-full animate-spin"></div>
                                ) : isRecording ? (
                                    <StopIcon className="w-10 h-10 text-white" />
                                ) : (
                                    <MicrophoneIcon className="w-10 h-10 text-white" />
                                )}
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default VoiceAssistant;
