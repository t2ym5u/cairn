/** Two speakers alternating every ten seconds: enough to exercise the UI. */
import type { SpeakerTurn } from '../domain/diarization'
import type { DiarizerPort } from '../../../ports'

export const mockDiarizer: DiarizerPort = {
  async available() {
    return true
  },
  async segmenter() {
    const turns: SpeakerTurn[] = []
    for (let i = 0; i < 12; i++) {
      turns.push({
        start: i * 10,
        end: (i + 1) * 10,
        speaker: `speaker_0${i % 2}`,
      })
    }
    return turns
  },
}
