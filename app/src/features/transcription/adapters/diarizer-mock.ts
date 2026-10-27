/** Two speakers alternating every ten seconds: enough to exercise the UI. */
import type { SpeakerTurn } from '../domain/diarization'
import type { DiarizerPort } from '../../../ports'

export const mockDiarizer: DiarizerPort = {
  async disponible() {
    return true
  },
  async segmenter() {
    const tours: SpeakerTurn[] = []
    for (let i = 0; i < 12; i++) {
      tours.push({
        start: i * 10,
        end: (i + 1) * 10,
        speaker: `speaker_0${i % 2}`,
      })
    }
    return tours
  },
}
