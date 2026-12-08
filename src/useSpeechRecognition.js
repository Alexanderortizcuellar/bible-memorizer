import { useState, useRef, useEffect, useCallback } from 'react';

function getSpeechRecognitionCtor() {
  if (typeof window === 'undefined') return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

export function useSpeechRecognition({ lang = 'en-US', onWords }) {
  const isSupported = Boolean(getSpeechRecognitionCtor());

  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [speechError, setSpeechError] = useState(null);

  const recognitionRef = useRef(null);
  const shouldListenRef = useRef(false);
  const consumedMapRef = useRef(new Map());
  const restartTimerRef = useRef(null);
  const onWordsRef = useRef(onWords);
  const langRef = useRef(lang);

  useEffect(() => {
    onWordsRef.current = onWords;
  }, [onWords]);

  useEffect(() => {
    langRef.current = lang;
  }, [lang]);

  const stopListening = useCallback(() => {
    shouldListenRef.current = false;
    if (restartTimerRef.current) {
      clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null;
        recognitionRef.current.stop();
      } catch {
        // Ignore if already stopped
      }
      recognitionRef.current = null;
    }
    setIsListening(false);
  }, []);

  const startSession = useCallback(() => {
    const launch = () => {
      const Ctor = getSpeechRecognitionCtor();
      if (!Ctor) {
        setSpeechError('Speech recognition is not supported in this browser. Try Chrome, Edge, or Safari.');
        return;
      }

      if (recognitionRef.current) {
        try {
          recognitionRef.current.onend = null;
          recognitionRef.current.abort();
        } catch {
          // Ignore cleanup errors
        }
        recognitionRef.current = null;
      }

      consumedMapRef.current = new Map();

      const recognition = new Ctor();
      recognition.lang = langRef.current;
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => {
        setIsListening(true);
        setSpeechError(null);
      };

      recognition.onresult = (event) => {
        let latestDisplay = '';

        for (let r = event.resultIndex; r < event.results.length; r++) {
          const result = event.results[r];
          const rawText = result[0]?.transcript || '';
          latestDisplay = rawText.trim();

          const words = latestDisplay.split(/\s+/).filter(Boolean);
          const alreadyConsumed = consumedMapRef.current.get(r) || 0;
          const pendingWords = words.slice(alreadyConsumed);

          if (pendingWords.length > 0 && onWordsRef.current) {
            const matched = onWordsRef.current(pendingWords) || 0;
            if (matched > 0) {
              consumedMapRef.current.set(r, alreadyConsumed + matched);
            }
          }

          if (result.isFinal) {
            consumedMapRef.current.set(r, words.length);
          }
        }

        if (latestDisplay) {
          setTranscript(latestDisplay);
        }
      };

      recognition.onerror = (event) => {
        if (event.error === 'no-speech' || event.error === 'aborted') {
          return;
        }

        let message = `Speech error: ${event.error}`;
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          message = 'Microphone permission denied. Please allow access and try again.';
        } else if (event.error === 'audio-capture') {
          message = 'No microphone was found on this device.';
        } else if (event.error === 'network') {
          message = 'Network error while connecting to the browser speech service.';
        }

        setSpeechError(message);
        shouldListenRef.current = false;
        setIsListening(false);
      };

      recognition.onend = () => {
        recognitionRef.current = null;
        if (shouldListenRef.current) {
          // Browser speech API often ends after silence; seamlessly restart while active
          restartTimerRef.current = setTimeout(() => {
            if (shouldListenRef.current) {
              launch();
            }
          }, 150);
        } else {
          setIsListening(false);
        }
      };

      recognitionRef.current = recognition;
      try {
        recognition.start();
      } catch {
        setSpeechError('Could not start microphone. Please tap again.');
        shouldListenRef.current = false;
        setIsListening(false);
      }
    };

    launch();
  }, []);

  const startListening = useCallback(() => {
    setSpeechError(null);
    shouldListenRef.current = true;
    startSession();
  }, [startSession]);

  const toggleListening = useCallback(() => {
    if (shouldListenRef.current) {
      stopListening();
    } else {
      startListening();
    }
  }, [startListening, stopListening]);

  const resetTranscript = useCallback(() => {
    setTranscript('');
    setSpeechError(null);
    consumedMapRef.current = new Map();
  }, []);

  useEffect(() => {
    return () => {
      shouldListenRef.current = false;
      if (restartTimerRef.current) {
        clearTimeout(restartTimerRef.current);
      }
      if (recognitionRef.current) {
        try {
          recognitionRef.current.onend = null;
          recognitionRef.current.abort();
        } catch {
          // Ignore unmount cleanup errors
        }
      }
    };
  }, []);

  return {
    isSupported,
    isListening,
    transcript,
    speechError,
    startListening,
    stopListening,
    toggleListening,
    resetTranscript
  };
}
