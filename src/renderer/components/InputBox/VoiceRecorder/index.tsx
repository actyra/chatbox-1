import { useCallback, useState } from 'react'
import { VoiceRecorderModal } from './VoiceRecorderModal'
import { useVoiceInput } from './useVoiceInput'

interface VoiceRecorderProps {
  onTranscription: (text: string) => void
  onError?: (error: Error) => void
}

export function useVoiceRecorder(props: VoiceRecorderProps) {
  const { onTranscription, onError } = props
  const [isOpen, setIsOpen] = useState(false)

  const handleTranscription = useCallback(
    (text: string) => {
      setIsOpen(false)
      onTranscription(text)
    },
    [onTranscription]
  )

  const handleError = useCallback(
    (error: Error) => {
      setIsOpen(false)
      onError?.(error)
    },
    [onError]
  )

  const voiceInput = useVoiceInput({
    onTranscription: handleTranscription,
    onError: handleError,
  })

  const openRecorder = useCallback(async () => {
    setIsOpen(true)
    await voiceInput.startRecording()
  }, [voiceInput])

  const closeRecorder = useCallback(() => {
    voiceInput.cancelRecording()
    setIsOpen(false)
  }, [voiceInput])

  const stopAndTranscribe = useCallback(async () => {
    await voiceInput.stopRecording()
  }, [voiceInput])

  const RecorderModal = useCallback(
    () => (
      <VoiceRecorderModal
        opened={isOpen}
        state={voiceInput.state}
        audioLevel={voiceInput.audioLevel}
        onStop={stopAndTranscribe}
        onCancel={closeRecorder}
      />
    ),
    [isOpen, voiceInput.state, voiceInput.audioLevel, stopAndTranscribe, closeRecorder]
  )

  return {
    openRecorder,
    closeRecorder,
    isOpen,
    isRecording: voiceInput.isRecording,
    isProcessing: voiceInput.isProcessing,
    RecorderModal,
  }
}

export { VoiceRecorderModal } from './VoiceRecorderModal'
export { useVoiceInput } from './useVoiceInput'
export type { RecordingState } from './useVoiceInput'
