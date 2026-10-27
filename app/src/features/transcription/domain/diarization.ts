/**
 * Attributing a transcript to its speakers (« qui a dit quoi »).
 *
 * Diarisation and transcription are two separate problems solved by two
 * separate tools: whisper.cpp says *what* was said and when, sherpa-onnx says
 * *who* was speaking and when. Neither knows about the other, so the joining
 * happens here — by temporal overlap, which is the only thing the two outputs
 * share.
 *
 * ADR-0003 kept this out of v1 because it costs two more ONNX models the user
 * has to fetch. It stays optional for the same reason: a vault with no models
 * installed must transcribe exactly as before.
 */
import type { Segment } from '../../../ports'

/** A stretch of audio attributed to one speaker. */
export interface SpeakerTurn {
  start: number
  end: number
  /** `speaker_00`, `speaker_01`… as the tool numbers them. */
  speaker: string
}

export interface AttributedSegment extends Segment {
  /** Absent when no turn overlaps the segment. */
  speaker?: string
}

/**
 * Parses the diarisation tool's output.
 *
 * Deliberately tolerant: sherpa-onnx's CLI has printed its segments in more
 * than one shape across versions (`--` or `-->` as the separator,
 * `speaker_00` or `spk0` as the label). A parser that accepts all of them
 * costs one regex; one that accepts a single shape costs a silent failure the
 * day the binary is updated.
 */
const LIGNE = /^\s*(\d+(?:\.\d+)?)\s*-{1,2}>?\s*(\d+(?:\.\d+)?)\s+(\S+)\s*$/

export function parseDiarization(output: string): SpeakerTurn[] {
  const turns: SpeakerTurn[] = []
  for (const line of output.split(/\r?\n/)) {
    const m = line.match(LIGNE)
    if (!m) continue
    const start = Number(m[1])
    const end = Number(m[2])
    if (!(end > start)) continue
    turns.push({ start, end, speaker: m[3] })
  }
  return turns.sort((a, b) => a.start - b.start)
}

/** Seconds shared by two intervals. */
const overlap = (a: Segment | SpeakerTurn, b: SpeakerTurn): number =>
  Math.max(0, Math.min(a.end, b.end) - Math.max(a.start, b.start))

/**
 * Attributes each transcribed segment to the speaker it overlaps most.
 *
 * Majority overlap rather than « whoever was speaking at the start »: a
 * segment that straddles a handover belongs to whoever holds most of it, and
 * whisper's boundaries never line up with the diarisation's.
 *
 * A segment overlapping nothing keeps no speaker — saying « unknown » is more
 * honest than attributing it to the nearest neighbour.
 */
export function attribute(
  segments: Segment[],
  turns: SpeakerTurn[],
): AttributedSegment[] {
  return segments.map((s) => {
    let best: string | undefined
    let max = 0
    for (const t of turns) {
      // The turns are sorted: past this point no overlap is possible.
      if (t.start >= s.end) break
      const part = overlap(s, t)
      if (part > max) {
        max = part
        best = t.speaker
      }
    }
    return max > 0 ? { ...s, speaker: best } : { ...s }
  })
}

/** Speakers actually present, in order of first appearance. */
export function speakers(segments: AttributedSegment[]): string[] {
  const seen: string[] = []
  for (const s of segments) {
    if (s.speaker && !seen.includes(s.speaker)) seen.push(s.speaker)
  }
  return seen
}

/**
 * Renders the attributed transcript as Markdown.
 *
 * Consecutive segments from one speaker are merged into a single paragraph:
 * one line per whisper segment would cut a sentence into three, and the point
 * of knowing the speaker is being able to read the exchange.
 *
 * `names` maps a tool label to a real name, when the user has supplied one.
 */
export function toAttributedMarkdown(
  segments: AttributedSegment[],
  names: Record<string, string> = {},
): string {
  const mmss = (s: number) =>
    `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`

  const blocks: { speaker?: string; start: number; parts: string[] }[] = []
  for (const s of segments) {
    const latest = blocks.at(-1)
    if (latest && latest.speaker === s.speaker) latest.parts.push(s.text)
    else blocks.push({ speaker: s.speaker, start: s.start, parts: [s.text] })
  }

  return blocks
    .map((b) => {
      const qui = b.speaker ? (names[b.speaker] ?? b.speaker) : 'Inconnu'
      return `**${qui}** *[${mmss(b.start)}]*\n${b.parts.join(' ')}`
    })
    .join('\n\n')
}

/** Default display label: `speaker_00` → « Intervenant 1 ». */
export function speakerLabel(speaker: string): string {
  const m = speaker.match(/(\d+)\s*$/)
  return m ? `Intervenant ${Number(m[1]) + 1}` : speaker
}
