---
name: pdftotext CLI availability
description: pdftotext (poppler) is available in the Replit Nix environment; use it for PDF text extraction in scripts.
---

# pdftotext CLI availability

## Rule
`pdftotext` from the poppler package is available in this Replit environment. Use it for extracting text from PDF files in scripts and one-off extraction tasks.

**How to apply:**
```bash
pdftotext -layout "path/to/file.pdf" output.txt
```
The `-layout` flag preserves the approximate page layout which helps identify section boundaries.

**Why:** This is the fastest, most reliable path for server-side PDF text extraction in this environment. It avoids the pdfjs-dist DOMMatrix issue and doesn't require any npm packages.
