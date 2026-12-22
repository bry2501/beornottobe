/* Turns an opened file into plain text, in the browser. Errors carry a message fit to show the user. */
(function (root) {
  'use strict';

  const PDF_BASE = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/';
  const PDF_FILES = [ // integrity hashes: the browser refuses a file that has changed
    ['pdf.min.js', 'sha384-/1qUCSGwTur9vjf/z9lmu/eCUYbpOTgSjmpbMQZ1/CtX2v/WcAIKqRv+U1DUCG6e'],
    ['pdf.worker.min.js', 'sha384-SnzOobpRMLXZ52iJvZm/C0fYw0OQemTXzTjIsdsfMcrCtCEe9qgzxTd3RSklO5x2'],
  ];

  const tidy = s => s.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').replace(/\n(?:[ \t]*\n){2,}/g, '\n\n').trim();

  async function read(file) {
    const name = file.name.toLowerCase();
    let text;
    if (name.endsWith('.docx')) text = await readDocx(await file.arrayBuffer());
    else if (name.endsWith('.pdf')) text = await readPdf(await file.arrayBuffer());
    else if (/\.html?$/.test(name)) text = readHtml(await file.text());
    else if (name.endsWith('.doc')) throw new Error('Older .doc files can’t be read here. Save it as .docx or paste the text.');
    else {
      text = await file.text();
      if (/\.rtf$/.test(name) || text.includes('\0')) throw new Error(`${file.name} isn’t a plain text file. Open a .txt, .md, .docx, .pdf or .html file, or paste the text.`);
    }
    text = tidy(text);
    if (!text) throw new Error(`${file.name} has no text in it. Try another file or paste the text.`);
    return text;
  }

  function readHtml(html) {
    const body = new DOMParser().parseFromString(html, 'text/html').body;
    body.querySelectorAll('script, style, noscript, template, [hidden]').forEach(el => el.remove());
    const BLOCK = /^(?:address|article|aside|blockquote|dd|div|dl|dt|figcaption|figure|footer|form|h[1-6]|header|hr|li|main|nav|ol|p|section|table|tr|ul)$/;
    const walk = node => {
      if (node.nodeType === Node.TEXT_NODE) return node.data.replace(/\s+/g, ' ');
      if (node.nodeType !== Node.ELEMENT_NODE) return '';
      const tag = node.localName;
      if (tag === 'br') return '\n';
      if (tag === 'pre') return '\n\n' + node.textContent + '\n\n';
      const inner = [...node.childNodes].map(walk).join('');
      if (tag === 'td' || tag === 'th') return inner + '\t';
      return BLOCK.test(tag) ? '\n\n' + inner.trim() + '\n\n' : inner;
    };
    return walk(body);
  }

  /* A .docx is a zip: find word/document.xml through the central directory, inflate it, read the paragraphs. */
  async function readDocx(buf) {
    const notWord = 'That file doesn’t look like a Word .docx document. Save it again from Word, or paste the text.';
    const dv = new DataView(buf), dec = new TextDecoder();
    let eocd = -1;
    for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 65557); i--) {
      if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) throw new Error(notWord);
    const count = dv.getUint16(eocd + 10, true);
    let p = dv.getUint32(eocd + 16, true);
    for (let k = 0; k < count && p + 46 <= buf.byteLength; k++) {
      const method = dv.getUint16(p + 10, true), size = dv.getUint32(p + 20, true);
      const nameLen = dv.getUint16(p + 28, true), extraLen = dv.getUint16(p + 30, true), noteLen = dv.getUint16(p + 32, true);
      const local = dv.getUint32(p + 42, true);
      if (dec.decode(new Uint8Array(buf, p + 46, nameLen)) === 'word/document.xml') {
        const from = local + 30 + dv.getUint16(local + 26, true) + dv.getUint16(local + 28, true);
        const data = new Uint8Array(buf, from, size);
        if (method === 0) return docxText(dec.decode(data));
        if (method !== 8) throw new Error(notWord);
        if (typeof DecompressionStream === 'undefined') throw new Error('This browser can’t unpack .docx files. Paste the text instead.');
        return docxText(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text());
      }
      p += 46 + nameLen + extraLen + noteLen;
    }
    throw new Error(notWord);
  }

  function docxText(xml) {
    const doc = new DOMParser().parseFromString(xml, 'application/xml');
    // Skips formatting (whose tab stops aren't text), duplicate fallback content, and text boxes nested in a paragraph.
    const walk = node => [...node.children].map(el => {
      switch (el.localName) {
        case 't': return el.textContent;
        case 'tab': return '\t';
        case 'br': case 'cr': return '\n';
        case 'noBreakHyphen': return '-';
        case 'pPr': case 'rPr': case 'Fallback': case 'p': return '';
        default: return walk(el);
      }
    }).join('');
    const inFallback = el => { while ((el = el.parentElement)) if (el.localName === 'Fallback') return true; return false; };
    return [...doc.getElementsByTagNameNS('*', 'p')]
      .filter(el => /wordprocessingml/.test(el.namespaceURI) && !inFallback(el)).map(walk).join('\n\n');
  }

  function loadScript([file, integrity]) {
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      Object.assign(s, { src: PDF_BASE + file, integrity, crossOrigin: 'anonymous', onload: resolve });
      s.onerror = () => { s.remove(); reject(new Error('Couldn’t load the PDF reader, which needs an internet connection. Paste the text instead.')); };
      document.head.appendChild(s);
    });
  }

  async function readPdf(buf) {
    for (const f of PDF_FILES) if (!(f[0].includes('worker') ? root.pdfjsWorker : root.pdfjsLib)) await loadScript(f);
    root.pdfjsLib.GlobalWorkerOptions.workerSrc = PDF_BASE + PDF_FILES[1][0]; // unused: the worker script above runs in the page
    let pdf;
    try {
      // isEvalSupported: false stops a crafted PDF from running code in this version of the library.
      pdf = await root.pdfjsLib.getDocument({ data: new Uint8Array(buf), isEvalSupported: false }).promise;
    } catch (err) {
      throw new Error(err && err.name === 'PasswordException'
        ? 'That PDF needs a password. Remove the password first, or paste the text.'
        : 'That PDF couldn’t be read. It may have damage. Paste the text instead.');
    }
    let text = '';
    for (let i = 1; i <= pdf.numPages; i++) {
      const { items } = await (await pdf.getPage(i)).getTextContent();
      const page = items.map(it => (it.str || '') + (it.hasEOL ? '\n' : '')).join('')
        .replace(/(\p{Ll})-\n(?=\p{Ll})/gu, '$1')        // rejoin hyphenated words
        .replace(/([^\n.!?:])[ \t]*\n(?=\p{Ll})/gu, '$1 ') // and wrapped lines
        .trim();
      // A sentence can run across the page break.
      text += (text && /[^.!?:]$/.test(text) && /^\p{Ll}/u.test(page) ? ' ' : '\n\n') + page;
    }
    if (!text.trim()) throw new Error('That PDF has no selectable text (it may be a scan). Paste the text instead.');
    return text;
  }

  root.EPrimeDocs = { read };
})(self);
