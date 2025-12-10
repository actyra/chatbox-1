export interface TranscriptionResult {
  text: string
  confidence?: number
  duration?: number
}

export interface STTProvider {
  name: string
  isLoaded: boolean
  load(): Promise<void>
  transcribe(audio: Blob | Float32Array): Promise<TranscriptionResult>
  unload(): void
}

export interface STTConfig {
  model: 'whisper-tiny' | 'whisper-tiny.en' | 'whisper-small' | 'whisper-base'
  language?: string
}

export const DEFAULT_STT_CONFIG: STTConfig = {
  model: 'whisper-tiny.en',
  language: 'en',
}
