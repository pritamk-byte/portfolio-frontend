'use client';
import { useState, useEffect } from 'react';
import { SquarePen, Trash2, Search, ArrowLeft, Pin, Eye, Edit3, Download, Check } from 'lucide-react';
import { notifyOS } from '@/lib/portfolioData';

type Note = {
  id: string;
  title: string;
  content: string;
  date: string;
  pinned?: boolean;
};

const DEFAULT_PINNED_NOTES: Note[] = [
  {
    id: 'pinned-philosophy',
    title: 'My Engineering Philosophy',
    pinned: true,
    date: 'Pinned',
    content: `# My Engineering Philosophy

I build software where **architecture and clarity dictate form**.

## Core Principles
- **Simplicity First:** Solve complex computational and relational data problems with clean, maintainable abstractions rather than over-engineered layers.
- **Data Integrity:** Design schemas, constraints, and indexing (PostgreSQL / SQL) before scaling endpoints.
- **End-to-End Ownership:** From Spring Boot REST controllers and RBAC pipelines to responsive React/Next.js interfaces, every layer matters.
- **Delightful UX:** Software should feel fast, tactile, and intuitive.`,
  },
  {
    id: 'pinned-resume',
    title: 'Resume Summary — Pritam Poddar',
    pinned: true,
    date: 'Pinned',
    content: `# Pritam Poddar — Software Engineer

**Role:** Full-Stack & Backend Architect  
**Location:** India | **Email:** im.pritamk@gmail.com  

## Core Technical Stack
- **Backend:** Java, Spring Boot, Node.js, RESTful APIs, RBAC
- **Databases:** PostgreSQL, SQL Schema Design, Query Indexing
- **Frontend:** Next.js, React, TypeScript, Tailwind CSS
- **Algorithms & Data:** Python, Pandas, DSA

## Key Deployments
- **ConnectAlumni:** Student-to-alumni networking platform with O(log n) industry matching.
- **Engineering Services Platform (ESP):** 6-tier RBAC B2B/B2C platform with split connection pooling.
- **Pritam_OS:** Interactive macOS-inspired portfolio OS with live Spring Boot backend.`,
  },
  {
    id: '1',
    title: 'Candidate Review: Pritam',
    pinned: false,
    date: new Date().toLocaleDateString(),
    content: `Candidate Review: Pritam

Strong background in full-stack development.

Key Technical Strengths:
- Java & Complex SQL Database Management
- Built the ConnectAlumni & ESP Core platforms
- Handled complex database schemas and real-world system architecture (land mutation records).

Action item: Schedule technical interview ASAP!`,
  },
];

function escapeHtml(raw: string) {
  return raw.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function formatInlineMarkdown(raw: string): string {
  return escapeHtml(raw)
    .replace(/`([^`]+)`/g, '<code class="px-1 py-0.5 rounded bg-os-surface text-amber-300 font-mono text-[12px]">$1</code>')
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
}

function renderMarkdownLines(content: string) {
  return content.split('\n').map((line, i) => {
    const trimmed = line.trim();
    if (trimmed.startsWith('### ')) {
      return <h3 key={i} className="text-sm font-semibold mt-3 mb-1 text-sky-400">{trimmed.slice(4)}</h3>;
    }
    if (trimmed.startsWith('## ')) {
      return <h2 key={i} className="text-base font-semibold mt-4 mb-2 text-amber-400">{trimmed.slice(3)}</h2>;
    }
    if (trimmed.startsWith('# ')) {
      return <h1 key={i} className="text-xl font-bold mb-3 mt-1 text-os-text border-b border-os-border pb-1">{trimmed.slice(2)}</h1>;
    }
    if (trimmed.startsWith('> ')) {
      return (
        <blockquote
          key={i}
          className="border-l-2 border-amber-400 pl-3 italic text-os-muted my-2 text-sm"
          dangerouslySetInnerHTML={{ __html: formatInlineMarkdown(trimmed.slice(2)) }}
        />
      );
    }
    if (trimmed.startsWith('- ')) {
      return (
        <li
          key={i}
          className="ml-5 list-disc text-sm leading-relaxed text-os-text/90 my-1"
          dangerouslySetInnerHTML={{ __html: formatInlineMarkdown(trimmed.slice(2)) }}
        />
      );
    }
    if (trimmed === '') return <div key={i} className="h-2" />;
    return <p key={i} className="text-sm leading-relaxed text-os-text/90" dangerouslySetInnerHTML={{ __html: formatInlineMarkdown(line) }} />;
  });
}

export default function NotesApp() {
  const [notes, setNotes] = useState<Note[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoaded, setIsLoaded] = useState(false);
  const [previewMode, setPreviewMode] = useState(false);
  const [mobileView, setMobileView] = useState<'list' | 'editor'>('list');

  useEffect(() => {
    const savedNotes = localStorage.getItem('pritam_os_notes');
    if (savedNotes) {
      try {
        const parsed: Note[] = JSON.parse(savedNotes);
        // Ensure pinned portfolio notes exist if migrating from older saved notes
        const missingPinned = DEFAULT_PINNED_NOTES.filter(
          (pn) => pn.pinned && !parsed.some((n) => n.id === pn.id)
        );
        const merged = [...missingPinned, ...parsed];
        setNotes(merged);
        if (merged.length > 0) {
          setActiveId(merged[0].id);
          setPreviewMode(Boolean(merged[0].pinned));
        }
      } catch {
        setNotes(DEFAULT_PINNED_NOTES);
        setActiveId(DEFAULT_PINNED_NOTES[0].id);
        setPreviewMode(true);
      }
    } else {
      setNotes(DEFAULT_PINNED_NOTES);
      setActiveId(DEFAULT_PINNED_NOTES[0].id);
      setPreviewMode(true);
    }
    setIsLoaded(true);
  }, []);

  useEffect(() => {
    if (isLoaded) {
      localStorage.setItem('pritam_os_notes', JSON.stringify(notes));
    }
  }, [notes, isLoaded]);

  const createNote = () => {
    const newNote: Note = {
      id: Date.now().toString(),
      title: 'New Note',
      content: '# New Note\n\nStart writing...',
      date: new Date().toLocaleDateString(),
      pinned: false,
    };
    setNotes((prev) => [newNote, ...prev]);
    setActiveId(newNote.id);
    setPreviewMode(false);
    setMobileView('editor');
  };

  const deleteNote = (idToDelete: string) => {
    const filtered = notes.filter((n) => n.id !== idToDelete);
    setNotes(filtered);
    if (activeId === idToDelete) {
      setActiveId(filtered.length > 0 ? filtered[0].id : null);
    }
    setMobileView('list');
    notifyOS('Notes', 'Note deleted', 'info');
  };

  const togglePin = (id: string) => {
    setNotes((prev) =>
      prev.map((n) => (n.id === id ? { ...n, pinned: !n.pinned } : n))
    );
  };

  const updateNote = (text: string) => {
    if (!activeId) return;
    const firstLine = text.split('\n')[0].replace(/^#+\s*/, '').trim();
    const newTitle = firstLine || 'New Note';

    setNotes((prev) =>
      prev.map((note) =>
        note.id === activeId
          ? { ...note, title: newTitle, content: text, date: note.pinned ? 'Pinned' : new Date().toLocaleDateString() }
          : note
      )
    );
  };

  const exportMarkdown = (note: Note) => {
    const blob = new Blob([note.content], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${note.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.md`;
    a.click();
    URL.revokeObjectURL(url);
    notifyOS('Notes', `Exported ${a.download}`, 'success');
  };

  const sortedNotes = [...notes].sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)));
  const activeNote = notes.find((n) => n.id === activeId);
  const filteredNotes = sortedNotes.filter(
    (n) =>
      n.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      n.content.toLowerCase().includes(searchQuery.toLowerCase())
  );

  if (!isLoaded) return <div className="w-full h-full bg-os-window"></div>;

  const wordCount = activeNote
    ? activeNote.content.trim().split(/\s+/).filter(Boolean).length
    : 0;

  return (
    <div className="w-full h-full flex bg-os-window font-sans text-os-text overflow-hidden">
      {/* LEFT SIDEBAR */}
      <div className={`w-full md:w-64 border-r border-os-border bg-os-panel flex flex-col shrink-0 ${mobileView !== 'list' ? 'hidden md:flex' : 'flex'}`}>
        <div className="h-14 px-3.5 border-b border-os-border flex items-center justify-between shrink-0 gap-2">
          <div className="relative flex-1">
            <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 opacity-50" />
            <input
              type="text"
              placeholder="Search notes"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-os-surface/60 border border-os-border rounded-md py-1.5 pl-8 pr-3 text-xs text-os-text outline-none focus:border-amber-500/50 transition-all"
            />
          </div>
          <button
            onClick={createNote}
            title="New Note"
            className="p-1.5 opacity-70 hover:opacity-100 hover:bg-white/10 rounded-md transition-colors"
          >
            <SquarePen size={17} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto mac-scrollbar p-2 space-y-1">
          {filteredNotes.map((note) => {
            const isSelected = activeId === note.id;
            return (
              <button
                key={note.id}
                onClick={() => {
                  setActiveId(note.id);
                  setPreviewMode(Boolean(note.pinned));
                  setMobileView('editor');
                }}
                className={`w-full text-left p-3 rounded-lg transition-all border ${
                  isSelected
                    ? 'bg-amber-500/20 border-amber-500/40 text-os-text'
                    : 'border-transparent hover:bg-white/5 opacity-75 hover:opacity-100'
                }`}
              >
                <div className="flex items-center gap-1.5 mb-1">
                  {note.pinned && <Pin size={11} className="text-amber-400 shrink-0" />}
                  <div className="text-xs font-semibold truncate leading-tight">{note.title}</div>
                </div>
                <div className="text-[11px] opacity-60 flex justify-between items-center gap-2">
                  <span className="shrink-0">{note.date}</span>
                  <span className="truncate text-right">
                    {note.content.replace(/[#*\n]/g, ' ').trim().substring(0, 24)}
                  </span>
                </div>
              </button>
            );
          })}
          {filteredNotes.length === 0 && (
            <div className="text-center text-xs opacity-50 mt-8">No notes found</div>
          )}
        </div>
      </div>

      {/* RIGHT SIDE: Editor / Preview */}
      <div className={`flex-1 flex flex-col bg-os-window relative min-w-0 ${mobileView === 'list' ? 'hidden md:flex' : 'flex'}`}>
        {activeNote ? (
          <>
            <div className="h-14 px-4 sm:px-6 border-b border-os-border flex items-center justify-between gap-2 shrink-0">
              <button
                onClick={() => setMobileView('list')}
                className="flex md:hidden items-center gap-1 opacity-70 hover:opacity-100 transition-colors"
              >
                <ArrowLeft size={16} /> <span className="text-xs font-medium">Notes</span>
              </button>

              <div className="hidden md:flex items-center gap-2 text-xs opacity-60">
                <span>{activeNote.date}</span>
                <span>•</span>
                <span>{wordCount} words</span>
                <span className="inline-flex items-center gap-1 text-emerald-400 ml-1">
                  <Check size={12} /> Saved
                </span>
              </div>

              <div className="flex items-center gap-1.5 ml-auto">
                <button
                  onClick={() => setPreviewMode(!previewMode)}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                    previewMode ? 'bg-amber-500/20 text-amber-400' : 'bg-os-surface hover:bg-white/10'
                  }`}
                  title={previewMode ? 'Switch to Edit Mode' : 'Preview Markdown'}
                >
                  {previewMode ? <Edit3 size={13} /> : <Eye size={13} />}
                  <span>{previewMode ? 'Edit' : 'Preview'}</span>
                </button>
                <button
                  onClick={() => togglePin(activeNote.id)}
                  className={`p-1.5 rounded-md transition-colors ${
                    activeNote.pinned ? 'text-amber-400 bg-amber-500/15' : 'opacity-60 hover:opacity-100 hover:bg-white/10'
                  }`}
                  title={activeNote.pinned ? 'Unpin Note' : 'Pin Note'}
                >
                  <Pin size={15} />
                </button>
                <button
                  onClick={() => exportMarkdown(activeNote)}
                  className="p-1.5 opacity-60 hover:opacity-100 hover:bg-white/10 rounded-md transition-colors"
                  title="Download Markdown"
                >
                  <Download size={15} />
                </button>
                <button
                  onClick={() => deleteNote(activeNote.id)}
                  className="p-1.5 opacity-60 hover:text-rose-400 hover:bg-rose-500/10 rounded-md transition-colors"
                  title="Delete Note"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </div>

            {previewMode ? (
              <div className="flex-1 overflow-y-auto p-5 sm:p-8 mac-scrollbar select-text">
                {renderMarkdownLines(activeNote.content)}
              </div>
            ) : (
              <textarea
                value={activeNote.content}
                onChange={(e) => updateNote(e.target.value)}
                className="flex-1 w-full p-4 sm:p-6 bg-transparent border-none outline-none resize-none text-sm sm:text-base leading-relaxed text-os-text font-mono mac-scrollbar"
                placeholder="Start typing Markdown or plain text..."
                spellCheck={false}
              />
            )}
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center opacity-50 text-sm">
            Select or create a note
          </div>
        )}
      </div>
    </div>
  );
}
