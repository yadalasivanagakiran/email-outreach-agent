import {
  Document, Packer, Paragraph, TextRun, HeadingLevel,
  AlignmentType, BorderStyle, ShadingType, Table, TableRow,
  TableCell, WidthType, PageNumber, Header, Footer,
  LevelFormat, NumberFormat
} from 'docx';
import { saveAs } from 'file-saver';

function h1(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_1,
    spacing: { before: 360, after: 160 },
    children: [new TextRun({ text, bold: true, size: 32, font: 'Arial', color: '2E2E6E' })]
  });
}

function h2(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 280, after: 120 },
    children: [new TextRun({ text, bold: true, size: 26, font: 'Arial', color: '4A4AAA' })]
  });
}

function h3(text) {
  return new Paragraph({
    spacing: { before: 200, after: 80 },
    children: [new TextRun({ text, bold: true, size: 22, font: 'Arial', color: '5555BB' })]
  });
}

function body(text, options = {}) {
  return new Paragraph({
    spacing: { before: 60, after: 60 },
    children: [new TextRun({ text, size: 22, font: 'Arial', ...options })]
  });
}

function divider() {
  return new Paragraph({
    spacing: { before: 200, after: 200 },
    border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: 'CCCCDD', space: 1 } },
    children: []
  });
}

function codeBlock(text) {
  return new Paragraph({
    spacing: { before: 100, after: 100 },
    shading: { fill: 'F0F0F8', type: ShadingType.CLEAR },
    indent: { left: 360, right: 360 },
    children: [new TextRun({ text, font: 'Courier New', size: 18, color: '1A1A5E' })]
  });
}

// ── JOB 1: SQL DOC ────────────────────────────────────────────────
export async function generateSQLDoc(sqlContent) {
  const { sql, headersExplanation, flagged } = sqlContent;

  const sqlLines = sql.split('\n');
  const children = [
    h1('SQL Query — ICP Lead Targeting'),
    body('Generated based on the ICP filters provided by the client.', { color: '666688' }),
    divider(),
    h2('Generated SQL Query'),
    ...sqlLines.map(line => codeBlock(line || ' ')),
    divider(),
    h2('Headers Used & Why'),
    body('The following database columns were used to build this query:'),
    new Paragraph({ spacing: { before: 80, after: 80 }, children: [] }),
    ...headersExplanation.map(item =>
      new Paragraph({
        spacing: { before: 60, after: 60 },
        numbering: { reference: 'bullets', level: 0 },
        children: [
          new TextRun({ text: `${item.header}: `, bold: true, size: 22, font: 'Arial' }),
          new TextRun({ text: item.reason, size: 22, font: 'Arial' })
        ]
      })
    ),
  ];

  if (flagged && flagged.length > 0) {
    children.push(divider(), h2('⚠️ Values Flagged for Manual Review'));
    children.push(body('The following filter values were ambiguous — please verify before running:'));
    flagged.forEach(f => {
      children.push(new Paragraph({
        spacing: { before: 60, after: 60 },
        numbering: { reference: 'bullets', level: 0 },
        children: [
          new TextRun({ text: `${f.field}: `, bold: true, size: 22, font: 'Arial', color: 'CC4400' }),
          new TextRun({ text: f.note, size: 22, font: 'Arial' })
        ]
      }));
    });
  }

  const doc = new Document({
    numbering: {
      config: [{
        reference: 'bullets',
        levels: [{
          level: 0, format: LevelFormat.BULLET, text: '•',
          alignment: AlignmentType.LEFT,
          style: { paragraph: { indent: { left: 720, hanging: 360 } } }
        }]
      }]
    },
    sections: [{
      properties: {
        page: {
          size: { width: 12240, height: 15840 },
          margin: { top: 1440, right: 1440, bottom: 1440, left: 1440 }
        }
      },
      children
    }]
  });

  const buffer = await Packer.toBuffer(doc);
  saveAs(new Blob([buffer]), 'SQL_Query_ICP.docx');
}

// ── JOB 3: SCRIPTS DOC ────────────────────────────────────────────
export async function generateScriptsDoc(scriptsData) {
  const children = [
    h1('Email Outreach Scripts'),
    body('3-step email sequences per industry. Each step includes 2–3 subject line variants and 2–3 script variants.', { color: '666688' }),
  ];

  scriptsData.forEach((industryData, idx) => {
    children.push(divider());
    children.push(h2(`Industry ${idx + 1}: ${industryData.industry}`));

    industryData.steps.forEach((step, sIdx) => {
      children.push(h3(`Email ${sIdx + 1}${sIdx === 0 ? ' — Initial Outreach' : sIdx === 1 ? ' — Follow-Up' : ' — 2nd Follow-Up'} (Target: ${step.targetWords} words)`));

      children.push(body('SUBJECT LINE VARIANTS:', { bold: true, color: '2E2E6E' }));
      step.subjects.forEach((subj, i) => {
        children.push(new Paragraph({
          spacing: { before: 40, after: 40 },
          children: [
            new TextRun({ text: `Option ${i + 1}: `, bold: true, size: 22, font: 'Arial', color: '5555BB' }),
            new TextRun({ text: subj, size: 22, font: 'Arial' })
          ]
        }));
      });

      children.push(new Paragraph({ spacing: { before: 80, after: 40 }, children: [] }));
      children.push(body('SCRIPT VARIANTS:', { bold: true, color: '2E2E6E' }));

      step.scripts.forEach((script, i) => {
        children.push(new Paragraph({
          spacing: { before: 80, after: 20 },
          shading: { fill: 'F5F5FC', type: ShadingType.CLEAR },
          children: [
            new TextRun({ text: `Variant ${i + 1} `, bold: true, size: 22, font: 'Arial', color: '4A4AAA' }),
            new TextRun({ text: `(Word count: ${countWords(script)})`, size: 20, font: 'Arial', color: '888899', italics: true })
          ]
        }));
        script.split('\n').forEach(line => {
          children.push(new Paragraph({
            spacing: { before: 20, after: 20 },
            indent: { left: 360 },
            children: [new TextRun({ text: line || ' ', size: 22, font: 'Arial' })]
          }));
        });
      });
    });
  });

  const doc = new Document({
    sections: [{
      properties: {
        page: {
          size: { width: 12240, height: 15840 },
          margin: { top: 1440, right: 1440, bottom: 1440, left: 1440 }
        }
      },
      children
    }]
  });

  const buffer = await Packer.toBuffer(doc);
  saveAs(new Blob([buffer]), 'Email_Scripts.docx');
}

// ── JOB 4: ANALYTICS DOC ──────────────────────────────────────────
export async function generateAnalyticsDoc(reportData) {
  const sections_content = reportData.split('\n');
  const children = [
    h1('Campaign Analytics Report'),
    body(`Generated on ${new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}`, { color: '888899', italics: true }),
    divider(),
  ];

  let currentSection = [];
  sections_content.forEach(line => {
    const trimmed = line.trim();
    if (!trimmed) {
      if (currentSection.length) {
        children.push(body(currentSection.join(' ')));
        currentSection = [];
      }
      return;
    }
    if (trimmed.startsWith('##')) {
      if (currentSection.length) { children.push(body(currentSection.join(' '))); currentSection = []; }
      children.push(h2(trimmed.replace(/^##\s*/, '')));
    } else if (trimmed.startsWith('#')) {
      if (currentSection.length) { children.push(body(currentSection.join(' '))); currentSection = []; }
      children.push(h3(trimmed.replace(/^#\s*/, '')));
    } else if (trimmed.startsWith('-') || trimmed.startsWith('•')) {
      if (currentSection.length) { children.push(body(currentSection.join(' '))); currentSection = []; }
      children.push(new Paragraph({
        spacing: { before: 40, after: 40 },
        numbering: { reference: 'bullets', level: 0 },
        children: [new TextRun({ text: trimmed.replace(/^[-•]\s*/, ''), size: 22, font: 'Arial' })]
      }));
    } else {
      currentSection.push(trimmed);
    }
  });
  if (currentSection.length) children.push(body(currentSection.join(' ')));

  const doc = new Document({
    numbering: {
      config: [{
        reference: 'bullets',
        levels: [{
          level: 0, format: LevelFormat.BULLET, text: '•',
          alignment: AlignmentType.LEFT,
          style: { paragraph: { indent: { left: 720, hanging: 360 } } }
        }]
      }]
    },
    sections: [{
      properties: {
        page: {
          size: { width: 12240, height: 15840 },
          margin: { top: 1440, right: 1440, bottom: 1440, left: 1440 }
        }
      },
      children
    }]
  });

  const buffer = await Packer.toBuffer(doc);
  saveAs(new Blob([buffer]), 'Analytics_Report.docx');
}

function countWords(text) {
  return text.trim().split(/\s+/).filter(Boolean).length;
}
