# Legislative Redliner

A professional document comparison tool for legal professionals that processes legislative text (PDF, DOC, DOCX) and generates redlined versions showing additions and deletions in statutory language.

## Overview

This application allows users to:
1. Enter or paste current statute text
2. Upload legislative documents (PDF, DOC, DOCX) or paste proposed changes
3. Generate a professional redlined comparison showing:
   - **Additions**: Highlighted in green with underline
   - **Deletions**: Highlighted in red with strikethrough

## Tech Stack

- **Frontend**: React with TypeScript, TanStack Query, Wouter routing
- **UI Components**: Shadcn/ui components with Tailwind CSS
- **Backend**: Express.js with TypeScript
- **Document Processing**: 
  - `pdf-parse` for PDF text extraction
  - `mammoth` for DOCX text extraction
  - `diff` (jsdiff) for text comparison

## Project Structure

```
├── client/src/
│   ├── components/
│   │   ├── file-upload.tsx      # Drag-and-drop file upload
│   │   ├── redline-viewer.tsx   # Diff visualization component
│   │   ├── text-input-panel.tsx # Text input with word/char count
│   │   └── theme-toggle.tsx     # Dark/light mode toggle
│   ├── pages/
│   │   └── home.tsx             # Main application page
│   └── App.tsx                  # App router and providers
├── server/
│   ├── routes.ts                # API endpoints (/api/upload, /api/compare)
│   └── storage.ts               # In-memory storage interface
└── shared/
    └── schema.ts                # TypeScript types and Zod schemas
```

## API Endpoints

### POST /api/upload
Accepts multipart form data with a file field. Extracts text from PDF/DOC/DOCX files.

**Response**: `{ success: boolean, text?: string, filename?: string, error?: string }`

### POST /api/compare
Compares two text strings and generates a word-level diff.

**Request**: `{ originalText: string, proposedText: string }`
**Response**: `{ originalText, proposedText, diff: DiffSegment[], addedCount: number, removedCount: number }`

## Development

The application runs on port 5000 with both frontend and backend served together.

```bash
npm run dev
```

## Design Guidelines

- Uses Inter font for UI elements and IBM Plex Mono for legal text/code
- Professional, clean interface focused on document clarity
- Supports dark/light mode toggle
- Color scheme: Blue primary (217, 91%), neutral grays for backgrounds
