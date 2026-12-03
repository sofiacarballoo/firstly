// Pulls plain text out of a resume file, entirely in the browser (nothing is uploaded anywhere).
const MAX = 6 * 1024 * 1024;
const tidy = (t) => t.replace(/\r/g, '').replace(/[ \t ]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, 20000);

async function pdfText(file) {
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
  const doc = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
  let out = '';
  for (let i = 1; i <= Math.min(doc.numPages, 8); i++) {
    const tc = await (await doc.getPage(i)).getTextContent();
    tc.items.forEach((it) => { out += it.str + (it.hasEOL ? '\n' : ' '); });
    out += '\n\n';
  }
  return out;
}
async function docxText(file) {
  const mammoth = (await import('mammoth/mammoth.browser.js')).default;
  return (await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() })).value;
}

export async function readResume(file) {
  if (file.size > MAX) throw new Error('That file is over 6 MB. Try a smaller version.');
  const n = file.name.toLowerCase();
  let text;
  if (n.endsWith('.pdf') || file.type === 'application/pdf') text = await pdfText(file);
  else if (n.endsWith('.docx')) text = await docxText(file);
  else if (n.endsWith('.doc')) throw new Error('Old .doc files are not supported. Save it as .docx or PDF and try again.');
  else if (/\.(txt|md|rtf)$/.test(n) || file.type.startsWith('text/')) text = await file.text();
  else throw new Error('Please upload a PDF, Word (.docx) or text file.');
  text = tidy(text);
  if (text.length < 80) throw new Error('I could not find text in that file. If it is a scanned image, paste the text instead.');
  return text;
}
