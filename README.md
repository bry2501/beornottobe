# E-Prime Checker

A writing tool that marks every form of "to be" in a text, colored by the job it does in the sentence, and helps you rewrite it. E-Prime means English without that verb.

## Use it

Download the files and double-click `index.html`. It needs no install and no server, and works offline. Only PDFs need an internet connection, to load the PDF reader. Your text stays in your browser unless you click AI suggestions.

- Paste text, or open or drop a `.txt`, `.md`, `.docx`, `.pdf` or `.html` file.
- Click a mark for the reason and a fix. **Rewrite this sentence** lets you edit it on the spot, with a live check, and put it back in the manuscript.
- **AI suggestions** offers three rewrites of the sentence. It appears only when the checker runs as a Claude artifact. Clicking it sends that sentence and its neighbors to Claude, on your own account.
- **Undo** reverses Clear, Load sample, opening a file, and sentence replacements. While typing, use Ctrl+Z or Cmd+Z as usual.
- **Copy report** lists each marked sentence with its categories.

## Files

| File | Job |
| --- | --- |
| `index.html`, `styles.css` | Page and theme |
| `analyzer.js` | Detection and rewrite drafts; pure functions, no DOM |
| `content.js` | Explanations, examples and the sample text |
| `docreaders.js` | Reads opened documents |
| `ai.js` | AI suggestions |
| `app.js` | Interface |
| `reference/` | The original single-file version and the build spec |

## Test

With Node 20 or later:

```bash
node --test
```

## Known limits

Detection uses word patterns, not a grammar parser, so treat the category as a strong hint. Dashed marks need a check by eye. An `'s` after an ordinary noun counts as possession unless the next word suggests "is".
