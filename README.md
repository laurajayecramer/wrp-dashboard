# WRP Task Dashboard

A Next.js web application for managing the production workflow of Waiting Room Publishing (WRP). The dashboard tracks editorial and marketing tasks across bimonthly cycles, with support for research briefs, quote requests, writing assignments, and social media content.

## Project Structure

```
wrp-dashboard/
  app/
    layout.js           # Root layout with Google Fonts
    page.js             # Home page wrapper
    globals.css         # Global styles and reset
  components/
    TaskDashboard.jsx   # Main dashboard component (use client)
  next.config.js        # Next.js configuration
  package.json          # Dependencies and scripts
  .gitignore           # Git ignore rules
```

## Features

### Core Functionality
- **Two tracks**: Editorial and Marketing (bimonthly cadence)
- **Task lifecycle**: Upcoming → Running → Review → Approved (with Blocked and Needs Changes states)
- **Dependency tracking**: Tasks can depend on upstream tasks
- **Review system**: Customizable review items per task with action states (approve, needs quotes, needs revision)
- **Business day calculations**: Due dates tracked relative to business days
- **Late task detection**: Tasks from prior cycles that aren't complete

### Data Persistence
- **LocalStorage integration**: All state automatically persists to browser storage
  - Persists: tasks array, current cycle, and research brief data
  - Auto-save with 300ms debounce to avoid excessive writes
  - Loads on component mount
- **Research Brief JSON uploads**: Load story data and frontmatter for research review

### UI Features
- **Responsive design**: Card-based task display with expandable details
- **Track badges**: Visual indicators for Editorial vs Marketing tasks
- **Category badges**: Color-coded by task category (research, docs, writing, editorial, social, web posting)
- **Status indicators**: Clear visual states for task progress
- **Cycle navigation**: Move to next cycle when all tasks approved
- **Filtering**: By status (Running, Review, Revisions, Blocked, Upcoming, Done) or late status
- **Add custom tasks**: Create ad-hoc tasks within any cycle or track

### Typography
- **DM Sans** (400, 500): Primary UI font
- **Cormorant Garamond** (400, 500, 600, italic): Headlines and serif accents
- **Playfair Display** (900): Logo

## Getting Started

### Installation

```bash
cd wrp-dashboard
npm install
```

### Development

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Production Build

```bash
npm run build
npm start
```

## How to Use

### Managing Tasks
1. **Select a track**: Home (all tasks), Editorial, or Marketing
2. **View cycle**: Current bimonthly cycle displays at the top
3. **Filter tasks**: Click stat cards to filter by status
4. **Expand task**: Click task name to view full description
5. **Submit for review**: Click "Submit for Review" when task is running
6. **Review items**: Load research briefs, then approve/flag individual items
7. **Approve**: Once all items are reviewed and no revisions are needed
8. **Request changes**: Send task back to running if revisions needed
9. **Advance cycle**: When all tasks approved, "Next cycle" button appears

### Loading Research Briefs
1. Open a Research Brief Documents task when it's running or in review
2. Click "Load JSON Files" or "Load More"
3. Select exported brief JSON files (one per magazine)
4. Brief data displays in the review panel

### Review Item Actions
- **✓ (Approve)**: Mark item as approved
- **Q (Needs Quotes)**: Flag for quote request workflow
- **✎ (Needs Revision)**: Mark for revision with optional notes
- **… (Notes)**: Add contextual notes to any item

## Data Format

### Research Brief JSON
```json
{
  "magazine": "The Grand Life",
  "themeThesis": "...",
  "snapshot": "...",
  "keyFindings": ["finding 1", "finding 2"],
  "stories": [
    {
      "title": "Story Title",
      "thesis": "...",
      "relevance": "...",
      "sources": [
        { "label": "Source Name", "url": "https://example.com" },
        "https://example.com"
      ],
      "angles": ["Angle 1"],
      "actionItems": "..."
    }
  ]
}
```

## LocalStorage

State is persisted under the key `wrp-dashboard-state`:

```json
{
  "tasks": [...],
  "currentCycle": { "year": 2025, "month": 1 },
  "briefData": { "stories": {...}, "frontmatter": {...} }
}
```

## Browser Compatibility

- Chrome/Edge 90+
- Firefox 88+
- Safari 15+

Requires localStorage support (modern browsers).

## Source Code Notes

- **"use client" directive**: Enables client-side interactivity in Next.js 14+
- **localStorage checks**: Wrapped in `typeof window !== "undefined"` for SSR safety
- **Debounced saves**: 300ms delay prevents excessive writes during rapid state changes
- **Source handling**: The dashboard handles both object-format sources `{label, url}` and plain URL strings
