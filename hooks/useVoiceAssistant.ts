
import { useState, useRef, useCallback, useEffect } from 'react';
import { GoogleGenAI, Modality, LiveSession, LiveServerMessage } from '@google/genai';
import { decode, decodeAudioData, createPcmBlob } from '../utils/audio';
import { initDb, getTranscripts, addTranscript } from '../utils/db';
import type { TranscriptEntry } from '../types';

const INPUT_SAMPLE_RATE = 16000;
const OUTPUT_SAMPLE_RATE = 24000;
const BUFFER_SIZE = 4096;

const languageMap: { [key: string]: string } = {
    'en-US': 'English',
    'es-ES': 'Spanish',
    'fr-FR': 'French',
    'de-DE': 'German',
    'it-IT': 'Italian',
    'pt-BR': 'Portuguese',
    'ja-JP': 'Japanese',
    'en-IN': 'Indian English',
    'ta-IN': 'Tamil',
};

export const useVoiceAssistant = () => {
  const [isRecording, setIsRecording] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [status, setStatus] = useState('Idle');
  const [transcripts, setTranscripts] = useState<TranscriptEntry[]>([]);
  const [currentInput, setCurrentInput] = useState('');
  const [currentOutput, setCurrentOutput] = useState('');
  const [volume, setVolume] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [language, setLanguage] = useState('auto');
  const [speakingTranscriptId, setSpeakingTranscriptId] = useState<string | null>(null);

  const sessionPromiseRef = useRef<Promise<LiveSession> | null>(null);
  const inputAudioContextRef = useRef<AudioContext | null>(null);
  const outputAudioContextRef = useRef<AudioContext | null>(null);
  const scriptProcessorRef = useRef<ScriptProcessorNode | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const sourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const gainNodeRef = useRef<GainNode | null>(null);
  const nextStartTimeRef = useRef(0);
  
  const currentInputRef = useRef('');
  const currentOutputRef = useRef('');

  useEffect(() => {
    const initializeDatabase = async () => {
      await initDb();
      const initialTranscripts = getTranscripts();
      setTranscripts(initialTranscripts);
    };
    initializeDatabase();
  }, []);

  useEffect(() => {
    currentInputRef.current = currentInput;
  }, [currentInput]);

  useEffect(() => {
    currentOutputRef.current = currentOutput;
  }, [currentOutput]);

  useEffect(() => {
    if (gainNodeRef.current && outputAudioContextRef.current) {
        gainNodeRef.current.gain.setTargetAtTime(volume, outputAudioContextRef.current.currentTime, 0.01);
    }
  }, [volume]);

  const cleanupResources = useCallback(async () => {
    if (sessionPromiseRef.current) {
      const session = await sessionPromiseRef.current;
      session.close();
      sessionPromiseRef.current = null;
    }

    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }

    if (scriptProcessorRef.current) {
        scriptProcessorRef.current.disconnect();
        scriptProcessorRef.current = null;
    }
    
    if (inputAudioContextRef.current && inputAudioContextRef.current.state !== 'closed') {
      await inputAudioContextRef.current.close();
    }
    if (outputAudioContextRef.current && outputAudioContextRef.current.state !== 'closed') {
        sourcesRef.current.forEach(source => source.stop());
        sourcesRef.current.clear();
        if (gainNodeRef.current) {
            gainNodeRef.current.disconnect();
            gainNodeRef.current = null;
        }
        await outputAudioContextRef.current.close();
    }
  }, []);


  const stopAssistant = useCallback(async () => {
    if (!isRecording && !isConnecting) return;

    setStatus('Stopping...');
    await cleanupResources();
    setIsRecording(false);
    setIsConnecting(false);
    setStatus('Idle');
    setCurrentInput('');
    setCurrentOutput('');
    setError(null);
    nextStartTimeRef.current = 0;

  }, [isRecording, isConnecting, cleanupResources]);

  const startAssistant = useCallback(async () => {
    if (isRecording) return;
    setError(null);
    setIsConnecting(true);
    setStatus('Connecting...');

    if (!process.env.API_KEY) {
      setError('API key is not configured. Please ensure the API_KEY environment variable is set.');
      setStatus('Error');
      setIsConnecting(false);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      inputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: INPUT_SAMPLE_RATE });
      outputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: OUTPUT_SAMPLE_RATE });
      
      const gainNode = outputAudioContextRef.current.createGain();
      gainNode.connect(outputAudioContextRef.current.destination);
      gainNodeRef.current = gainNode;
      gainNodeRef.current.gain.value = volume;

      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
      
      let systemInstruction: string;
      if (language === 'auto') {
        systemInstruction = 'You are Jarvis, a multilingual AI assistant. Listen to the user and respond fluently in the same language they are using.';
      } else {
        const languageName = languageMap[language] || 'English';
        systemInstruction = `You are Jarvis, a helpful AI assistant. Please respond in ${languageName}.`;
      }

      sessionPromiseRef.current = ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-09-2025',
        config: {
          responseModalities: [Modality.AUDIO],
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          systemInstruction,
        },
        callbacks: {
          onopen: () => {
            const source = inputAudioContextRef.current!.createMediaStreamSource(stream);
            const scriptProcessor = inputAudioContextRef.current!.createScriptProcessor(BUFFER_SIZE, 1, 1);
            scriptProcessorRef.current = scriptProcessor;

            scriptProcessor.onaudioprocess = (audioProcessingEvent) => {
              const inputData = audioProcessingEvent.inputBuffer.getChannelData(0);
              const pcmBlob = createPcmBlob(inputData);
              if (sessionPromiseRef.current) {
                sessionPromiseRef.current.then((session) => {
                  session.sendRealtimeInput({ media: pcmBlob });
                });
              }
            };
            source.connect(scriptProcessor);
            scriptProcessor.connect(inputAudioContextRef.current!.destination);
            setIsConnecting(false);
            setIsRecording(true);
            setStatus('Listening...');
          },
          onmessage: async (message: LiveServerMessage) => {
            if (message.serverContent?.outputTranscription) {
              const text = message.serverContent.outputTranscription.text;
              setCurrentOutput((prev) => prev + text);
            } else if (message.serverContent?.inputTranscription) {
              const text = message.serverContent.inputTranscription.text;
              setCurrentInput((prev) => prev + text);
            }

            if (message.serverContent?.turnComplete) {
              const userEntry: TranscriptEntry = { id: `user-${Date.now()}`, sender: 'user', text: currentInputRef.current };
              const assistantEntry: TranscriptEntry = { id: `assistant-${Date.now() + 1}`, sender: 'assistant', text: currentOutputRef.current };
          
              addTranscript(userEntry);
              addTranscript(assistantEntry);

              setTranscripts((prev) => [
                ...prev,
                userEntry,
                assistantEntry,
              ]);
              setCurrentInput('');
              setCurrentOutput('');
            }
            
            const base64Audio = message.serverContent?.modelTurn?.parts[0]?.inlineData?.data;
            if (base64Audio) {
              const outputAudioContext = outputAudioContextRef.current!;
              nextStartTimeRef.current = Math.max(nextStartTimeRef.current, outputAudioContext.currentTime);

              const audioBuffer = await decodeAudioData(decode(base64Audio), outputAudioContext, OUTPUT_SAMPLE_RATE, 1);
              const source = outputAudioContext.createBufferSource();
              source.buffer = audioBuffer;
              source.connect(gainNodeRef.current!);
              source.addEventListener('ended', () => sourcesRef.current.delete(source));
              
              source.start(nextStartTimeRef.current);
              nextStartTimeRef.current += audioBuffer.duration;
              sourcesRef.current.add(source);
            }

            if (message.serverContent?.interrupted) {
                sourcesRef.current.forEach(source => source.stop());
                sourcesRef.current.clear();
                nextStartTimeRef.current = 0;
            }
          },
          onerror: async (e: Error) => {
            console.error('API Error:', e);
            setError('A connection error occurred. Please check your network and try again.');
            setStatus('Error');
            await cleanupResources();
            setIsConnecting(false);
            setIsRecording(false);
          },
          onclose: () => {
             // In case of an orderly close not triggered by stopAssistant
            if (isRecording) {
              setStatus('Connection closed.');
              setIsRecording(false);
            }
          },
        },
      });
    } catch (err) {
      console.error('Failed to start assistant:', err);
      let errorMessage = 'An unexpected error occurred.';
      if (err instanceof DOMException && err.name === 'NotAllowedError') {
          errorMessage = 'Microphone access was denied. Please allow microphone permissions in your browser settings and try again.';
      } else if (err instanceof Error) {
          errorMessage = err.message;
      }
      setError(errorMessage);
      setStatus('Error');
      setIsConnecting(false);
      setIsRecording(false);
    }
  }, [isRecording, volume, cleanupResources, language]);

  const speakText = useCallback(async (transcript: TranscriptEntry) => {
    if (speakingTranscriptId) return;
    if (!process.env.API_KEY) {
      setError('API key is not configured to use text-to-speech.');
      return;
    }
  
    setSpeakingTranscriptId(transcript.id);
    let ttsAudioContext: AudioContext | null = null;
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash-preview-tts',
        contents: [{ parts: [{ text: transcript.text }] }],
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: 'Kore' },
            },
          },
        },
      });
  
      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (base64Audio) {
        ttsAudioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: OUTPUT_SAMPLE_RATE });
        const audioBuffer = await decodeAudioData(decode(base64Audio), ttsAudioContext, OUTPUT_SAMPLE_RATE, 1);
        const source = ttsAudioContext.createBufferSource();
        source.buffer = audioBuffer;
        const gainNode = ttsAudioContext.createGain();
        gainNode.gain.value = volume;
        source.connect(gainNode);
        gainNode.connect(ttsAudioContext.destination);
  
        const playbackFinished = new Promise<void>(resolve => {
          source.onended = () => resolve();
        });
        source.start();
        await playbackFinished;
      }
    } catch (e) {
      console.error('TTS Error:', e);
      setError('Failed to play audio. Please try again.');
    } finally {
      if (ttsAudioContext && ttsAudioContext.state !== 'closed') {
        await ttsAudioContext.close();
      }
      setSpeakingTranscriptId(null);
    }
  }, [speakingTranscriptId, volume]);

  const toggleAssistant = () => {
    if (error) return; // Disallow toggling when in an error state
    if (isRecording || isConnecting) {
      stopAssistant();
    } else {
      startAssistant();
    }
  };

  const retryConnection = useCallback(() => {
    startAssistant();
  }, [startAssistant]);

  return { isRecording, isConnecting, status, transcripts, currentInput, currentOutput, volume, setVolume, language, setLanguage, error, retryConnection, toggleAssistant, speakingTranscriptId, speakText };
};
