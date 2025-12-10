import { WhisperSTT } from './whisper'
import { DEFAULT_STT_CONFIG, type STTConfig, type STTProvider, type TranscriptionResult } from './types'

export type { STTConfig, STTProvider, TranscriptionResult }
export { DEFAULT_STT_CONFIG }

// Singleton instance for the STT provider
let sttInstance: STTProvider | null = null

export function getSTTProvider(config: STTConfig = DEFAULT_STT_CONFIG): STTProvider {
  if (!sttInstance) {
    sttInstance = new WhisperSTT(config)
  }
  return sttInstance
}

export async function transcribeAudio(
  audio: Blob | Float32Array,
  config: STTConfig = DEFAULT_STT_CONFIG
): Promise<TranscriptionResult> {
  const provider = getSTTProvider(config)
  return await provider.transcribe(audio)
}

export function unloadSTT(): void {
  if (sttInstance) {
    sttInstance.unload()
    sttInstance = null
  }
}

export function isSTTLoaded(): boolean {
  return sttInstance?.isLoaded ?? false
}
