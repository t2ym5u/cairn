/**
 * The `.docx`, written in the browser by the `docx` library.
 *
 * Pure JavaScript: no binary, no service, nothing leaves the machine — the
 * same constraint as everything else here. The file is then written into the
 * vault through `VaultPort`, so it lands where the user already looks.
 *
 * **No `.odt`.** There is no JavaScript writer of comparable quality; it
 * would mean hand-building the ZIP and its XML, or adding Pandoc as yet
 * another thing to install. LibreOffice opens `.docx` perfectly, so the cost
 * would buy nothing.
 */
import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx'
import type { DocumentExport } from '../domain/document'
import { enBlocs, enFragments, type Bloc, type Fragment } from '../domain/docx-model'

const PALETTE = { encre: '111111', doux: '666666', trait: 'DDDDDD', fond: 'F7F7F7' }

const runs = (texte: string, extra: Partial<Fragment> = {}): TextRun[] =>
  enFragments(texte).map(
    (f) =>
      new TextRun({
        text: f.texte,
        bold: f.gras ?? extra.gras,
        italics: f.italique ?? extra.italique,
        font: f.mono ? 'Menlo' : undefined,
        size: f.mono ? 19 : undefined,
      }),
  )

const NIVEAUX = [
  HeadingLevel.HEADING_1,
  HeadingLevel.HEADING_2,
  HeadingLevel.HEADING_3,
  HeadingLevel.HEADING_4,
  HeadingLevel.HEADING_5,
  HeadingLevel.HEADING_6,
]

function versParagraphes(bloc: Bloc): (Paragraph | Table)[] {
  switch (bloc.genre) {
    case 'titre':
      return [
        new Paragraph({
          children: runs(bloc.texte),
          heading: NIVEAUX[Math.min(bloc.niveau, 6) - 1],
          spacing: { before: 240, after: 120 },
          // Un titre seul en pied de page est la marque d'un document
          // que personne n'a mis en forme.
          keepNext: true,
        }),
      ]
    case 'paragraphe':
      return [new Paragraph({ children: runs(bloc.texte), spacing: { after: 120 } })]
    case 'puce':
      return [
        new Paragraph({
          children: runs(bloc.texte),
          bullet: { level: bloc.niveau },
          spacing: { after: 40 },
        }),
      ]
    case 'numero':
      return [
        new Paragraph({
          children: runs(bloc.texte),
          numbering: { reference: 'ordonnee', level: 0 },
          spacing: { after: 40 },
        }),
      ]
    case 'tache':
      // Une vraie case à cocher Word n'est pas portable d'un lecteur à
      // l'autre ; le symbole, lui, s'imprime partout.
      return [
        new Paragraph({
          children: [
            new TextRun({ text: bloc.fait ? '☑  ' : '☐  ' }),
            ...runs(bloc.texte),
          ],
          spacing: { after: 40 },
        }),
      ]
    case 'citation':
      return [
        new Paragraph({
          children: runs(bloc.texte, { italique: true }),
          indent: { left: 360 },
          border: {
            left: { style: BorderStyle.SINGLE, size: 12, space: 8, color: PALETTE.trait },
          },
          spacing: { after: 80 },
        }),
      ]
    case 'code':
      return bloc.texte.split('\n').map(
        (ligne) =>
          new Paragraph({
            children: [new TextRun({ text: ligne || ' ', font: 'Menlo', size: 18 })],
            shading: { fill: PALETTE.fond },
            spacing: { after: 0 },
          }),
      )
    case 'separateur':
      return [
        new Paragraph({
          text: '',
          border: {
            bottom: {
              style: BorderStyle.SINGLE,
              size: 6,
              space: 8,
              color: PALETTE.trait,
            },
          },
          spacing: { before: 160, after: 160 },
        }),
      ]
    case 'tableau': {
      const [entete, ...corps] = bloc.lignes
      const ligne = (cellules: string[], gras: boolean) =>
        new TableRow({
          children: cellules.map(
            (c) =>
              new TableCell({
                children: [new Paragraph({ children: runs(c, { gras }) })],
                margins: { top: 60, bottom: 60, left: 100, right: 100 },
              }),
          ),
          tableHeader: gras,
        })
      return [
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [ligne(entete, true), ...corps.map((l) => ligne(l, false))],
        }),
      ]
    }
  }
}

/** Builds the `.docx` and returns its bytes. */
export async function versDocx(doc: DocumentExport): Promise<Uint8Array> {
  const enfants: (Paragraph | Table)[] = [
    new Paragraph({
      children: [new TextRun({ text: doc.titre, bold: true, size: 44 })],
      spacing: { after: 80 },
    }),
    new Paragraph({
      children: [new TextRun({ text: doc.provenance, color: PALETTE.doux, size: 18 })],
      border: {
        bottom: { style: BorderStyle.SINGLE, size: 6, space: 12, color: PALETTE.trait },
      },
      spacing: { after: 360 },
    }),
  ]

  for (const s of doc.sections) {
    if (!s.id) {
      enfants.push(
        new Paragraph({
          children: [
            new TextRun({
              text: s.titre.toUpperCase(),
              color: PALETTE.doux,
              size: 18,
              bold: true,
            }),
          ],
          spacing: { before: 320, after: 160 },
          pageBreakBefore: enfants.length > 2,
          keepNext: true,
        }),
      )
      continue
    }
    enfants.push(
      new Paragraph({
        children: runs(s.titre),
        heading: NIVEAUX[Math.min(s.niveau, 6) - 1],
        spacing: { before: 280, after: 120 },
        keepNext: true,
      }),
    )
    for (const bloc of enBlocs(s.corps)) enfants.push(...versParagraphes(bloc))
  }

  const document = new Document({
    styles: {
      default: {
        document: {
          run: { font: 'Georgia', size: 22, color: PALETTE.encre },
          paragraph: { spacing: { line: 300 } },
        },
      },
    },
    numbering: {
      config: [
        {
          reference: 'ordonnee',
          levels: [
            { level: 0, format: 'decimal', text: '%1.', alignment: AlignmentType.START },
          ],
        },
      ],
    },
    sections: [
      {
        properties: {
          page: { margin: { top: 1250, bottom: 1250, left: 1134, right: 1134 } },
        },
        children: enfants,
      },
    ],
  })

  return new Uint8Array(await Packer.toBuffer(document))
}
