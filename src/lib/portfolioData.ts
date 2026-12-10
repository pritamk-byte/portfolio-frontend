export interface WallpaperItem {
  id: string;
  type: 'css' | 'image';
  name: string;
  category: 'Dynamic' | 'macOS' | 'Abstract' | 'Nature';
  gradient?: string;
  url?: string;
}

export const WALLPAPERS: WallpaperItem[] = [
  {
    id: 'sequoia-aura',
    type: 'css',
    name: 'macOS Sequoia Dusk',
    category: 'Dynamic',
    gradient:
      'radial-gradient(circle at 20% 20%, rgba(16, 185, 129, 0.32), transparent 50%), radial-gradient(circle at 80% 25%, rgba(59, 130, 246, 0.28), transparent 50%), radial-gradient(circle at 50% 85%, rgba(139, 92, 246, 0.30), transparent 55%), linear-gradient(135deg, #0b1020 0%, #111827 50%, #090d16 100%)',
  },
  {
    id: 'sonoma-horizon',
    type: 'css',
    name: 'macOS Sonoma Horizon',
    category: 'Dynamic',
    gradient:
      'radial-gradient(circle at 75% 20%, rgba(249, 115, 22, 0.35), transparent 45%), radial-gradient(circle at 25% 75%, rgba(14, 165, 233, 0.35), transparent 55%), linear-gradient(160deg, #0f172a 0%, #1e1b4b 55%, #09090b 100%)',
  },
  {
    id: 'monterey-chroma',
    type: 'css',
    name: 'macOS Monterey Mesh',
    category: 'Dynamic',
    gradient:
      'radial-gradient(circle at 30% 30%, rgba(168, 85, 247, 0.45), transparent 50%), radial-gradient(circle at 70% 70%, rgba(236, 72, 153, 0.35), transparent 50%), linear-gradient(135deg, #181028 0%, #09090b 100%)',
  },
  {
    id: 'monterey',
    type: 'image',
    name: 'Monterey Abstract',
    category: 'macOS',
    url: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?q=80&w=2564&auto=format&fit=crop',
  },
  {
    id: 'ventura',
    type: 'image',
    name: 'Ventura Waves',
    category: 'macOS',
    url: 'https://images.unsplash.com/photo-1620121692029-d088224ddc74?q=80&w=2564&auto=format&fit=crop',
  },
  {
    id: 'big-sur',
    type: 'image',
    name: 'Big Sur Coast',
    category: 'macOS',
    url: 'https://images.unsplash.com/photo-1604871000636-074fa5117945?q=80&w=2564&auto=format&fit=crop',
  },
  {
    id: 'catalina',
    type: 'image',
    name: 'Catalina Island',
    category: 'macOS',
    url: 'https://images.unsplash.com/photo-1559825481-12a05cc00344?q=80&w=2564&auto=format&fit=crop',
  },
  {
    id: 'neon-fluid',
    type: 'image',
    name: 'Neon Fluid',
    category: 'Abstract',
    url: 'https://images.unsplash.com/photo-1550684848-fac1c5b4e853?q=80&w=2564&auto=format&fit=crop',
  },
  {
    id: 'yosemite',
    type: 'image',
    name: 'Yosemite Valley',
    category: 'Nature',
    url: 'https://images.unsplash.com/photo-1426604966848-d7adac402bff?q=80&w=2564&auto=format&fit=crop',
  },
  {
    id: 'snow-peaks',
    type: 'image',
    name: 'Snow Peaks',
    category: 'Nature',
    url: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?q=80&w=2564&auto=format&fit=crop',
  },
  {
    id: 'aurora-sky',
    type: 'image',
    name: 'Northern Lights',
    category: 'Nature',
    url: 'https://images.unsplash.com/photo-1513628253939-010e64ac66cd?q=80&w=2564&auto=format&fit=crop',
  },
  {
    id: 'deep-space',
    type: 'image',
    name: 'Deep Space',
    category: 'Abstract',
    url: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?q=80&w=2564&auto=format&fit=crop',
  },
];

export const PORTFOLIO_PROFILE = {
  name: 'Pritam Poddar',
  handle: 'pritamk-byte',
  role: 'Software Engineer & Backend Architect',
  location: 'India',
  email: 'im.pritamk@gmail.com',
  github: 'https://github.com/pritamk-byte',
  linkedin: 'https://linkedin.com/in/im-pritamk',
  status: 'Available for Software Engineering roles',
};

export const PORTFOLIO_PROJECTS = [
  {
    id: 'esp',
    name: 'Engineering Services Platform (ESP Core)',
    status: 'ONLINE',
    architecture: '6-Tier RBAC with Split Connection Pooling',
    tech: ['React', 'Node.js', 'PostgreSQL', 'Prisma', 'Tailwind CSS'],
    url: 'https://esp-frontend-s719.vercel.app/',
    summary:
      'Enterprise B2B/B2C platform connecting clients with field inspectors and skilled tradespeople across 6 role tiers.',
    metrics: { uptime: '99.9%', apiLatency: '42ms', roleTiers: 6 },
  },
  {
    id: 'alumni',
    name: 'ConnectAlumni',
    status: 'ONLINE',
    architecture: 'RESTful Spring Boot API with Indexed Relational Pipelines',
    tech: ['Java', 'Spring Boot', 'PostgreSQL', 'Next.js', 'TypeScript'],
    url: 'https://alumni-network-frontend-sepia.vercel.app/',
    summary:
      'Scalable university networking platform bridging students and alumni with O(log n) industry & graduation-year matching.',
    metrics: { uptime: '99.8%', apiLatency: '38ms', endpoints: 24 },
  },
  {
    id: 'pritam-os',
    name: 'Pritam_OS Web Desktop',
    status: 'ACTIVE',
    architecture: 'Event-Driven Window Manager + Spring Boot Telemetry Backend',
    tech: ['Next.js 16', 'React 19', 'TypeScript', 'Tailwind v4', 'Spring Boot'],
    url: 'https://github.com/pritamk-byte',
    summary:
      'Interactive macOS-inspired desktop portfolio with multi-window focus stacking, virtual filesystem, CLI, and productivity apps.',
    metrics: { apps: 20, lighthouse: '98', persistentKeys: 12 },
  },
  {
    id: 'health',
    name: 'HealthCare Management UI',
    status: 'STABLE',
    architecture: 'Responsive Grid & WCAG-Aligned Accessibility System',
    tech: ['HTML5', 'CSS3', 'JavaScript', 'Accessibility'],
    url: 'https://impritamk.github.io/HealthCare-Management-System/',
    summary:
      'Patient & staff management interface engineered for clarity, responsive ergonomics, and accessible clinical workflows.',
    metrics: { accessibility: '99%', components: 18, responsiveness: '100%' },
  },
];

export const PORTFOLIO_SKILLS = [
  { name: 'Java & Spring Boot', category: 'Backend', level: 94, color: 'bg-red-500' },
  { name: 'PostgreSQL / SQL Architecture', category: 'Database', level: 92, color: 'bg-blue-500' },
  { name: 'React.js / Next.js', category: 'Frontend', level: 90, color: 'bg-cyan-400' },
  { name: 'TypeScript / JavaScript', category: 'Language', level: 89, color: 'bg-amber-400' },
  { name: 'Node.js & REST APIs', category: 'Backend', level: 87, color: 'bg-emerald-500' },
  { name: 'Python & Pandas (DSA)', category: 'Data / Logic', level: 85, color: 'bg-purple-500' },
  { name: 'Docker & System Design', category: 'DevOps', level: 82, color: 'bg-indigo-400' },
];

export interface VirtualFile {
  id: string;
  folder: string;
  name: string;
  lang: string;
  content: string;
}

export const VIRTUAL_FILES: VirtualFile[] = [
  {
    id: 'about-js',
    folder: 'portfolio',
    name: 'about.js',
    lang: 'JavaScript',
    content: `// Pritam Poddar — Engineering Profile
const engineer = {
  name: "Pritam Poddar",
  role: "Software Engineer & Backend Architect",
  location: "India",
  philosophy: "Code strictly dictates the form. Clarity over complexity.",
  coreStack: ["Java", "Spring Boot", "PostgreSQL", "Next.js", "TypeScript"],
  currentlyBuilding: "Scalable APIs & interactive web systems"
};

function introduce(dev) {
  return \`\${dev.name} | \${dev.role} — Stack: \${dev.coreStack.join(", ")}\`;
}

introduce(engineer);`,
  },
  {
    id: 'projects-json',
    folder: 'portfolio',
    name: 'projects.json',
    lang: 'JSON',
    content: JSON.stringify(PORTFOLIO_PROJECTS, null, 2),
  },
  {
    id: 'skills-md',
    folder: 'portfolio',
    name: 'skills.md',
    lang: 'Markdown',
    content: `# Technical Arsenal — Pritam Poddar

## Core Engines & Backend
- **Java & Spring Boot** — REST APIs, JPA/Hibernate, layered architecture
- **Node.js** — Event-driven services, RBAC middleware, Prisma ORM
- **Python & C** — Algorithmic problem solving, Pandas data pipelines

## Database & Storage
- **PostgreSQL / SQL** — Relational modeling, B-Tree indexing, complex schemas
- Land Records & Mutation pipelines, multi-tenant query optimization

## Frontend & Design Systems
- **Next.js / React / TypeScript** — Modular state, macOS-inspired UIs
- **Tailwind CSS** — Responsive layouts, themeable glassmorphism`,
  },
  {
    id: 'contact-sh',
    folder: 'portfolio',
    name: 'contact.sh',
    lang: 'Shell',
    content: `#!/bin/bash
# Quick Contact & Social Endpoints for Pritam Poddar

echo "========================================"
echo "  Pritam Poddar — Direct Comms"
echo "========================================"
echo "Email:    im.pritamk@gmail.com"
echo "GitHub:   https://github.com/pritamk-byte"
echo "LinkedIn: https://linkedin.com/in/im-pritamk"
echo "Status:   Open to Full-Stack / Backend SWE roles"
echo ""
echo "Tip: Run 'open mail' in terminal to send a live message!"`,
  },
  {
    id: 'java',
    folder: 'src/api/controllers',
    name: 'AlumniController.java',
    lang: 'Java',
    content: `package com.connectalumni.api.controllers;

import org.springframework.web.bind.annotation.*;
import org.springframework.http.ResponseEntity;
import java.util.List;

@RestController
@RequestMapping("/api/v1/network")
public class AlumniController {

    private final AlumniService alumniService;

    public AlumniController(AlumniService alumniService) {
        this.alumniService = alumniService;
    }

    // Handles fetching matched alumni based on industry
    @GetMapping("/match")
    public ResponseEntity<List<ProfileDTO>> getIndustryMatches(
        @RequestParam String industry,
        @RequestParam int gradYear
    ) {
        // Optimized O(log n) indexing retrieval
        List<ProfileDTO> matches = alumniService.findOptimalMatches(industry, gradYear);
        return ResponseEntity.ok(matches);
    }
}`,
  },
  {
    id: 'sql',
    folder: 'database/migrations',
    name: 'init_schema.sql',
    lang: 'SQL',
    content: `-- Core Relational Schema for Land Records & Mutations

CREATE TABLE land_records (
    parcel_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    mauza_name VARCHAR(255) NOT NULL,
    plot_number VARCHAR(100) NOT NULL,
    owner_id UUID REFERENCES users(id),
    deed_date DATE NOT NULL,
    mutation_type VARCHAR(50) CHECK (mutation_type IN ('SALE', 'INHERITANCE', 'GIFT')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Optimize queries for plot lookups
CREATE INDEX idx_mauza_plot ON land_records(mauza_name, plot_number);`,
  },
  {
    id: 'react',
    folder: 'src/components',
    name: 'Hero.tsx',
    lang: 'TypeScript',
    content: `import { useEffect, useState } from 'react';

export default function Hero() {
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    // Initialize Pritam_OS environment
    setIsReady(true);
  }, []);

  return (
    <div className="flex flex-col items-center justify-center min-h-screen">
      <h1 className="text-4xl font-bold tracking-tight text-white">
        {isReady ? 'Pritam_OS Online' : 'Booting...'}
      </h1>
    </div>
  );
}`,
  },
];

export function notifyOS(
  title: string,
  message: string,
  variant: 'info' | 'success' | 'warning' = 'info'
) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent('os-notify', {
      detail: { id: Date.now() + Math.random(), title, message, variant },
    })
  );
}

export function safeEvaluateJS(code: string): { output: string[]; error?: string } {
  const logs: string[] = [];
  const fakeConsole = {
    log: (...args: unknown[]) =>
      logs.push(args.map((a) => (typeof a === 'object' ? JSON.stringify(a, null, 2) : String(a))).join(' ')),
    info: (...args: unknown[]) =>
      logs.push(args.map((a) => (typeof a === 'object' ? JSON.stringify(a, null, 2) : String(a))).join(' ')),
    warn: (...args: unknown[]) =>
      logs.push('[WARN] ' + args.map((a) => String(a)).join(' ')),
    error: (...args: unknown[]) =>
      logs.push('[ERR] ' + args.map((a) => String(a)).join(' ')),
  };

  try {
    // Strip common ES module keywords for quick snippet evaluation
    const sanitized = code.trim();
    const fn = new Function(
      'console',
      'Math',
      'Date',
      'JSON',
      'portfolio',
      `"use strict";
      ${sanitized.includes('\n') || sanitized.includes(';') || sanitized.startsWith('const ') || sanitized.startsWith('let ') || sanitized.startsWith('function ')
        ? sanitized
        : `return (${sanitized});`}`
    );
    const result = fn(fakeConsole, Math, Date, JSON, {
      profile: PORTFOLIO_PROFILE,
      projects: PORTFOLIO_PROJECTS,
      skills: PORTFOLIO_SKILLS,
    });
    if (result !== undefined) {
      logs.push(typeof result === 'object' ? JSON.stringify(result, null, 2) : String(result));
    }
    return { output: logs.length > 0 ? logs : ['undefined'] };
  } catch (err) {
    return {
      output: logs,
      error: err instanceof Error ? err.message : 'Evaluation error',
    };
  }
}
