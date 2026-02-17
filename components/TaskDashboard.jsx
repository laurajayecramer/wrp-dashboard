"use client";

import { useState, useMemo, useEffect, useCallback } from "react";

/* ── Constants ─────────────────────────────────────── */

const CATEGORIES = {
  research: { label: "Research", css: "cat-research" },
  docs: { label: "Documents", css: "cat-docs" },
  writing: { label: "Writing", css: "cat-writing" },
  editorial: { label: "Editorial", css: "cat-editorial" },
  social: { label: "Social", css: "cat-social" },
  publish: { label: "Web Posting", css: "cat-publish" },
};

const STATUS_FLOW = {
  upcoming: "Upcoming",
  blocked: "Blocked",
  running: "Running",
  review: "Ready for Review",
  approved: "Approved",
  needs_changes: "Needs Changes",
};

const STATUS_ORDER = ["running", "review", "needs_changes", "blocked", "upcoming", "approved"];

const CYCLE_MONTHS = [1, 3, 5, 7, 9, 11];

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

/* Review config per task template: defines what items appear in the review panel */
const REVIEW_CONFIGS = {
  1: { // Research Brief
    groups: [
      { label: "The Grand Life", itemCount: 10, itemLabel: "Story Idea" },
      { label: "Vital Years", itemCount: 10, itemLabel: "Story Idea" },
      { label: "Candlelight", itemCount: 10, itemLabel: "Story Idea" },
      { label: "Gigi", itemCount: 10, itemLabel: "Story Idea" },
    ],
    actions: ["approve", "needs_quotes", "needs_revision"],
    actionLabels: { approve: "Approve", needs_quotes: "Needs Quotes", needs_revision: "Needs Revision" },
  },
  2: { // Draft Quote Requests
    groups: [
      { label: "The Grand Life", itemCount: 0, itemLabel: "Request", dynamic: true },
      { label: "Vital Years", itemCount: 0, itemLabel: "Request", dynamic: true },
      { label: "Candlelight", itemCount: 0, itemLabel: "Request", dynamic: true },
      { label: "Gigi", itemCount: 0, itemLabel: "Request", dynamic: true },
    ],
    actions: ["approve", "needs_revision"],
    actionLabels: { approve: "Approve", needs_revision: "Needs Revision" },
  },
  3: { // Publish Quote Requests
    groups: [{ label: "Published Posts", itemCount: 0, itemLabel: "Post", dynamic: true }],
    actions: ["approve", "needs_revision"],
    actionLabels: { approve: "Approve", needs_revision: "Needs Revision" },
  },
  4: { // Collect Qwoted Responses
    groups: [
      { label: "The Grand Life", itemCount: 0, itemLabel: "Response", dynamic: true },
      { label: "Vital Years", itemCount: 0, itemLabel: "Response", dynamic: true },
      { label: "Candlelight", itemCount: 0, itemLabel: "Response", dynamic: true },
      { label: "Gigi", itemCount: 0, itemLabel: "Response", dynamic: true },
    ],
    actions: ["approve", "needs_revision"],
    actionLabels: { approve: "Use", needs_revision: "Skip" },
  },
  5: { // Writing Assignments
    groups: [{ label: "Writing Pieces", itemCount: 0, itemLabel: "Article", dynamic: true }],
    actions: ["approve", "needs_revision"],
    actionLabels: { approve: "Approve", needs_revision: "Needs Revision" },
  },
  6: { // Senior Editor Clean-up
    groups: [{ label: "Edited Pieces", itemCount: 0, itemLabel: "Article", dynamic: true }],
    actions: ["approve", "needs_revision"],
    actionLabels: { approve: "Approve", needs_revision: "Needs Revision" },
  },
  7: { // Issue Master Doc
    groups: [{ label: "Sections", itemCount: 0, itemLabel: "Section", dynamic: true }],
    actions: ["approve", "needs_revision"],
    actionLabels: { approve: "Approve", needs_revision: "Needs Revision" },
  },
  8: { // Image Sourcing
    groups: [
      { label: "The Grand Life", itemCount: 0, itemLabel: "Image", dynamic: true },
      { label: "Vital Years", itemCount: 0, itemLabel: "Image", dynamic: true },
      { label: "Candlelight", itemCount: 0, itemLabel: "Image", dynamic: true },
      { label: "Gigi", itemCount: 0, itemLabel: "Image", dynamic: true },
    ],
    actions: ["approve", "needs_revision"],
    actionLabels: { approve: "Approve", needs_revision: "Needs Revision" },
  },
};

const TASK_TEMPLATES = [
  { templateId: 1, name: "Research Brief Documents (All Magazines)", description: "Batch run: produce Research Brief documents for all four WRP magazines (The Grand Life, Vital Years, Candlelight, Gigi) in a single session. Includes cross-magazine sibling recommendations. Each document contains 10 fully developed story ideas with sourcing, angles, and action items.", category: "research", dueDay: 3, format: "4 × .json", dependsOnTemplate: null },
  { templateId: 2, name: "Draft Quote Requests", description: "Draft Qwoted.com expert requests for story ideas flagged as needing outside quotes during Research Brief review.", category: "docs", dueDay: 4, format: ".json", dependsOnTemplate: 1 },
  { templateId: 3, name: "Publish Quote Requests", description: "After approval, publish the finalized quote requests on qwoted.com via Chrome.", category: "publish", dueDay: 4, format: "Chrome · Qwoted", dependsOnTemplate: 2 },
  { templateId: 4, name: "Collect Qwoted Responses", description: "After a 3-day response window, collect expert responses from Qwoted via Chrome. Present responses for review before passing to Writing Assignments.", category: "research", dueDay: 7, format: ".json", dependsOnTemplate: 3 },
  { templateId: 5, name: "Writing Assignments", description: "Complete multiple writing assignments based on the Research Brief Documents, approved expert quotes, and editorial notes. Articles are written by staff writer avatars and formatted as .docx files.", category: "writing", dueDay: 9, format: ".docx + .json", dependsOnTemplate: 4 },
  { templateId: 6, name: "Senior Editor Clean-up", description: "Revise all writing assignments to meet Senior Editor standards.", category: "editorial", dueDay: 10, format: ".docx", dependsOnTemplate: 5 },
  { templateId: 8, name: "Image Sourcing", description: "Source and prepare images for all finalized articles — stock photos, illustrations, and magazine photography. Each article receives a primary image and optional secondary images. Outputs hosted image URLs ready for the Issue Master Doc and downstream social assets.", category: "editorial", dueDay: 11, format: "Image URLs", dependsOnTemplate: 6 },
  { templateId: 7, name: "Issue Master Doc", description: "Compile all finalized articles and their images into a data merge spreadsheet for InDesign handoff. Produces an .xlsx review copy and per-magazine tab-delimited .txt files for data merge import.", category: "docs", dueDay: 12, format: ".xlsx + 4 × .txt", dependsOnTemplate: 8 },
];

/* ── Marketing Track (Bimonthly — same cadence as Editorial) ── */

const MARKETING_REVIEW_CONFIGS = {
  101: { // Draft Social Media Content
    groups: [
      { label: "LinkedIn Posts", itemCount: 0, itemLabel: "Post", dynamic: true },
      { label: "Instagram Posts", itemCount: 0, itemLabel: "Post", dynamic: true },
    ],
    actions: ["approve", "needs_revision"],
    actionLabels: { approve: "Approve", needs_revision: "Needs Revision" },
  },
  102: { // Upload Social Content to Buffer
    groups: [
      { label: "LinkedIn Upload", itemCount: 0, itemLabel: "Batch", dynamic: true },
      { label: "Instagram Upload", itemCount: 0, itemLabel: "Batch", dynamic: true },
    ],
    actions: ["approve", "needs_revision"],
    actionLabels: { approve: "Approve", needs_revision: "Needs Revision" },
  },
  103: { // Create Social Assets
    groups: [
      { label: "LinkedIn Assets", itemCount: 0, itemLabel: "Asset", dynamic: true },
      { label: "Instagram Assets", itemCount: 0, itemLabel: "Asset", dynamic: true },
    ],
    actions: ["approve", "needs_revision"],
    actionLabels: { approve: "Approve", needs_revision: "Needs Revision" },
  },
};

const MARKETING_TEMPLATES = [
  { templateId: 101, name: "Draft Social Media Content", description: "Repurpose editorial content into B2B social posts for LinkedIn (primary) and Instagram (secondary). Targets healthcare, senior living, and end-of-life facility decision-makers.", category: "social", dueDay: 5, format: "2 × .csv", dependsOnTemplate: null, crossTrackDep: 7 },
  { templateId: 103, name: "Create Social Assets", description: "Produce all visual assets needed for the social content batch — LinkedIn carousels, Instagram quote cards, branded graphics, and magazine spread images. Resolves all [IMAGE: ...] placeholders in the Instagram CSV with hosted image URLs.", category: "social", dueDay: 7, format: "Image URLs + .pdf carousels", dependsOnTemplate: 101 },
  { templateId: 102, name: "Upload Social Content to Buffer", description: "After approval, upload the finalized social media CSVs to Buffer via Chrome. Separate uploads for LinkedIn and Instagram channels.", category: "publish", dueDay: 8, format: "Chrome · Buffer", dependsOnTemplate: 103 },
];

const ALL_REVIEW_CONFIGS = { ...REVIEW_CONFIGS, ...MARKETING_REVIEW_CONFIGS };

/* ── Research Brief data is loaded from JSON files via the BriefLoader ── */
/* Data shape: { stories: { "Magazine Name": [storyObj, ...] }, frontmatter: { "Magazine Name": { themeThesis, snapshot, keyFindings } } } */
const EMPTY_BRIEF_DATA = { stories: {}, frontmatter: {} };

const MAGAZINE_NAMES = ["The Grand Life", "Vital Years", "Candlelight", "Gigi"];

const WRITER_AVATARS = ["Ayala Martin", "Elizabeth Campbell", "Max Shevchenko"];
const WORD_COUNT_PRESETS = [800, 1000, 1200];

const catBadgeColors = {
  "cat-docs": { background: "#957083", color: "#f5efe7" },
  "cat-research": { background: "#BDC5CF", color: "#101211" },
  "cat-editorial": { background: "#E7DAD4", color: "#29281E" },
  "cat-writing": { background: "#857861", color: "#f5efe7" },
  "cat-social": { background: "#DFE3EA", color: "#29281E" },
  "cat-publish": { background: "#29281E", color: "#f5efe7" },
};

const statusColors = {
  upcoming: "#9a8a7e",
  blocked: "#b8a89e",
  running: "#48252F",
  review: "#6b5b52",
  approved: "#29281E",
  needs_changes: "#a0522d",
};

const actionColors = {
  approve: "#29281E",
  needs_quotes: "#48252F",
  needs_revision: "#a0522d",
  pending: "#d6d0c8",
};

/* ── Cycle helpers ─────────────────────────────────── */

function getCycleForDate(date) {
  const month = date.getMonth();
  const year = date.getFullYear();
  for (let i = CYCLE_MONTHS.length - 1; i >= 0; i--) {
    if (month >= CYCLE_MONTHS[i]) return { year, month: CYCLE_MONTHS[i] };
  }
  return { year: year - 1, month: 11 };
}

function getNextCycle(cycle) {
  const idx = CYCLE_MONTHS.indexOf(cycle.month);
  if (idx < CYCLE_MONTHS.length - 1) return { year: cycle.year, month: CYCLE_MONTHS[idx + 1] };
  return { year: cycle.year + 1, month: CYCLE_MONTHS[0] };
}

function cycleKey(cycle) { return `${cycle.year}-${String(cycle.month + 1).padStart(2, "0")}`; }
function cycleLabel(cycle) { return `${MONTH_NAMES[cycle.month]} ${cycle.year}`; }
function cycleLabelBimonthly(cycle) { return `${MONTH_NAMES[cycle.month]}/${MONTH_NAMES[(cycle.month + 1) % 12]} ${cycle.year}`; }
function isSameCycle(a, b) { return a.year === b.year && a.month === b.month; }
function isCycleBefore(a, b) { return a.year < b.year || (a.year === b.year && a.month < b.month); }
function parseCycleKey(key) { const [y, m] = key.split("-").map(Number); return { year: y, month: m - 1 }; }

/* ── Task helpers ──────────────────────────────────── */

function buildReviewItems(templateId, briefStories) {
  const config = ALL_REVIEW_CONFIGS[templateId];
  if (!config) return [];
  const items = [];
  let counter = 1;
  for (const group of config.groups) {
    const stories = (briefStories || {})[group.label];
    const count = stories ? stories.length : group.itemCount;
    for (let i = 0; i < count; i++) {
      const story = stories ? stories[i] : null;
      items.push({
        id: counter++,
        group: group.label,
        title: story ? story.title : `${group.itemLabel} ${i + 1}`,
        story: story || null,
        action: "pending",
        notes: "",
        avatar: "",
        wordCount: 1000,
      });
    }
  }
  return items;
}

function generateCycleTasks(cycle) {
  const key = cycleKey(cycle);
  return TASK_TEMPLATES.map((tpl) => ({
    id: `${key}-${tpl.templateId}`,
    templateId: tpl.templateId,
    cycle: key,
    track: "editorial",
    name: tpl.name,
    description: tpl.description,
    category: tpl.category,
    dueDay: tpl.dueDay,
    format: tpl.format,
    dependsOnTemplate: tpl.dependsOnTemplate,
    dependsOn: tpl.dependsOnTemplate ? `${key}-${tpl.dependsOnTemplate}` : null,
    status: "upcoming",
    revisions: 0,
    reviewItems: [],
  }));
}

function generateMarketingCycleTasks(cycle) {
  const key = cycleKey(cycle);
  return MARKETING_TEMPLATES.map((tpl) => ({
    id: `mkt-${key}-${tpl.templateId}`,
    templateId: tpl.templateId,
    cycle: key,
    track: "marketing",
    name: tpl.name,
    description: tpl.description,
    category: tpl.category,
    dueDay: tpl.dueDay,
    format: tpl.format,
    dependsOnTemplate: tpl.dependsOnTemplate,
    dependsOn: tpl.crossTrackDep ? `${key}-${tpl.crossTrackDep}` : tpl.dependsOnTemplate ? `mkt-${key}-${tpl.dependsOnTemplate}` : null,
    status: "upcoming",
    revisions: 0,
    reviewItems: [],
  }));
}

function getBusinessDay(date) {
  const year = date.getFullYear();
  const month = date.getMonth();
  let count = 0;
  for (let d = 1; d <= date.getDate(); d++) {
    const day = new Date(year, month, d).getDay();
    if (day !== 0 && day !== 6) count++;
  }
  return count;
}

function isDueInCycle(task, currentCycle) {
  const taskCycle = parseCycleKey(task.cycle);
  if (isCycleBefore(taskCycle, currentCycle)) return true;
  if (isSameCycle(taskCycle, currentCycle)) {
    if (!task.dueDay) return false;
    const today = new Date();
    if (today.getMonth() >= taskCycle.month) return getBusinessDay(today) >= task.dueDay;
  }
  return false;
}

function isDependencyMet(task, allTasks) {
  if (!task.dependsOn) return true;
  const upstream = allTasks.find((t) => t.id === task.dependsOn);
  return upstream && upstream.status === "approved";
}

function getBlockingTaskName(task, allTasks) {
  if (!task.dependsOn) return null;
  const upstream = allTasks.find((t) => t.id === task.dependsOn);
  if (upstream && upstream.status !== "approved") return upstream.name;
  return null;
}

function isTaskLate(task, currentCycle) {
  const taskCycle = parseCycleKey(task.cycle);
  return isCycleBefore(taskCycle, currentCycle) && task.status !== "approved";
}

/* ── Shared styles ─────────────────────────────────── */

const btnBase = {
  fontFamily: "'DM Sans', sans-serif", fontSize: "10px", fontWeight: 500,
  letterSpacing: "1.5px", textTransform: "uppercase", padding: "10px 28px",
  border: "none", cursor: "pointer", transition: "all 0.2s ease",
};

const btnGhost = {
  ...btnBase, padding: "10px 20px", background: "transparent",
  color: "#9a8a7e", border: "1px solid #d6d0c8",
};

const inputStyle = {
  fontFamily: "'DM Sans', sans-serif", width: "100%", padding: "10px 14px",
  fontSize: "13px", border: "1px solid #d6d0c8", background: "#faf7f3",
  color: "#101211", boxSizing: "border-box",
};

const labelStyle = {
  display: "block", fontSize: "9px", fontWeight: 500, letterSpacing: "1.5px",
  textTransform: "uppercase", color: "#9a8a7e", marginBottom: "6px",
};

/* ── BriefLoader — file input for importing Research Brief JSON ── */

function BriefLoader({ briefData, onLoad }) {
  const loaded = MAGAZINE_NAMES.filter((m) => briefData.stories[m] && briefData.stories[m].length > 0);
  const remaining = MAGAZINE_NAMES.filter((m) => !briefData.stories[m] || briefData.stories[m].length === 0);

  const handleFiles = (e) => {
    const files = Array.from(e.target.files);
    files.forEach((file) => {
      const reader = new FileReader();
      reader.onload = (evt) => {
        try {
          const json = JSON.parse(evt.target.result);
          if (json.magazine && json.stories) onLoad(json);
        } catch (err) { /* invalid JSON, silently skip */ }
      };
      reader.readAsText(file);
    });
    e.target.value = "";
  };

  return (
    <div style={{
      marginTop: "16px", padding: "16px", background: "#eae5df",
      borderLeft: loaded.length === 4 ? "3px solid #29281E" : "3px solid #d6d0c8",
    }}>
      <div style={{
        fontSize: "9px", fontWeight: 500, letterSpacing: "1.5px",
        textTransform: "uppercase", color: "#48252F", marginBottom: "10px",
      }}>
        Research Briefs — {loaded.length} of 4 loaded
      </div>

      {loaded.length > 0 && (
        <div style={{ marginBottom: "10px" }}>
          {loaded.map((m) => (
            <div key={m} style={{
              fontSize: "11px", color: "#29281E", marginBottom: "3px",
              display: "flex", alignItems: "center", gap: "6px",
            }}>
              <span style={{ color: "#29281E" }}>&#10003;</span> {m} — {briefData.stories[m].length} stories
            </div>
          ))}
        </div>
      )}

      {remaining.length > 0 && (
        <div style={{ marginBottom: "10px" }}>
          {remaining.map((m) => (
            <div key={m} style={{ fontSize: "11px", color: "#9a8a7e", marginBottom: "3px" }}>
              &#9675; {m}
            </div>
          ))}
        </div>
      )}

      <label style={{
        display: "inline-block", ...btnGhost, padding: "6px 14px",
        fontSize: "9px", cursor: "pointer",
      }}>
        {loaded.length === 0 ? "Load JSON Files" : loaded.length < 4 ? "Load More" : "Replace"}
        <input
          type="file"
          accept=".json"
          multiple
          onChange={handleFiles}
          style={{ display: "none" }}
        />
      </label>

      {loaded.length === 4 && (
        <span style={{
          fontSize: "10px", color: "#29281E", fontWeight: 500,
          letterSpacing: "0.5px", marginLeft: "12px",
        }}>
          Ready for review
        </span>
      )}
    </div>
  );
}

/* ── ReviewPanel ───────────────────────────────────── */

function BriefingHeader({ groupName, frontmatter }) {
  const [open, setOpen] = useState(true);
  const fm = (frontmatter || {})[groupName];
  if (!fm) return null;

  return (
    <div style={{
      background: "#eae5df", padding: open ? "16px 18px" : "12px 18px",
      marginBottom: "10px", cursor: "pointer", transition: "all 0.2s ease",
    }} onClick={() => setOpen(!open)}>
      <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
        <span style={{ fontSize: "11px", color: "#6b5b52", userSelect: "none", width: "12px" }}>
          {open ? "▾" : "▸"}
        </span>
        <div style={{
          fontSize: "9px", fontWeight: 500, letterSpacing: "1.2px",
          textTransform: "uppercase", color: "#48252F",
        }}>
          Executive Summary
        </div>
      </div>

      {open && (
        <div style={{ marginTop: "12px", marginLeft: "18px" }}>
          <div style={{ marginBottom: "12px" }}>
            <div style={{
              fontSize: "8px", fontWeight: 500, letterSpacing: "1.2px",
              textTransform: "uppercase", color: "#9a8a7e", marginBottom: "4px",
            }}>Theme Thesis</div>
            <div style={{
              fontSize: "13px", color: "#101211", lineHeight: 1.65,
              fontFamily: "'Cormorant Garamond', Georgia, serif", fontWeight: 400,
            }}>{fm.themeThesis}</div>
          </div>

          <div style={{ marginBottom: "12px" }}>
            <div style={{
              fontSize: "8px", fontWeight: 500, letterSpacing: "1.2px",
              textTransform: "uppercase", color: "#9a8a7e", marginBottom: "4px",
            }}>Research Snapshot</div>
            <div style={{ fontSize: "12px", color: "#6b5b52", lineHeight: 1.5 }}>{fm.snapshot}</div>
          </div>

          {fm.keyFindings && fm.keyFindings.length > 0 && (
            <div>
              <div style={{
                fontSize: "8px", fontWeight: 500, letterSpacing: "1.2px",
                textTransform: "uppercase", color: "#9a8a7e", marginBottom: "4px",
              }}>Key Findings</div>
              {fm.keyFindings.map((f, idx) => (
                <div key={idx} style={{
                  fontSize: "12px", color: "#6b5b52", lineHeight: 1.5,
                  paddingLeft: "12px", borderLeft: "2px solid #d6d0c8", marginBottom: "4px",
                }}>{f}</div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function ReviewPanel({ task, onUpdateReview, onAddItem, briefFrontmatter }) {
  const config = ALL_REVIEW_CONFIGS[task.templateId];
  if (!config) return null;

  const items = task.reviewItems || [];
  const groups = [...new Set(items.map((i) => i.group))];
  const hasDynamicGroups = config.groups.some((g) => g.dynamic);

  const allReviewed = items.length > 0 && items.every((i) => i.action !== "pending");
  const approvedCount = items.filter((i) => i.action === "approve").length;
  const flaggedCount = items.filter((i) => i.action !== "approve" && i.action !== "pending").length;

  return (
    <div style={{
      marginTop: "20px", paddingTop: "16px", borderTop: "1px solid #e5dfd8",
    }}>
      <div style={{ ...labelStyle, marginBottom: "12px" }}>
        Review Items — {approvedCount} approved, {flaggedCount} flagged, {items.filter((i) => i.action === "pending").length} pending
      </div>

      {groups.map((groupName) => {
        const groupItems = items.filter((i) => i.group === groupName);
        return (
          <div key={groupName} style={{ marginBottom: "24px" }}>
            {groups.length > 1 && (
              <div style={{
                fontFamily: "'Cormorant Garamond', Georgia, serif",
                fontSize: "18px", fontWeight: 500, color: "#101211",
                marginBottom: "10px", paddingBottom: "8px",
                borderBottom: "1px solid #d6d0c8",
              }}>
                {groupName}
              </div>
            )}

            {/* Executive summary briefing per magazine */}
            <BriefingHeader groupName={groupName} frontmatter={briefFrontmatter} />

            {groupItems.map((item) => (
              <ReviewItem
                key={item.id}
                item={item}
                actions={config.actions}
                actionLabels={config.actionLabels}
                templateId={task.templateId}
                onChange={(updated) => onUpdateReview(task.id, item.id, updated)}
              />
            ))}
          </div>
        );
      })}

      {hasDynamicGroups && (
        <button
          onClick={() => onAddItem(task.id)}
          style={{
            ...btnGhost, padding: "6px 14px", fontSize: "9px", marginBottom: "12px",
          }}
        >+ Add Item</button>
      )}

      {!allReviewed && items.length > 0 && (
        <div style={{ fontSize: "11px", color: "#9a8a7e", fontStyle: "italic", marginTop: "8px" }}>
          Review all items before approving or requesting changes
        </div>
      )}
    </div>
  );
}

const storyFieldLabel = {
  fontSize: "8px", fontWeight: 500, letterSpacing: "1.2px",
  textTransform: "uppercase", color: "#9a8a7e", marginBottom: "3px",
};

function ReviewItem({ item, actions, actionLabels, templateId, onChange }) {
  const [expanded, setExpanded] = useState(false);
  const [showNotes, setShowNotes] = useState(!!item.notes);
  const story = item.story;
  const showAssignment = templateId === 1 && item.action === "approve";

  return (
    <div style={{
      background: "#f5efe7", marginBottom: "6px",
      borderLeft: item.action !== "pending" ? `3px solid ${actionColors[item.action]}` : "3px solid transparent",
    }}>
      {/* Header row */}
      <div
        style={{
          padding: "12px 14px", display: "flex", alignItems: "center", gap: "8px",
          cursor: story ? "pointer" : "default",
        }}
        onClick={() => story && setExpanded(!expanded)}
      >
        {story && (
          <span style={{ fontSize: "11px", color: "#9a8a7e", marginRight: "2px", userSelect: "none", width: "12px", flexShrink: 0 }}>
            {expanded ? "▾" : "▸"}
          </span>
        )}

        <div style={{ flex: 1, minWidth: 0 }}>
          {story ? (
            <>
              <div style={{
                fontFamily: "'Cormorant Garamond', Georgia, serif",
                fontSize: "15px", fontWeight: 500, color: "#101211", lineHeight: 1.3,
              }}>
                {item.title}
              </div>
              {!expanded && (
                <div style={{ fontSize: "11px", color: "#9a8a7e", marginTop: "2px", lineHeight: 1.4 }}>
                  {story.thesis.length > 120 ? story.thesis.slice(0, 120) + "..." : story.thesis}
                </div>
              )}
            </>
          ) : (
            <input
              type="text"
              value={item.title}
              onChange={(e) => onChange({ ...item, title: e.target.value })}
              onClick={(e) => e.stopPropagation()}
              style={{
                flex: 1, fontFamily: "'DM Sans', sans-serif", fontSize: "13px",
                color: "#101211", background: "transparent", border: "none",
                borderBottom: "1px solid transparent", padding: "2px 0",
                outline: "none", width: "100%",
              }}
              onFocus={(e) => e.target.style.borderBottomColor = "#d6d0c8"}
              onBlur={(e) => e.target.style.borderBottomColor = "transparent"}
            />
          )}
        </div>

        {/* Action toggles */}
        <div style={{ display: "flex", gap: "4px", flexShrink: 0 }} onClick={(e) => e.stopPropagation()}>
          {actions.map((action) => (
            <button
              key={action}
              onClick={() => onChange({ ...item, action: item.action === action ? "pending" : action })}
              title={actionLabels[action]}
              style={{
                fontSize: "8px", fontWeight: 500, letterSpacing: "0.8px",
                textTransform: "uppercase", padding: "4px 8px",
                border: item.action === action ? "none" : "1px solid #d6d0c8",
                background: item.action === action ? actionColors[action] : "transparent",
                color: item.action === action ? "#f5efe7" : "#9a8a7e",
                cursor: "pointer", transition: "all 0.15s ease",
                fontFamily: "'DM Sans', sans-serif",
              }}
            >
              {action === "approve" ? "✓" : action === "needs_quotes" ? "Q" : "✎"}
            </button>
          ))}
          <button
            onClick={() => setShowNotes(!showNotes)}
            title="Add notes"
            style={{
              fontSize: "8px", padding: "4px 8px",
              border: "1px solid #d6d0c8", background: showNotes ? "#e5dfd8" : "transparent",
              color: "#9a8a7e", cursor: "pointer", fontFamily: "'DM Sans', sans-serif",
            }}
          >…</button>
        </div>
      </div>

      {/* Action label */}
      {item.action !== "pending" && (
        <div style={{
          fontSize: "9px", fontWeight: 500, letterSpacing: "1px",
          textTransform: "uppercase", color: actionColors[item.action],
          padding: "0 14px 8px", marginLeft: story ? "26px" : "0",
        }}>
          {actionLabels[item.action]}
        </div>
      )}

      {/* Writer assignment + word count (Research Brief approved items only) */}
      {showAssignment && (
        <div style={{
          padding: "8px 14px 10px", marginLeft: story ? "26px" : "0",
          display: "flex", gap: "12px", alignItems: "center",
          borderTop: "1px solid #e5dfd8",
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
            <span style={{ ...storyFieldLabel, marginBottom: 0 }}>Writer</span>
            <select
              value={item.avatar || ""}
              onChange={(e) => { e.stopPropagation(); onChange({ ...item, avatar: e.target.value }); }}
              onClick={(e) => e.stopPropagation()}
              style={{
                fontFamily: "'DM Sans', sans-serif", fontSize: "12px",
                padding: "4px 8px", border: "1px solid #d6d0c8",
                background: "#faf7f3", color: item.avatar ? "#101211" : "#9a8a7e",
                cursor: "pointer", outline: "none",
              }}
            >
              <option value="">Assign writer...</option>
              {WRITER_AVATARS.map((name) => (
                <option key={name} value={name}>{name}</option>
              ))}
            </select>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
            <span style={{ ...storyFieldLabel, marginBottom: 0 }}>Words</span>
            <select
              value={item.wordCount || 1000}
              onChange={(e) => { e.stopPropagation(); onChange({ ...item, wordCount: parseInt(e.target.value, 10) }); }}
              onClick={(e) => e.stopPropagation()}
              style={{
                fontFamily: "'DM Sans', sans-serif", fontSize: "12px",
                padding: "4px 8px", border: "1px solid #d6d0c8",
                background: "#faf7f3", color: "#101211",
                cursor: "pointer", outline: "none",
              }}
            >
              {WORD_COUNT_PRESETS.map((wc) => (
                <option key={wc} value={wc}>{wc.toLocaleString()}</option>
              ))}
            </select>
          </div>
        </div>
      )}

      {/* Expanded story content */}
      {expanded && story && (
        <div style={{
          padding: "0 14px 16px", marginLeft: "26px",
          borderTop: "1px solid #e5dfd8", marginTop: "0",
        }}>
          {story.altTitle && (
            <div style={{ fontSize: "12px", color: "#6b5b52", fontStyle: "italic", marginTop: "12px", marginBottom: "12px" }}>
              Alt title: {story.altTitle}
            </div>
          )}

          <div style={{ marginBottom: "12px" }}>
            <div style={storyFieldLabel}>Thesis / Pitch</div>
            <div style={{ fontSize: "13px", color: "#101211", lineHeight: 1.6 }}>{story.thesis}</div>
          </div>

          {story.relevance && (
            <div style={{ marginBottom: "12px" }}>
              <div style={storyFieldLabel}>Why Now</div>
              <div style={{ fontSize: "13px", color: "#6b5b52", lineHeight: 1.6 }}>{story.relevance}</div>
            </div>
          )}

          {story.sources && story.sources.length > 0 && (
            <div style={{ marginBottom: "12px" }}>
              <div style={storyFieldLabel}>Sources</div>
              {story.sources.map((s, idx) => {
                const label = typeof s === "object" ? s.label : s;
                const url = typeof s === "object" ? s.url : s;
                return (
                  <div key={idx} style={{ fontSize: "12px", color: "#48252F", marginBottom: "2px" }}>
                    {label} {url && url !== "#" && <span style={{ color: "#9a8a7e" }}>({url})</span>}
                  </div>
                );
              })}
            </div>
          )}

          {story.angles && story.angles.length > 0 && (
            <div style={{ marginBottom: "12px" }}>
              <div style={storyFieldLabel}>Story Angles</div>
              {story.angles.map((a, idx) => (
                <div key={idx} style={{ fontSize: "12px", color: "#6b5b52", lineHeight: 1.5, marginBottom: "4px", paddingLeft: "12px", borderLeft: "2px solid #d6d0c8" }}>
                  {a}
                </div>
              ))}
            </div>
          )}

          {story.actionItems && (
            <div>
              <div style={storyFieldLabel}>Action Items</div>
              <div style={{ fontSize: "12px", color: "#6b5b52", lineHeight: 1.5 }}>{story.actionItems}</div>
            </div>
          )}
        </div>
      )}

      {/* Notes field */}
      {showNotes && (
        <div style={{ padding: "0 14px 12px", marginLeft: story ? "26px" : "0" }}>
          <textarea
            value={item.notes}
            onChange={(e) => onChange({ ...item, notes: e.target.value })}
            placeholder={item.action === "needs_revision" ? "Revision notes — these become instructions for the rewrite..." : item.action === "needs_quotes" ? "Notes for the quote request (carries into Draft Quote Requests)..." : "Notes..."}
            rows={2}
            onClick={(e) => e.stopPropagation()}
            style={{
              fontFamily: "'DM Sans', sans-serif", fontSize: "12px",
              padding: "8px", border: "1px solid #d6d0c8", background: "#faf7f3",
              color: "#6b5b52", resize: "vertical", boxSizing: "border-box",
              width: "100%", outline: "none",
            }}
          />
        </div>
      )}
    </div>
  );
}

/* ── ReviewSummary (shows flagged items after approval) ── */

function ReviewSummary({ task }) {
  const items = task.reviewItems || [];
  if (items.length === 0) return null;

  const flagged = items.filter((i) => i.action !== "approve" && i.action !== "pending");
  if (flagged.length === 0) return null;

  const groups = [...new Set(flagged.map((i) => i.group))];
  const needsQuotes = items.filter((i) => i.action === "needs_quotes");
  const needsRevision = items.filter((i) => i.action === "needs_revision");

  return (
    <div style={{
      marginTop: "16px", padding: "14px 16px", background: "#eae5df",
      borderLeft: "3px solid #48252F",
    }}>
      <div style={{
        fontSize: "9px", fontWeight: 500, letterSpacing: "1.5px",
        textTransform: "uppercase", color: "#48252F", marginBottom: "10px",
      }}>
        Review Summary
      </div>

      {needsQuotes.length > 0 && (
        <div style={{ marginBottom: needsRevision.length > 0 ? "10px" : 0 }}>
          <div style={{
            fontSize: "10px", fontWeight: 500, letterSpacing: "0.8px",
            textTransform: "uppercase", color: "#6b5b52", marginBottom: "6px",
          }}>
            Needs Quotes ({needsQuotes.length}) — feeds into Draft Quote Requests
          </div>
          {groups.map((groupName) => {
            const groupQuotes = needsQuotes.filter((i) => i.group === groupName);
            if (groupQuotes.length === 0) return null;
            return (
              <div key={groupName} style={{ marginBottom: "4px" }}>
                <span style={{ fontSize: "11px", fontWeight: 500, color: "#48252F" }}>
                  {groupName}:
                </span>{" "}
                <span style={{ fontSize: "11px", color: "#6b5b52" }}>
                  {groupQuotes.map((i) => i.title).join(", ")}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {needsRevision.length > 0 && (
        <div>
          <div style={{
            fontSize: "10px", fontWeight: 500, letterSpacing: "0.8px",
            textTransform: "uppercase", color: "#a0522d", marginBottom: "6px",
          }}>
            Needs Revision ({needsRevision.length})
          </div>
          {groups.map((groupName) => {
            const groupRevisions = needsRevision.filter((i) => i.group === groupName);
            if (groupRevisions.length === 0) return null;
            return (
              <div key={groupName} style={{ marginBottom: "4px" }}>
                <span style={{ fontSize: "11px", fontWeight: 500, color: "#a0522d" }}>
                  {groupName}:
                </span>{" "}
                <span style={{ fontSize: "11px", color: "#6b5b52" }}>
                  {groupRevisions.map((i) => i.title).join(", ")}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ── TaskCard ──────────────────────────────────────── */

const trackBadgeColors = {
  editorial: { background: "#d6d0c8", color: "#48252F" },
  marketing: { background: "#48252F", color: "#f5efe7" },
};

function TaskCard({ task, onAction, onUpdateReview, onAddReviewItem, blockedBy, late, briefData, onLoadBrief, showTrackBadge }) {
  const [expanded, setExpanded] = useState(false);
  const isDone = task.status === "approved";
  const isBlocked = task.status === "blocked";
  const isReview = task.status === "review";
  const badgeStyle = catBadgeColors[CATEGORIES[task.category].css] || {};
  const taskCycle = parseCycleKey(task.cycle);

  const reviewItems = task.reviewItems || [];
  const allReviewed = reviewItems.length > 0 && reviewItems.every((i) => i.action !== "pending");
  const hasRevisions = reviewItems.some((i) => i.action === "needs_revision");
  const canApprove = allReviewed && !hasRevisions;
  const canRequestChanges = allReviewed && hasRevisions;

  return (
    <div style={{
      background: isDone ? "#eae5df" : isBlocked ? "#edeae6" : late ? "#f5f0ea" : "#faf7f3",
      padding: "24px",
      opacity: isDone ? 0.5 : isBlocked ? 0.6 : 1,
      borderBottom: "1px solid #d6d0c8",
      borderLeft: late ? "3px solid #a0522d" : "3px solid transparent",
      transition: "all 0.2s ease",
    }}>
      {late && (
        <div style={{
          fontSize: "9px", fontWeight: 500, letterSpacing: "1.5px",
          textTransform: "uppercase", color: "#a0522d", marginBottom: "8px",
        }}>
          Late — {cycleLabelBimonthly(taskCycle)} cycle
        </div>
      )}

      <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "10px", flexWrap: "wrap" }}>
        {showTrackBadge && (
          <span style={{
            fontSize: "8px", fontWeight: 500, letterSpacing: "1.5px",
            textTransform: "uppercase", padding: "3px 8px", display: "inline-block",
            ...trackBadgeColors[task.track || "editorial"],
          }}>
            {(task.track || "editorial") === "editorial" ? "Editorial" : "Marketing"}
          </span>
        )}
        <span style={{
          fontSize: "9px", fontWeight: 500, letterSpacing: "1.2px",
          textTransform: "uppercase", padding: "4px 10px", display: "inline-block",
          ...badgeStyle,
        }}>
          {CATEGORIES[task.category].label}
        </span>
        <span style={{
          fontSize: "9px", fontWeight: 500, letterSpacing: "1px",
          textTransform: "uppercase", color: statusColors[task.status] || "#9a8a7e",
        }}>
          {STATUS_FLOW[task.status]}
        </span>
        {task.revisions > 0 && (
          <span style={{
            fontSize: "9px", fontWeight: 500, letterSpacing: "1px",
            textTransform: "uppercase", color: "#a0522d",
          }}>· Rev {task.revisions}</span>
        )}
      </div>

      <div
        onClick={() => setExpanded(!expanded)}
        style={{
          fontFamily: "'Cormorant Garamond', Georgia, 'Times New Roman', serif",
          fontSize: "20px", fontWeight: 500,
          color: isDone ? "#9a8a7e" : "#101211",
          cursor: "pointer", lineHeight: 1.3, letterSpacing: "-0.2px",
          textDecoration: isDone ? "line-through" : "none",
        }}
      >
        {task.name}
      </div>

      <div style={{ fontSize: "12px", color: "#9a8a7e", marginTop: "4px", letterSpacing: "0.2px" }}>
        Day {task.dueDay} · {cycleLabelBimonthly(taskCycle)}{task.format ? ` · ${task.format}` : ""}
      </div>

      {isBlocked && blockedBy && (
        <div style={{
          fontSize: "11px", color: "#b8a89e", marginTop: "8px",
          fontStyle: "italic", letterSpacing: "0.2px",
        }}>
          Waiting on: {blockedBy}
        </div>
      )}

      {expanded && (
        <div style={{ fontSize: "13px", color: "#6b5b52", marginTop: "12px", lineHeight: 1.7, letterSpacing: "0.1px" }}>
          {task.description}
        </div>
      )}

      {/* Brief loader (appears when Research Brief task is running or in review) */}
      {task.templateId === 1 && (task.status === "running" || task.status === "review") && (
        <BriefLoader briefData={briefData} onLoad={onLoadBrief} />
      )}

      {/* Review panel (active review) */}
      {isReview && (
        <ReviewPanel task={task} onUpdateReview={onUpdateReview} onAddItem={onAddReviewItem} briefFrontmatter={briefData.frontmatter} />
      )}

      {/* Review summary (post-approval handoff) */}
      {isDone && task.reviewItems && task.reviewItems.length > 0 && (
        <ReviewSummary task={task} />
      )}

      {/* Running → Submit for Review */}
      {task.status === "running" && (
        <div style={{ display: "flex", gap: "12px", marginTop: "20px", paddingTop: "16px", borderTop: "1px solid #e5dfd8" }}>
          <button onClick={() => onAction(task.id, "review")} style={{
            ...btnBase, flex: 1, background: "#6b5b52", color: "#f5efe7",
          }}>Submit for Review</button>
        </div>
      )}

      {/* Review → Approve / Request Changes (gated by review completion + revision check) */}
      {isReview && (
        <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginTop: "16px" }}>
          <div style={{ display: "flex", gap: "12px" }}>
            <button
              onClick={() => canApprove && onAction(task.id, "approved")}
              style={{
                ...btnBase, flex: 1,
                background: canApprove ? "#29281E" : "#d6d0c8",
                color: canApprove ? "#f5efe7" : "#9a8a7e",
                cursor: canApprove ? "pointer" : "not-allowed",
              }}
            >Approve All</button>
            <button
              onClick={() => canRequestChanges && onAction(task.id, "needs_changes")}
              style={{
                ...btnGhost,
                opacity: canRequestChanges ? 1 : 0.4,
                cursor: canRequestChanges ? "pointer" : "not-allowed",
              }}
            >Request Changes</button>
          </div>
          {allReviewed && hasRevisions && (
            <div style={{
              fontSize: "11px", color: "#a0522d", fontStyle: "italic",
              letterSpacing: "0.2px", paddingLeft: "2px",
            }}>
              {reviewItems.filter((i) => i.action === "needs_revision").length} item{reviewItems.filter((i) => i.action === "needs_revision").length !== 1 ? "s" : ""} marked for revision — resolve before approving
            </div>
          )}
        </div>
      )}

      {task.status === "needs_changes" && (
        <div style={{ display: "flex", gap: "12px", marginTop: "20px", paddingTop: "16px", borderTop: "1px solid #e5dfd8" }}>
          <button onClick={() => onAction(task.id, "running")} style={{
            ...btnBase, flex: 1, background: "#48252F", color: "#f5efe7",
          }}>Rerun Task</button>
        </div>
      )}
    </div>
  );
}

/* ── AddTaskModal ──────────────────────────────────── */

function AddTaskModal({ onAdd, onClose, activeCycle, activeTrack, showTrackPicker, editorialCycle, marketingCycle }) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("research");
  const [dueDay, setDueDay] = useState("");
  const [track, setTrack] = useState("editorial");

  const resolvedTrack = showTrackPicker ? track : activeTrack;
  const displayCycle = showTrackPicker
    ? (track === "marketing" ? marketingCycle : editorialCycle)
    : activeCycle;

  const handleSubmit = () => {
    if (!name.trim()) return;
    onAdd({ name: name.trim(), description: description.trim(), category, dueDay: dueDay ? parseInt(dueDay) : null, track: showTrackPicker ? track : undefined });
    onClose();
  };

  return (
    <div
      onClick={(e) => e.target === e.currentTarget && onClose()}
      style={{
        position: "fixed", inset: 0, background: "rgba(41, 40, 30, 0.4)",
        display: "flex", alignItems: "center", justifyContent: "center",
        zIndex: 50, padding: "24px", backdropFilter: "blur(2px)",
      }}
    >
      <div style={{ background: "#f5efe7", width: "100%", maxWidth: "440px", padding: "40px" }}>
        <h2 style={{
          fontFamily: "'Cormorant Garamond', Georgia, serif",
          fontSize: "24px", fontWeight: 400, marginBottom: "6px", color: "#101211",
        }}>New Task</h2>
        <div style={{ fontSize: "11px", color: "#9a8a7e", marginBottom: "24px", letterSpacing: "0.3px" }}>
          Adding to {cycleLabelBimonthly(displayCycle)} cycle
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          {showTrackPicker && (
            <div>
              <label style={labelStyle}>Track</label>
              <select value={track} onChange={(e) => setTrack(e.target.value)} style={inputStyle}>
                <option value="editorial">Editorial (Bimonthly)</option>
                <option value="marketing">Marketing (Bimonthly)</option>
              </select>
            </div>
          )}
          <div>
            <label style={labelStyle}>Task Name</label>
            <input type="text" value={name} onChange={(e) => setName(e.target.value)}
              style={inputStyle} placeholder="e.g., Weekly Status Report" />
          </div>
          <div>
            <label style={labelStyle}>Description</label>
            <textarea value={description} onChange={(e) => setDescription(e.target.value)}
              style={{ ...inputStyle, resize: "vertical" }} rows={2} placeholder="What should be done?" />
          </div>
          <div style={{ display: "flex", gap: "16px" }}>
            <div style={{ flex: 1 }}>
              <label style={labelStyle}>Category</label>
              <select value={category} onChange={(e) => setCategory(e.target.value)} style={inputStyle}>
                {Object.entries(CATEGORIES).map(([key, val]) => (
                  <option key={key} value={key}>{val.label}</option>
                ))}
              </select>
            </div>
            <div style={{ flex: 1 }}>
              <label style={labelStyle}>Due Day (Business Day)</label>
              <input type="number" min="1" max="23" value={dueDay}
                onChange={(e) => setDueDay(e.target.value)} style={inputStyle} placeholder="e.g., 3" />
            </div>
          </div>
        </div>
        <div style={{ display: "flex", gap: "12px", marginTop: "28px" }}>
          <button onClick={handleSubmit} style={{
            ...btnBase, flex: 1, background: "#48252F", color: "#f5efe7",
          }}>Add Task</button>
          <button onClick={onClose} style={btnGhost}>Cancel</button>
        </div>
      </div>
    </div>
  );
}

/* ── Main Dashboard ────────────────────────────────── */

export default function TaskDashboard() {
  const [currentCycle, setCurrentCycle] = useState(() => getCycleForDate(new Date()));
  const [activeTrack, setActiveTrack] = useState("home");
  const [tasks, setTasks] = useState(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("wrp-dashboard-state");
      if (saved) {
        try {
          const parsed = JSON.parse(saved);
          if (parsed.tasks && parsed.tasks.length > 0) {
            return parsed.tasks;
          }
        } catch (err) {
          /* Silently fail and use defaults */
        }
      }
    }
    return [
      ...generateCycleTasks(getCycleForDate(new Date())),
      ...generateMarketingCycleTasks(getCycleForDate(new Date())),
    ];
  });
  const [filter, setFilter] = useState("all");
  const [showAdd, setShowAdd] = useState(false);
  const [briefData, setBriefData] = useState(EMPTY_BRIEF_DATA);

  // Load currentCycle and briefData from localStorage on mount
  useEffect(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("wrp-dashboard-state");
      if (saved) {
        try {
          const parsed = JSON.parse(saved);
          if (parsed.currentCycle) {
            setCurrentCycle(parsed.currentCycle);
          }
          if (parsed.briefData) {
            setBriefData(parsed.briefData);
          }
        } catch (err) {
          /* Silently fail */
        }
      }
    }
  }, []);

  // Auto-save to localStorage with debounce
  useEffect(() => {
    const timeout = setTimeout(() => {
      if (typeof window !== "undefined") {
        localStorage.setItem(
          "wrp-dashboard-state",
          JSON.stringify({
            tasks,
            currentCycle,
            briefData,
          })
        );
      }
    }, 300);
    return () => clearTimeout(timeout);
  }, [tasks, currentCycle, briefData]);

  const isHome = activeTrack === "home";
  const activeCycle = currentCycle;
  const editorialCycleKeyStr = cycleKey(currentCycle);
  const marketingCycleKeyStr = cycleKey(currentCycle);
  const activeCycleKeyStr = isHome ? null : cycleKey(activeCycle);

  const getCycleForTask = useCallback((t) => {
    return currentCycle;
  }, [currentCycle]);

  const loadBriefJSON = useCallback((json) => {
    const magazine = json.magazine;
    if (!magazine) return;
    setBriefData((prev) => ({
      stories: { ...prev.stories, [magazine]: json.stories || [] },
      frontmatter: {
        ...prev.frontmatter,
        [magazine]: {
          themeThesis: json.themeThesis || "",
          snapshot: json.snapshot || "",
          keyFindings: json.keyFindings || [],
        },
      },
    }));
  }, []);

  useEffect(() => {
    setTasks((prev) => {
      const updated = [...prev];
      for (let pass = 0; pass < updated.length; pass++) {
        let changed = false;
        for (let i = 0; i < updated.length; i++) {
          const t = updated[i];
          if (t.status !== "upcoming") continue;
          const taskCycle = currentCycle;
          if (isDueInCycle(t, taskCycle)) {
            if (isDependencyMet(t, updated)) {
              updated[i] = { ...t, status: "running" };
              changed = true;
            } else {
              updated[i] = { ...t, status: "blocked" };
              changed = true;
            }
          }
        }
        if (!changed) break;
      }
      return updated;
    });
  }, [currentCycle]);

  const handleAction = useCallback((id, newStatus) => {
    setTasks((prev) => {
      let updated = prev.map((t) => {
        if (t.id !== id) return t;
        const changed = { ...t, status: newStatus };
        if (newStatus === "needs_changes") {
          changed.revisions = (t.revisions || 0) + 1;
        }
        // Populate review items when entering review status
        if (newStatus === "review" && (!t.reviewItems || t.reviewItems.length === 0)) {
          changed.reviewItems = buildReviewItems(t.templateId, briefData.stories);
        }
        return changed;
      });

      if (newStatus === "approved") {
        for (let pass = 0; pass < updated.length; pass++) {
          let changed = false;
          updated = updated.map((t) => {
            if (t.dependsOn !== id) return t;
            if (t.status === "blocked" || t.status === "upcoming") {
              const taskCycle = currentCycle;
              if (isDependencyMet(t, updated) && isDueInCycle(t, taskCycle)) {
                changed = true;
                return { ...t, status: "running" };
              } else if (isDependencyMet(t, updated) && t.status === "blocked") {
                changed = true;
                return { ...t, status: "upcoming" };
              }
            }
            return t;
          });
          if (!changed) break;
        }
      }

      return updated;
    });
  }, [currentCycle, briefData]);

  const handleUpdateReview = useCallback((taskId, itemId, updatedItem) => {
    setTasks((prev) => prev.map((t) => {
      if (t.id !== taskId) return t;
      return {
        ...t,
        reviewItems: t.reviewItems.map((i) => i.id === itemId ? updatedItem : i),
      };
    }));
  }, []);

  const handleAddReviewItem = useCallback((taskId) => {
    setTasks((prev) => prev.map((t) => {
      if (t.id !== taskId) return t;
      const config = ALL_REVIEW_CONFIGS[t.templateId];
      if (!config) return t;
      const dynamicGroup = config.groups.find((g) => g.dynamic);
      const groupLabel = dynamicGroup ? dynamicGroup.label : "Items";
      const itemLabel = dynamicGroup ? dynamicGroup.itemLabel : "Item";
      const maxId = Math.max(0, ...t.reviewItems.map((i) => i.id));
      const count = t.reviewItems.filter((i) => i.group === groupLabel).length;
      return {
        ...t,
        reviewItems: [...t.reviewItems, {
          id: maxId + 1,
          group: groupLabel,
          title: `${itemLabel} ${count + 1}`,
          action: "pending",
          notes: "",
        }],
      };
    }));
  }, []);

  const advanceCycle = useCallback(() => {
    if (activeTrack === "editorial") {
      const next = getNextCycle(currentCycle);
      setTasks((prev) => {
        const carryForward = prev.filter((t) => !(t.track === "editorial" && t.status === "approved"));
        const newTasks = generateCycleTasks(next);
        return [...carryForward, ...newTasks];
      });
      setCurrentCycle(next);
    } else {
      const next = getNextCycle(currentCycle);
      setTasks((prev) => {
        const carryForward = prev.filter((t) => !(t.track === "marketing" && t.status === "approved"));
        const newTasks = generateMarketingCycleTasks(next);
        return [...carryForward, ...newTasks];
      });
      setCurrentCycle(next);
    }
    setFilter("all");
  }, [activeTrack, currentCycle]);

  const addTask = useCallback(({ name, description, category, dueDay, track: taskTrack }) => {
    const resolvedTrack = taskTrack || (isHome ? "editorial" : activeTrack);
    const cycle = currentCycle;
    const key = cycleKey(cycle);
    const maxTemplateId = Math.max(
      ...TASK_TEMPLATES.map((t) => t.templateId),
      ...MARKETING_TEMPLATES.map((t) => t.templateId),
      ...tasks.map((t) => t.templateId || 0)
    );
    const newTemplateId = maxTemplateId + 1;
    setTasks((prev) => [...prev, {
      id: `${resolvedTrack === "marketing" ? "mkt-" : ""}${key}-${newTemplateId}`, templateId: newTemplateId, cycle: key, track: resolvedTrack,
      name, description, category, dueDay, format: null,
      dependsOnTemplate: null, dependsOn: null,
      status: "upcoming", revisions: 0, reviewItems: [],
    }]);
  }, [isHome, activeTrack, currentCycle, tasks]);

  const activeTrackTasks = useMemo(() => {
    if (isHome) {
      const editorial = tasks.filter((t) => (t.track || "editorial") === "editorial" && t.cycle === editorialCycleKeyStr);
      const marketing = tasks.filter((t) => t.track === "marketing" && t.cycle === marketingCycleKeyStr);
      return [...editorial, ...marketing];
    }
    return tasks.filter((t) => (t.track || "editorial") === activeTrack && t.cycle === activeCycleKeyStr);
  }, [tasks, activeTrack, activeCycleKeyStr, editorialCycleKeyStr, marketingCycleKeyStr, isHome]);

  const cycleComplete = !isHome && activeTrackTasks.length > 0 && activeTrackTasks.every((t) => t.status === "approved");

  const counts = useMemo(() => {
    let trackTasks;
    if (isHome) {
      const editorial = tasks.filter((t) => (t.track || "editorial") === "editorial");
      const marketing = tasks.filter((t) => t.track === "marketing");
      trackTasks = [...editorial, ...marketing];
    } else {
      trackTasks = tasks.filter((t) => (t.track || "editorial") === activeTrack);
    }
    const c = { all: trackTasks.length, upcoming: 0, blocked: 0, running: 0, review: 0, approved: 0, needs_changes: 0, late: 0 };
    trackTasks.forEach((t) => {
      c[t.status]++;
      const tc = getCycleForTask(t);
      if (isTaskLate(t, tc)) c.late++;
    });
    return c;
  }, [tasks, activeTrack, isHome, getCycleForTask]);

  const sorted = useMemo(() => {
    return [...activeTrackTasks].sort((a, b) => {
      const aCycle = getCycleForTask(a);
      const bCycle = getCycleForTask(b);
      const aLate = isTaskLate(a, aCycle) ? 0 : 1;
      const bLate = isTaskLate(b, bCycle) ? 0 : 1;
      if (aLate !== bLate) return aLate - bLate;
      const dayA = a.dueDay || 99;
      const dayB = b.dueDay || 99;
      if (dayA !== dayB) return dayA - dayB;
      return STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status);
    });
  }, [activeTrackTasks, getCycleForTask]);

  const filtered = useMemo(() => {
    if (filter === "all") return sorted;
    if (filter === "late") return sorted.filter((t) => isTaskLate(t, getCycleForTask(t)));
    return sorted.filter((t) => t.status === filter);
  }, [sorted, filter, getCycleForTask]);

  const today = new Date();
  const dateStr = today.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" });
  const nextCycle = isHome ? null : getNextCycle(currentCycle);

  const statItems = [
    { key: "running", label: "Running", count: counts.running },
    { key: "review", label: "Review", count: counts.review },
    { key: "needs_changes", label: "Revisions", count: counts.needs_changes },
    { key: "blocked", label: "Blocked", count: counts.blocked },
    { key: "upcoming", label: "Upcoming", count: counts.upcoming },
    { key: "approved", label: "Done", count: counts.approved },
  ];

  return (
    <div style={{
      maxWidth: "620px", margin: "0 auto", padding: "48px 24px 80px",
      fontFamily: "'DM Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
      fontSize: "14px", lineHeight: 1.5, color: "#101211",
      background: "#e5dfd8", minHeight: "100vh", boxSizing: "border-box",
    }}>
      {/* Logo Bar */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 0 }}>
        <span style={{
          fontFamily: "'Playfair Display', 'Cormorant Garamond', Georgia, serif",
          fontSize: "28px", fontWeight: 900, letterSpacing: "1px", color: "#101211",
          textTransform: "lowercase", userSelect: "none",
        }}>wrp</span>
        <div style={{ fontSize: "10px", fontWeight: 500, letterSpacing: "1.2px", textTransform: "uppercase", color: "#9a8a7e" }}>
          Task Dashboard<span style={{ margin: "0 8px", opacity: 0.4 }}>|</span>{dateStr}
        </div>
      </div>

      {/* Track Toggle */}
      <div style={{
        display: "flex", gap: "0", marginBottom: "20px",
        border: "1px solid #d6d0c8", borderRadius: "6px", overflow: "hidden",
      }}>
        {[
          { key: "home", label: "Home" },
          { key: "editorial", label: "Editorial" },
          { key: "marketing", label: "Marketing" },
        ].map((t) => (
          <button
            key={t.key}
            onClick={() => { setActiveTrack(t.key); setFilter("all"); }}
            style={{
              flex: 1, padding: "10px 16px", border: "none", cursor: "pointer",
              background: activeTrack === t.key ? "#29281E" : "transparent",
              color: activeTrack === t.key ? "#f5efe7" : "#6b5b52",
              fontFamily: "'DM Sans', sans-serif", fontSize: "12px", fontWeight: 500,
              letterSpacing: "0.5px", transition: "all 0.2s",
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Cycle Header */}
      <div style={{
        marginTop: "20px", paddingTop: "16px", paddingBottom: "16px",
        borderTop: "1px solid #d6d0c8", borderBottom: "1px solid #d6d0c8",
        display: "flex", alignItems: "center", justifyContent: "space-between",
      }}>
        <div>
          {isHome ? (
            <>
              <div style={{
                fontFamily: "'Cormorant Garamond', Georgia, serif",
                fontSize: "16px", fontWeight: 500, color: "#101211",
                textTransform: "uppercase", letterSpacing: "1px",
              }}>
                {cycleLabelBimonthly(currentCycle)} Cycle
              </div>
            </>
          ) : (
            <>
              <div style={{
                fontFamily: "'Cormorant Garamond', Georgia, serif",
                fontSize: "16px", fontWeight: 500, color: "#101211",
                textTransform: "uppercase", letterSpacing: "1px",
              }}>
                {cycleLabelBimonthly(activeCycle)} Cycle
              </div>
              <div style={{ fontSize: "11px", color: "#9a8a7e", marginTop: "2px", letterSpacing: "0.3px" }}>
                {activeTrackTasks.filter((t) => t.status === "approved").length} of {activeTrackTasks.length} tasks complete
                {counts.late > 0 && (
                  <span style={{ color: "#a0522d" }}> · {counts.late} late from prior cycle</span>
                )}
              </div>
            </>
          )}
        </div>
        {cycleComplete && !isHome && (
          <button onClick={advanceCycle} style={{
            ...btnBase, background: "#29281E", color: "#f5efe7", padding: "8px 20px",
          }}>
            {nextCycle ? cycleLabelBimonthly(nextCycle) : ""} →
          </button>
        )}
      </div>

      {/* Stats Row */}
      <div style={{
        display: "flex", gap: 0, marginBottom: "32px", marginTop: "0",
        borderBottom: "1px solid #d6d0c8", paddingBottom: "20px", paddingTop: "20px",
      }}>
        {statItems.map((s, i) => {
          const isActive = filter === s.key;
          return (
            <div key={s.key} onClick={() => setFilter(filter === s.key ? "all" : s.key)} style={{
              flex: 1, textAlign: "center", cursor: "pointer",
              borderRight: i < statItems.length - 1 ? "1px solid #d6d0c8" : "none",
            }}>
              <div style={{
                fontFamily: "'Cormorant Garamond', Georgia, serif",
                fontSize: "32px", fontWeight: 400, lineHeight: 1,
                color: isActive ? "#48252F" : "#29281E",
              }}>{s.count}</div>
              <div style={{
                fontSize: "9px", fontWeight: 500, letterSpacing: "1.5px",
                textTransform: "uppercase", marginTop: "6px",
                color: isActive ? "#48252F" : "#9a8a7e",
              }}>{s.label}</div>
            </div>
          );
        })}
      </div>

      {/* Task List */}
      <div style={{ display: "flex", flexDirection: "column", gap: "1px" }}>
        {filtered.length === 0 ? (
          <div style={{
            textAlign: "center", padding: "64px 0", fontSize: "13px",
            color: "#9a8a7e", letterSpacing: "0.5px", fontStyle: "italic",
            fontFamily: "'Cormorant Garamond', Georgia, serif",
          }}>Nothing here yet</div>
        ) : (
          filtered.map((task) => (
            <TaskCard
              key={task.id}
              task={task}
              onAction={handleAction}
              onUpdateReview={handleUpdateReview}
              onAddReviewItem={handleAddReviewItem}
              blockedBy={getBlockingTaskName(task, tasks)}
              late={isTaskLate(task, getCycleForTask(task))}
              briefData={briefData}
              onLoadBrief={loadBriefJSON}
              showTrackBadge={isHome}
            />
          ))
        )}
      </div>

      {/* Add Task Button */}
      <div style={{ marginTop: "48px", paddingTop: "32px", borderTop: "1px solid #d6d0c8", textAlign: "center" }}>
        <button onClick={() => setShowAdd(true)} style={{
          fontFamily: "'DM Sans', sans-serif", fontSize: "11px", fontWeight: 500,
          letterSpacing: "1px", textTransform: "uppercase", color: "#48252F",
          background: "transparent", border: "1px solid #48252F",
          padding: "10px 20px", cursor: "pointer",
        }}>+ New Task</button>
      </div>

      {showAdd && <AddTaskModal onAdd={addTask} onClose={() => setShowAdd(false)} activeCycle={activeCycle} activeTrack={activeTrack} showTrackPicker={isHome} editorialCycle={currentCycle} marketingCycle={currentCycle} />}
    </div>
  );
}
