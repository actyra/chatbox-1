import { useCallback, useRef, useState } from 'react'
import { transcribeAudio, getSTTProvider } from '@/packages/local-stt'

export type RecordingState = 'idle' | 'loading' | 'recording' | 'transcribing'

export interface UseVoiceInputOptions {
  onTranscription?: (text: string) => void
  onError?: (error: Error) => void
}

export interface UseVoiceInputReturn {
  state: RecordingState
  isRecording: boolean
  isProcessing: boolean
  startRecording: () => Promise<void>
  stopRecording: () => Promise<string | null>
  cancelRecording: () => void
  audioLevel: number
}

export function useVoiceInput(options: UseVoiceInputOptions = {}): UseVoiceInputReturn {
  const { onTranscription, onError } = options

  const [state, setState] = useState<RecordingState>('idle')
  const [audioLevel, setAudioLevel] = useState(0)

  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const audioChunksRef = useRef<Blob[]>([])
  const streamRef = useRef<MediaStream | null>(null)
  const analyserRef = useRef<AnalyserNode | null>(null)
  const animationFrameRef = useRef<number | null>(null)

  const cleanup = useCallback(() => {
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current)
      animationFrameRef.current = null
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop())
      streamRef.current = null
    }
    if (analyserRef.current) {
      analyserRef.current = null
    }
    mediaRecorderRef.current = null
    audioChunksRef.current = []
    setAudioLevel(0)
  }, [])

  const updateAudioLevel = useCallback(() => {
    if (!analyserRef.current) return

    const dataArray = new Uint8Array(analyserRef.current.frequencyBinCount)
    analyserRef.current.getByteFrequencyData(dataArray)

    // Calculate average volume level
    const average = dataArray.reduce((sum, value) => sum + value, 0) / dataArray.length
    const normalizedLevel = Math.min(average / 128, 1)
    setAudioLevel(normalizedLevel)

    animationFrameRef.current = requestAnimationFrame(updateAudioLevel)
  }, [])

  const startRecording = useCallback(async () => {
    try {
      // Pre-load the model while requesting microphone permission
      setState('loading')
      const provider = getSTTProvider()

      // Request microphone permission and start loading model in parallel
      const [stream] = await Promise.all([
        navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            sampleRate: 16000,
          },
        }),
        provider.load(),
      ])

      streamRef.current = stream

      // Set up audio analyser for visual feedback
      const audioContext = new AudioContext()
      const source = audioContext.createMediaStreamSource(stream)
      const analyser = audioContext.createAnalyser()
      analyser.fftSize = 256
      source.connect(analyser)
      analyserRef.current = analyser

      // Create MediaRecorder
      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : 'audio/webm'

      const mediaRecorder = new MediaRecorder(stream, { mimeType })
      mediaRecorderRef.current = mediaRecorder
      audioChunksRef.current = []

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data)
        }
      }

      mediaRecorder.start(100) // Collect data every 100ms
      setState('recording')
      updateAudioLevel()
    } catch (error) {
      console.error('[useVoiceInput] Failed to start recording:', error)
      cleanup()
      setState('idle')
      onError?.(error instanceof Error ? error : new Error('Failed to start recording'))
    }
  }, [cleanup, onError, updateAudioLevel])

  const stopRecording = useCallback(async (): Promise<string | null> => {
    if (!mediaRecorderRef.current || state !== 'recording') {
      return null
    }

    const mediaRecorder = mediaRecorderRef.current

    return await new Promise((resolve) => {

      mediaRecorder.onstop = async () => {
        setState('transcribing')

        try {
          const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' })
          cleanup()

          // Check if recording is too short
          if (audioBlob.size < 1000) {
            setState('idle')
            onError?.(new Error('Recording too short'))
            resolve(null)
            return
          }

          const result = await transcribeAudio(audioBlob)
          const text = result.text.trim()

          if (text) {
            onTranscription?.(text)
          }

          setState('idle')
          resolve(text || null)
        } catch (error) {
          console.error('[useVoiceInput] Transcription failed:', error)
          cleanup()
          setState('idle')
          onError?.(error instanceof Error ? error : new Error('Transcription failed'))
          resolve(null)
        }
      }

      mediaRecorder.stop()
    })
  }, [state, cleanup, onTranscription, onError])

  const cancelRecording = useCallback(() => {
    if (mediaRecorderRef.current && state === 'recording') {
      mediaRecorderRef.current.stop()
    }
    cleanup()
    setState('idle')
  }, [state, cleanup])

  return {
    state,
    isRecording: state === 'recording',
    isProcessing: state === 'loading' || state === 'transcribing',
    startRecording,
    stopRecording,
    cancelRecording,
    audioLevel,
  }
}
