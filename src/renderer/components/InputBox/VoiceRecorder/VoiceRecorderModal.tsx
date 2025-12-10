import { ActionIcon, Box, Loader, Modal, Stack, Text } from '@mantine/core'
import { IconMicrophone, IconPlayerStop, IconX } from '@tabler/icons-react'
import { useCallback, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { ScalableIcon } from '@/components/ScalableIcon'
import type { RecordingState } from './useVoiceInput'

interface VoiceRecorderModalProps {
  opened: boolean
  state: RecordingState
  audioLevel: number
  onStop: () => void
  onCancel: () => void
}

export function VoiceRecorderModal({ opened, state, audioLevel, onStop, onCancel }: VoiceRecorderModalProps) {
  const { t } = useTranslation()

  // Handle escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && opened) {
        onCancel()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [opened, onCancel])

  const getStatusText = useCallback(() => {
    switch (state) {
      case 'loading':
        return t('Loading speech recognition model...')
      case 'recording':
        return t('Listening... Click to stop')
      case 'transcribing':
        return t('Transcribing...')
      default:
        return ''
    }
  }, [state, t])

  const pulseScale = 1 + audioLevel * 0.3

  return (
    <Modal
      opened={opened}
      onClose={onCancel}
      centered
      withCloseButton={false}
      size="xs"
      padding="xl"
      radius="lg"
      overlayProps={{
        backgroundOpacity: 0.5,
        blur: 3,
      }}
    >
      <Stack align="center" gap="lg">
        <Box pos="relative">
          {/* Pulse animation ring */}
          {state === 'recording' && (
            <Box
              pos="absolute"
              top="50%"
              left="50%"
              style={{
                transform: `translate(-50%, -50%) scale(${pulseScale})`,
                transition: 'transform 0.1s ease-out',
              }}
            >
              <Box
                w={100}
                h={100}
                style={{
                  borderRadius: '50%',
                  backgroundColor: 'rgba(255, 59, 48, 0.2)',
                }}
              />
            </Box>
          )}

          {/* Main button */}
          <ActionIcon
            size={80}
            radius={40}
            variant="filled"
            color={state === 'recording' ? 'red' : 'blue'}
            onClick={state === 'recording' ? onStop : undefined}
            disabled={state !== 'recording'}
            style={{ cursor: state === 'recording' ? 'pointer' : 'default' }}
          >
            {state === 'loading' || state === 'transcribing' ? (
              <Loader color="white" size="md" />
            ) : (
              <ScalableIcon icon={state === 'recording' ? IconPlayerStop : IconMicrophone} size={36} />
            )}
          </ActionIcon>
        </Box>

        <Text size="sm" c="dimmed" ta="center">
          {getStatusText()}
        </Text>

        {state === 'recording' && (
          <ActionIcon variant="subtle" color="gray" size="lg" onClick={onCancel}>
            <ScalableIcon icon={IconX} size={20} />
          </ActionIcon>
        )}
      </Stack>
    </Modal>
  )
}
