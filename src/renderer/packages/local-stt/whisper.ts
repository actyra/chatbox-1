import { pipeline, type AutomaticSpeechRecognitionPipeline } from '@huggingface/transformers'
import type { STTProvider, TranscriptionResult, STTConfig } from './types'

const MODEL_MAP: Record<STTConfig['model'], string> = {
  'whisper-tiny': 'Xenova/whisper-tiny',
  'whisper-tiny.en': 'Xenova/whisper-tiny.en',
  'whisper-small': 'Xenova/whisper-small',
  'whisper-base': 'Xenova/whisper-base',
}

export class WhisperSTT implements STTProvider {
  public name = 'Whisper (Local)'
  public isLoaded = false

  private transcriber: AutomaticSpeechRecognitionPipeline | null = null
  private modelId: string
  private loadingPromise: Promise<void> | null = null

  constructor(config: STTConfig) {
    this.modelId = MODEL_MAP[config.model] || MODEL_MAP['whisper-tiny.en']
  }

  async load(): Promise<void> {
    if (this.isLoaded && this.transcriber) {
      return
    }

    // Prevent multiple simultaneous loads
    if (this.loadingPromise) {
      return await this.loadingPromise
    }

    this.loadingPromise = this._doLoad()
    return await this.loadingPromise
  }

  private async _doLoad(): Promise<void> {
    try {
      console.log(`[WhisperSTT] Loading model: ${this.modelId}`)
      this.transcriber = await pipeline('automatic-speech-recognition', this.modelId, {
        dtype: 'fp32',
        device: 'wasm',
      })
      this.isLoaded = true
      console.log('[WhisperSTT] Model loaded successfully')
    } catch (error) {
      console.error('[WhisperSTT] Failed to load model:', error)
      this.loadingPromise = null
      throw error
    }
  }

  async transcribe(audio: Blob | Float32Array): Promise<TranscriptionResult> {
    if (!this.transcriber) {
      await this.load()
    }

    if (!this.transcriber) {
      throw new Error('Whisper model not loaded')
    }

    let audioData: Float32Array

    if (audio instanceof Blob) {
      audioData = await this.blobToFloat32Array(audio)
    } else {
      audioData = audio
    }

    console.log('[WhisperSTT] Transcribing audio...')
    const startTime = performance.now()

    const result = await this.transcriber(audioData, {
      return_timestamps: false,
      chunk_length_s: 30,
      stride_length_s: 5,
    })

    const duration = performance.now() - startTime
    console.log(`[WhisperSTT] Transcription completed in ${duration.toFixed(0)}ms`)

    // Handle both single result and array result
    const text = Array.isArray(result) ? result[0]?.text || '' : result.text || ''

    return {
      text: text.trim(),
      duration,
    }
  }

  private async blobToFloat32Array(blob: Blob): Promise<Float32Array> {
    const arrayBuffer = await blob.arrayBuffer()
    const audioContext = new AudioContext({ sampleRate: 16000 })

    try {
      const audioBuffer = await audioContext.decodeAudioData(arrayBuffer)
      // Get mono audio data (use first channel)
      const channelData = audioBuffer.getChannelData(0)

      // Resample to 16kHz if needed
      if (audioBuffer.sampleRate !== 16000) {
        return this.resampleAudio(channelData, audioBuffer.sampleRate, 16000)
      }

      return channelData
    } finally {
      await audioContext.close()
    }
  }

  private resampleAudio(audioData: Float32Array, fromRate: number, toRate: number): Float32Array {
    const ratio = fromRate / toRate
    const newLength = Math.round(audioData.length / ratio)
    const result = new Float32Array(newLength)

    for (let i = 0; i < newLength; i++) {
      const srcIndex = i * ratio
      const srcIndexFloor = Math.floor(srcIndex)
      const srcIndexCeil = Math.min(srcIndexFloor + 1, audioData.length - 1)
      const t = srcIndex - srcIndexFloor
      result[i] = audioData[srcIndexFloor] * (1 - t) + audioData[srcIndexCeil] * t
    }

    return result
  }

  unload(): void {
    this.transcriber = null
    this.isLoaded = false
    this.loadingPromise = null
    console.log('[WhisperSTT] Model unloaded')
  }
}
