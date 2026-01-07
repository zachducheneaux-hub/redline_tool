# Legislative Redlining Application - Design Guidelines

## Design Approach: Material Design System + Document-Focused References

**Rationale**: Utility-focused legal document tool requiring clarity, efficiency, and professional presentation. Drawing from Google Docs (document handling), GitHub (diff views), and Linear (clean interface).

**Core Principles**: Information hierarchy, scanning efficiency, professional credibility, precise visual feedback

---

## Typography

**Font Stack**: Inter (UI elements), IBM Plex Mono (legal text/code blocks)

**Hierarchy**:
- H1: 2.5rem (40px), font-semibold - Main app title
- H2: 1.875rem (30px), font-semibold - Section headers
- H3: 1.5rem (24px), font-medium - Subsections
- Body: 1rem (16px), font-normal - UI text
- Legal Text: 0.875rem (14px), font-mono - Document content
- Small/Meta: 0.75rem (12px), font-normal - Timestamps, labels

**Line Height**: 1.6 for body text, 1.4 for headings, 1.8 for legal text (readability)

---

## Layout System

**Spacing Units**: Tailwind 2, 4, 6, 8, 12, 16 (consistent 4px baseline rhythm)

**Application Structure**:
- Top navbar: h-16 (64px) - Logo, upload action, user menu
- Left sidebar: w-64 (256px) - Document list, filters, version history
- Main content area: flex-1 with max-w-5xl - Document viewer/editor
- Right panel: w-80 (320px, toggleable) - Comments, metadata, section navigation

**Grid System**: 12-column grid for document layout, single column for reading pane

---

## Component Library

**Navigation**:
- Top bar: Horizontal with primary upload CTA (right-aligned), breadcrumbs (left)
- Sidebar: Collapsible accordion for document organization, search input at top

**Document Upload**:
- Drag-and-drop zone: Large dashed border area (h-64), centered icon + text
- File type indicators: DOC/PDF badges with icons
- Upload progress: Linear progress bar with percentage

**Document Viewer**:
- Split-pane layout: Original (left) vs. Redlined (right)
- Redline indicators: Strikethrough for deletions, underline for additions, highlight for modifications
- Line numbers: Absolute positioned, gray text, left margin
- Diff legend: Fixed top-right corner showing color meanings

**Forms**:
- Input fields: Border-2, rounded-lg, p-3, focus ring
- Labels: Above inputs, font-medium, mb-2
- Buttons: px-6 py-3, rounded-lg, font-medium
- Primary CTA: "Process Document" - prominent, solid background
- Secondary: "Download Redline" - outline style

**Data Display**:
- Document cards: Rounded-lg, p-6, shadow-sm, hover:shadow-md transition
- Version timeline: Vertical line with dots, timestamps, change summaries
- Statute reference tables: Striped rows, sortable columns, sticky headers

**Feedback States**:
- Processing: Skeleton loaders for document parsing, spinner for uploads
- Success: Green checkmark toast, top-right
- Error: Red banner with clear message and retry action
- Empty states: Centered icon + descriptive text + CTA

---

## Animations

**Minimal & Purposeful**:
- Document upload: Fade-in progress indicator (200ms)
- Sidebar toggle: Slide animation (300ms ease-out)
- Diff highlighting: Gentle background color transition on scroll-to-change (150ms)
- NO scroll effects, NO decorative animations

---

## Images

**No hero image** - This is a professional tool, not a marketing page.

**Icon Usage**: Heroicons for UI elements (document, upload, download, trash, search, filter icons)

**Document Thumbnails**: Generated previews of uploaded files in sidebar list

---

## Key Differentiators

- **Professional Legal Aesthetic**: Clean, authoritative, trustworthy - no playful elements
- **Document-First Layout**: Maximized reading area, minimal chrome, distraction-free
- **Precise Visual Feedback**: Clear distinction between original/modified text, section markers
- **Efficient Workflow**: One-click upload → automatic processing → downloadable output
- **Accessibility**: High contrast for legal text, keyboard navigation for document review, ARIA labels for screen readers

This design prioritizes clarity, efficiency, and professional presentation for legal professionals working with complex statutory text.