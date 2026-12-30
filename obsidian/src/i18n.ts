/**
 * The plugin's strings, in Obsidian's interface language.
 *
 * The core catalogue comes along: errors carry a key (`error.whisperNotFound`)
 * and the signals of the daily summary a `signal.*` one, both already
 * translated there. The plugin's own keys live under `cairn.` so they can
 * never shadow one of the core's.
 */
import { getLanguage } from 'obsidian'
import {
  exportEn,
  exportFr,
  housekeepingEn,
  housekeepingFr,
  semanticEn,
  semanticFr,
  hubEn,
  hubFr,
  captureEn,
  captureFr,
  reviewEn,
  reviewFr,
  coreEn,
  coreFr,
  type Locale,
  type Messages,
  translator,
  type Translator,
} from './core'

const fr: Messages = {
  'cairn.demo.add': 'Cairn : ajouter les données de démonstration',
  'cairn.demo.remove': 'Cairn : retirer les données de démonstration',
  'cairn.demo.addIntro':
    "{n} notes inventées — sujets, actions, réunions, décisions, personnes — datées autour d'aujourd'hui, pour que chaque vue ait quelque chose à montrer. Rien n'est écrasé : une note déjà présente est laissée telle quelle.",
  'cairn.demo.removeIntro':
    'Ces {n} notes de démonstration partent à la corbeille du système, où le Finder peut encore les récupérer. Une note que tu as modifiée part aussi : relis la liste.',
  'cairn.demo.confirmAdd': 'Ajouter',
  'cairn.demo.confirmRemove': 'Mettre à la corbeille',
  'cairn.demo.added': '{n} notes de démonstration ajoutées. Commence par LISEZ-MOI.',
  'cairn.demo.removed': '{n} notes de démonstration mises à la corbeille.',
  'cairn.demo.none': 'Aucune note de démonstration dans ce coffre.',
  'cairn.new': 'Cairn : nouvelle entité',
  'cairn.new.placeholder': 'Quel type ?',
  'cairn.new.title': 'Titre',
  'cairn.new.create': 'Créer',
  'cairn.refusal.title': 'Déjà {actifs} sujets actifs',
  'cairn.refusal.body':
    "La limite est de {limite}. Pour ouvrir « {titre} », mets d'abord un sujet en pause — les moins récemment touchés sont en tête.",
  'cairn.refusal.pause': 'Mettre en pause',
  'cairn.summary': 'Cairn : résumé du jour',
  'cairn.view.indicators': 'Indicateurs Cairn',
  'cairn.review': 'Cairn : revue',
  'cairn.welcome': "Cairn : vérifier l'installation",
  'cairn.welcome.title': 'Ce que Cairn trouve sur cette machine',
  'cairn.welcome.intro':
    'Chaque manque ne coupe que sa propre fonctionnalité. Rien ici n’empêche de commencer à écrire.',
  'cairn.check.tasknotes': 'TaskNotes — les actions en liste, kanban et calendrier',
  'cairn.check.tasknotes.fix':
    'Réglages → Plugins communautaires : installer et activer TaskNotes (ou lancer install.mjs sur ce coffre).',
  'cairn.check.whisper': 'whisper.cpp — transcrire les réunions',
  'cairn.check.whisper.fix': 'Dans un terminal : brew install whisper-cpp',
  'cairn.check.whisperModel': 'Un modèle whisper',
  'cairn.check.whisperModel.fix':
    'Télécharger ggml-tiny.bin (ou plus gros) dans ~/.cache/whisper/, ou indiquer son chemin dans les réglages.',
  'cairn.check.extraction':
    'Un moteur d’extraction — actions et décisions tirées des réunions',
  'cairn.check.extraction.fix':
    'Démarrer Ollama avec un modèle (ollama pull qwen3:8b), ou ranger une clé Claude : security add-generic-password -s personal-hub -a anthropic -w <clé>',
  'cairn.check.deno': 'Deno — exécuter les cellules ts et js',
  'cairn.check.deno.fix': 'Dans un terminal : brew install deno',
  'cairn.check.blackhole': 'BlackHole — capter le son d’une visio (facultatif)',
  'cairn.check.blackhole.fix':
    'brew install blackhole-2ch, puis un périphérique agrégé micro + BlackHole dans Configuration audio et MIDI.',
  'cairn.check.sherpa': 'sherpa-onnx — qui a dit quoi',
  'cairn.check.sherpa.fix':
    'Installer sherpa-onnx et placer sherpa-onnx-offline-speaker-diarization dans le PATH.',
  'cairn.check.sherpaModels': 'Les deux modèles de diarisation',
  'cairn.check.sherpaModels.fix': 'Indiquer leurs chemins dans les réglages de Cairn.',
  'cairn.view.decisions': 'Décisions Cairn',
  'cairn.journal': 'Cairn : journal des opérations',
  'cairn.journal.empty': 'Aucune opération consignée.',
  'cairn.undo': 'Annuler la dernière opération',
  'cairn.undo.command': 'Cairn : annuler la dernière opération',
  'cairn.undo.done': 'Opération annulée.',
  'cairn.undo.nothing': 'Rien à annuler.',
  'cairn.undo.irreversible': 'La dernière opération ne se défait pas depuis Cairn.',
  'cairn.undo.stale':
    'Le coffre a changé depuis la dernière opération : l’annuler écraserait ce qui a suivi.',
  'cairn.housekeeping': 'Cairn : entretien du coffre',
  'cairn.semantic': 'Cairn : chercher par le sens',
  'cairn.semantic.placeholder': 'Une idée, une question… (le sens, pas les mots)',
  'cairn.semantic.index': 'Cairn : indexer le sens du coffre',
  'cairn.semantic.indexed': '{n} note indexée. | {n} notes indexées.',
  'cairn.semantic.near': 'Cairn : notes proches de celle-ci',
  'cairn.semantic.notIndexed':
    'Cette note n’est pas encore indexée : lancer « indexer le sens du coffre ».',
  'cairn.export': 'Cairn : exporter en Word',
  'cairn.export.menu': 'Exporter en Word (Cairn)',
  'cairn.dateLocale': 'fr-FR',
  'cairn.settings.diarisation.hint':
    'Qui a dit quoi, par sherpa-onnx. Deux modèles ONNX à télécharger ; sans eux, la transcription se fait comme avant.',
  'cairn.capture': 'Cairn : capture rapide',
  'cairn.settings.reviewCadence': 'Revue tous les … jours',
  'cairn.view.weeks': 'Semaines affichées',
  'cairn.summary.empty': 'Rien à signaler.',
  'cairn.signal.tooManyProjects': '{n} sujets actifs pour une limite de {limite}',
  'cairn.status.tooltip': 'Cairn — cliquer pour le résumé du jour',
  'cairn.record': 'Cairn : enregistrer une réunion',
  'cairn.record.devices': 'Entrées à capter',
  'cairn.record.system': 'son système',
  'cairn.record.start': 'Démarrer',
  'cairn.record.stop': 'Arrêter et enregistrer',
  'cairn.record.saved': 'Enregistrement rangé dans {path}',
  'cairn.record.consent': "Enregistrer une réunion suppose l'accord des participants.",
  'cairn.transcribe': 'Cairn : transcrire la réunion',
  'cairn.transcribe.progress': 'Transcription… {pct} %',
  'cairn.transcribe.done': 'Transcription ajoutée à la note.',
  'cairn.extract': 'Cairn : extraire actions et décisions',
  'cairn.extract.running': 'Extraction avec {moteur}…',
  'cairn.extract.none':
    'Aucun moteur disponible : démarre Ollama, ou range une clé Claude au Trousseau.',
  'cairn.extract.review': 'Relire avant de créer',
  'cairn.extract.already': 'déjà rattachée',
  'cairn.extract.create': 'Créer la sélection',
  'cairn.extract.created': '{n} entité créée | {n} entités créées',
  'cairn.meetingOnly': 'Ouvre une note de réunion (type: reunion).',
  'cairn.noAudio': "Cette réunion n'a pas d'enregistrement (champ audio).",
  'cairn.noTranscript': "Cette réunion n'a pas encore de section « Transcription ».",
  'cairn.cell.run': 'Exécuter',
  'cairn.cell.running': 'En cours…',
  'cairn.command': 'Cairn : lancer une commande',
  'cairn.command.placeholder': 'open rapport.pdf · code ~/Projets/cairn',
  'cairn.command.refused':
    "« {cmd} » n'est pas dans la liste des commandes autorisées ({liste}).",
  'cairn.settings.projectLimit': 'Sujets actifs au plus',
  'cairn.settings.projectLimit.hint':
    "Au-delà, « nouveau sujet » demande d'en mettre un en pause. Ailleurs, le dépassement se signale.",
  'cairn.settings.whisperModel': 'Modèle whisper.cpp',
  'cairn.settings.language': 'Langue parlée',
  'cairn.settings.engine': "Moteur d'extraction",
  'cairn.settings.ollamaModel': 'Modèle Ollama',
  'cairn.settings.commands': 'Commandes autorisées',
  'cairn.settings.commands.hint':
    'Séparées par des virgules. Lancées sans shell, depuis la racine du coffre.',
}

const en: Messages = {
  'cairn.demo.add': 'Cairn: add the demo data',
  'cairn.demo.remove': 'Cairn: remove the demo data',
  'cairn.demo.addIntro':
    '{n} invented notes — subjects, actions, meetings, decisions, people — dated around today, so that every view has something to show. Nothing is overwritten: a note already there is left as it is.',
  'cairn.demo.removeIntro':
    'These {n} demo notes go to the system trash, where the Finder can still get them back. A note you have edited goes too: read the list.',
  'cairn.demo.confirmAdd': 'Add',
  'cairn.demo.confirmRemove': 'Move to trash',
  'cairn.demo.added': '{n} demo notes added. Start with LISEZ-MOI.',
  'cairn.demo.removed': '{n} demo notes moved to the trash.',
  'cairn.demo.none': 'No demo note in this vault.',
  'cairn.new': 'Cairn: new entity',
  'cairn.new.placeholder': 'Which type?',
  'cairn.new.title': 'Title',
  'cairn.new.create': 'Create',
  'cairn.refusal.title': 'Already {actifs} active subjects',
  'cairn.refusal.body':
    'The limit is {limite}. To open “{titre}”, pause a subject first — the least recently touched come first.',
  'cairn.refusal.pause': 'Pause',
  'cairn.summary': "Cairn: today's summary",
  'cairn.view.indicators': 'Cairn indicators',
  'cairn.review': 'Cairn: review',
  'cairn.welcome': 'Cairn: check the setup',
  'cairn.welcome.title': 'What Cairn finds on this machine',
  'cairn.welcome.intro':
    'Each missing piece only turns off its own feature. Nothing here stops you from starting to write.',
  'cairn.check.tasknotes': 'TaskNotes — actions as list, kanban and calendar',
  'cairn.check.tasknotes.fix':
    'Settings → Community plugins: install and enable TaskNotes (or run install.mjs on this vault).',
  'cairn.check.whisper': 'whisper.cpp — transcribing meetings',
  'cairn.check.whisper.fix': 'In a terminal: brew install whisper-cpp',
  'cairn.check.whisperModel': 'A whisper model',
  'cairn.check.whisperModel.fix':
    'Download ggml-tiny.bin (or larger) into ~/.cache/whisper/, or set its path in the settings.',
  'cairn.check.extraction':
    'An extraction engine — actions and decisions out of meetings',
  'cairn.check.extraction.fix':
    'Start Ollama with a model (ollama pull qwen3:8b), or store a Claude key: security add-generic-password -s personal-hub -a anthropic -w <key>',
  'cairn.check.deno': 'Deno — running ts and js cells',
  'cairn.check.deno.fix': 'In a terminal: brew install deno',
  'cairn.check.blackhole': 'BlackHole — capturing a call’s audio (optional)',
  'cairn.check.blackhole.fix':
    'brew install blackhole-2ch, then an aggregate device microphone + BlackHole in Audio MIDI Setup.',
  'cairn.check.sherpa': 'sherpa-onnx — who said what',
  'cairn.check.sherpa.fix':
    'Install sherpa-onnx and put sherpa-onnx-offline-speaker-diarization on the PATH.',
  'cairn.check.sherpaModels': 'Both diarisation models',
  'cairn.check.sherpaModels.fix': 'Set their paths in Cairn’s settings.',
  'cairn.view.decisions': 'Cairn decisions',
  'cairn.journal': 'Cairn: operations log',
  'cairn.journal.empty': 'No operation logged.',
  'cairn.undo': 'Undo the last operation',
  'cairn.undo.command': 'Cairn: undo the last operation',
  'cairn.undo.done': 'Operation undone.',
  'cairn.undo.nothing': 'Nothing to undo.',
  'cairn.undo.irreversible': 'The last operation cannot be undone from Cairn.',
  'cairn.undo.stale':
    'The vault has changed since the last operation: undoing it would overwrite what came after.',
  'cairn.housekeeping': 'Cairn: vault housekeeping',
  'cairn.semantic': 'Cairn: search by meaning',
  'cairn.semantic.placeholder': 'An idea, a question… (the meaning, not the words)',
  'cairn.semantic.index': "Cairn: index the vault's meaning",
  'cairn.semantic.indexed': '{n} note indexed. | {n} notes indexed.',
  'cairn.semantic.near': 'Cairn: notes close to this one',
  'cairn.semantic.notIndexed':
    "This note is not indexed yet: run “index the vault's meaning”.",
  'cairn.export': 'Cairn: export to Word',
  'cairn.export.menu': 'Export to Word (Cairn)',
  'cairn.dateLocale': 'en-GB',
  'cairn.settings.diarisation.hint':
    'Who said what, with sherpa-onnx. Two ONNX models to download; without them, transcription works as before.',
  'cairn.capture': 'Cairn: quick capture',
  'cairn.settings.reviewCadence': 'Review every … days',
  'cairn.view.weeks': 'Weeks shown',
  'cairn.summary.empty': 'Nothing to report.',
  'cairn.signal.tooManyProjects': '{n} active subjects for a limit of {limite}',
  'cairn.status.tooltip': "Cairn — click for today's summary",
  'cairn.record': 'Cairn: record a meeting',
  'cairn.record.devices': 'Inputs to capture',
  'cairn.record.system': 'system audio',
  'cairn.record.start': 'Start',
  'cairn.record.stop': 'Stop and save',
  'cairn.record.saved': 'Recording saved to {path}',
  'cairn.record.consent': 'Recording a meeting requires the consent of everyone in it.',
  'cairn.transcribe': 'Cairn: transcribe the meeting',
  'cairn.transcribe.progress': 'Transcribing… {pct} %',
  'cairn.transcribe.done': 'Transcript added to the note.',
  'cairn.extract': 'Cairn: extract actions and decisions',
  'cairn.extract.running': 'Extracting with {moteur}…',
  'cairn.extract.none':
    'No engine available: start Ollama, or store a Claude key in the Keychain.',
  'cairn.extract.review': 'Review before creating',
  'cairn.extract.already': 'already attached',
  'cairn.extract.create': 'Create selection',
  'cairn.extract.created': '{n} entity created | {n} entities created',
  'cairn.meetingOnly': 'Open a meeting note (type: reunion).',
  'cairn.noAudio': 'This meeting has no recording (audio field).',
  'cairn.noTranscript': 'This meeting has no “Transcription” section yet.',
  'cairn.cell.run': 'Run',
  'cairn.cell.running': 'Running…',
  'cairn.command': 'Cairn: run a command',
  'cairn.command.placeholder': 'open report.pdf · code ~/Projects/cairn',
  'cairn.command.refused': '“{cmd}” is not in the allowed commands ({liste}).',
  'cairn.settings.projectLimit': 'Active subjects at most',
  'cairn.settings.projectLimit.hint':
    'Beyond it, “new subject” asks to pause one. Elsewhere, going over is signalled.',
  'cairn.settings.whisperModel': 'whisper.cpp model',
  'cairn.settings.language': 'Spoken language',
  'cairn.settings.engine': 'Extraction engine',
  'cairn.settings.ollamaModel': 'Ollama model',
  'cairn.settings.commands': 'Allowed commands',
  'cairn.settings.commands.hint':
    'Comma-separated. Run without a shell, from the vault root.',
}

export const PLUGIN_MESSAGES: Record<Locale, Messages> = { fr, en }

export function makeTranslator(): Translator {
  const locale: Locale = getLanguage().startsWith('fr') ? 'fr' : 'en'
  const french = {
    ...coreFr,
    ...reviewFr,
    ...captureFr,
    ...hubFr,
    ...housekeepingFr,
    ...semanticFr,
    ...exportFr,
    ...fr,
  }
  const own =
    locale === 'fr'
      ? french
      : {
          ...coreEn,
          ...reviewEn,
          ...captureEn,
          ...hubEn,
          ...housekeepingEn,
          ...semanticEn,
          ...exportEn,
          ...en,
        }
  return translator(own, french, locale)
}
