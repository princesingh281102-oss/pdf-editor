# KagazPDF

KagazPDF is a free, privacy-first PDF viewer and editor that runs completely in your browser as a static web app.

## What It Does

- **View & navigate**: Drag-and-drop PDF upload, multi-page rendering, page thumbnails, desktop Fit-width default zoom, Fit-page, and custom zoom presets.
- **Add text**: Place styled text anywhere on a page with standard PDF fonts (`Helvetica`, `Times`, `Courier`) or locally bundled fonts (`Roboto`, `Open Sans`, `Lato`, `Poppins`, `Merriweather`, `Caveat`), size, color, bold, and italic.
- **Edit existing text**: Click existing text lines on digital PDFs to edit or delete them directly in place using local MuPDF WASM, removing the original PDF text operators cleanly on download.
- **Signatures**: Draw or upload a signature image, place it on any page, move/resize it, and undo/redo edits.
- **Download**: Exports updated PDF bytes directly in your browser (or original unmodified bytes when no edits were made).

## Privacy Guarantee

**Your files never leave your browser.**

- Zero file uploads, zero backend server, zero accounts, zero watermarks, ads, or analytics.
- All PDF parsing, rendering, text editing, font embedding, and export run locally on your device.
- Production builds enforce a strict Content Security Policy (`default-src 'none'`, `connect-src 'self'`, `form-action 'none'`) so no external network requests can occur.

## How to Run Locally

### Prerequisites

- Node.js 20+ and npm

### Commands

```bash
# Install dependencies
npm install

# Start the development server
npm run dev

# Run unit and PDF integration tests
npm test

# Type-check and build the static production bundle into dist/
npm run build

# Preview the standalone dist/ production build locally
npm run preview
```

## Static Deployment

Build with `npm run build` and deploy the `dist/` folder to any static host (Netlify, Cloudflare Pages, GitHub Pages, Vercel, or any static file server).

`public/_headers` is copied into `dist/_headers` and configures the strict CSP (including `'wasm-unsafe-eval'` for MuPDF WASM) plus `Content-Type: application/wasm` for `.wasm` files.

## Source Code & License

- **Repository**: https://github.com/princesingh281102-oss/pdf-editor
- **License**: **GNU Affero General Public License v3.0 (AGPL-3.0)** — see [LICENSE](LICENSE).
- **Third-party notices**: Listed in [THIRD-PARTY-LICENSES](THIRD-PARTY-LICENSES).
