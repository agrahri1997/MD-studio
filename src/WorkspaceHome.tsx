import React from "react";
import {
  FileText,
  Plus,
  Upload,
  ArrowRight,
  Sparkles,
  Layers,
  Palette,
  CheckCircle2,
  Clock,
  ShieldCheck,
  Cpu,
  ExternalLink,
} from "lucide-react";
import type { Doc } from "./workspace";

interface WorkspaceHomeProps {
  docs: Doc[];
  currentDoc: Doc;
  onSelectDoc: (id: string) => void;
  onNewDoc: () => void;
  onImport: () => void;
  onOpenEditor: () => void;
}

export const WorkspaceHome: React.FC<WorkspaceHomeProps> = ({
  docs,
  currentDoc,
  onSelectDoc,
  onNewDoc,
  onImport,
  onOpenEditor,
}) => {
  return (
    <div className="hub-container">
      <div className="hub-content">
        {/* Hub Header */}
        <header className="hub-hero">
          <div className="hub-badge">
            <span className="hub-badge-dot" />
            <span>FORGEGROW AI WORKSPACE</span>
          </div>
          <h1 className="hub-title">Tools & Publishing Hub</h1>
          <p className="hub-subtitle">
            A distraction-free suite for turning raw Markdown into publication-grade
            documents, professional typography layouts, and print-ready PDFs.
          </p>
          <div className="hub-actions">
            <button className="hub-btn hub-btn-primary" onClick={onOpenEditor}>
              <span>Resume Editing</span>
              <ArrowRight size={16} />
            </button>
            <button className="hub-btn hub-btn-secondary" onClick={onNewDoc}>
              <Plus size={16} />
              <span>New Document</span>
            </button>
            <button className="hub-btn hub-btn-tertiary" onClick={onImport}>
              <Upload size={16} />
              <span>Import .md / .zip</span>
            </button>
          </div>
        </header>

        {/* Tools Section */}
        <section className="hub-section">
          <div className="hub-section-header">
            <div>
              <h2 className="hub-section-title">Available Tools</h2>
              <p className="hub-section-desc">
                Modular applications connected to your local workspace.
              </p>
            </div>
            <span className="hub-tools-count">1 Active · 3 Upcoming</span>
          </div>

          <div className="hub-tools-grid">
            {/* Active Tool: MD Studio */}
            <div className="hub-tool-card hub-tool-active">
              <div className="hub-tool-top">
                <div className="hub-tool-icon-wrap">
                  <svg
                    className="brand-logo-svg"
                    viewBox="0 0 32 32"
                    width="44"
                    height="44"
                    aria-hidden="true"
                  >
                    <rect width="32" height="32" rx="8" fill="#14281D" />
                    <path
                      d="M7.5 22.5V9.5h3.1l5.4 7.4 5.4-7.4h3.1v13h-3.1v-7.9l-4.2 5.7h-2.4l-4.2-5.7v7.9H7.5z"
                      fill="#FAF7F1"
                    />
                    <circle cx="24.5" cy="7.5" r="2.5" fill="#F04E23" />
                  </svg>
                </div>
                <div className="hub-tool-meta">
                  <span className="hub-status-pill hub-status-active">
                    <span className="pulse-dot" /> ACTIVE TOOL
                  </span>
                  <span className="hub-tool-version">v1.2 PRO</span>
                </div>
              </div>

              <div className="hub-tool-body">
                <h3 className="hub-tool-name">MD Studio</h3>
                <p className="hub-tool-tagline">
                  Editorial Markdown publishing studio with real-time paper rendering,
                  18 designer themes, and Chromium print engine.
                </p>

                <ul className="hub-feature-list">
                  <li>
                    <CheckCircle2 size={14} className="feature-check" />
                    <span>Two-column editorial layouts & custom CSS sandboxing</span>
                  </li>
                  <li>
                    <CheckCircle2 size={14} className="feature-check" />
                    <span>High-fidelity A4/Letter PDF typesetting with tagged text</span>
                  </li>
                  <li>
                    <CheckCircle2 size={14} className="feature-check" />
                    <span>Conflict-safe IndexedDB autosave & version snapshots</span>
                  </li>
                </ul>
              </div>

              <div className="hub-tool-footer">
                <button className="hub-launch-btn" onClick={onOpenEditor}>
                  <span>Launch Studio ({currentDoc.name})</span>
                  <ArrowRight size={15} />
                </button>
              </div>
            </div>

            {/* Upcoming Tool 1: AI Document Drafter */}
            <div className="hub-tool-card hub-tool-upcoming">
              <div className="hub-tool-top">
                <div className="hub-tool-icon-wrap upcoming-icon-wrap">
                  <Sparkles size={24} className="upcoming-icon" />
                </div>
                <div className="hub-tool-meta">
                  <span className="hub-status-pill hub-status-soon">
                    COMING SOON
                  </span>
                </div>
              </div>

              <div className="hub-tool-body">
                <h3 className="hub-tool-name">AI Document Drafter</h3>
                <p className="hub-tool-tagline">
                  Transform raw meeting transcripts, audio memos, and rough briefs into
                  structured, publication-grade Markdown outlines automatically.
                </p>
                <div className="hub-upcoming-tag">
                  Intelligent document generation
                </div>
              </div>

              <div className="hub-tool-footer">
                <span className="hub-disabled-label">Part of ForgeGrow AI Suite</span>
              </div>
            </div>

            {/* Upcoming Tool 2: Batch PDF Publisher */}
            <div className="hub-tool-card hub-tool-upcoming">
              <div className="hub-tool-top">
                <div className="hub-tool-icon-wrap upcoming-icon-wrap">
                  <Layers size={24} className="upcoming-icon" />
                </div>
                <div className="hub-tool-meta">
                  <span className="hub-status-pill hub-status-soon">
                    COMING SOON
                  </span>
                </div>
              </div>

              <div className="hub-tool-body">
                <h3 className="hub-tool-name">Batch PDF Publisher</h3>
                <p className="hub-tool-tagline">
                  Compile entire documentation folders, multi-chapter manuals, or client
                  deliverables with unified page numbering and custom covers.
                </p>
                <div className="hub-upcoming-tag">
                  Multi-document print compiler
                </div>
              </div>

              <div className="hub-tool-footer">
                <span className="hub-disabled-label">Part of ForgeGrow AI Suite</span>
              </div>
            </div>

            {/* Upcoming Tool 3: Brand Asset Vault */}
            <div className="hub-tool-card hub-tool-upcoming">
              <div className="hub-tool-top">
                <div className="hub-tool-icon-wrap upcoming-icon-wrap">
                  <Palette size={24} className="upcoming-icon" />
                </div>
                <div className="hub-tool-meta">
                  <span className="hub-status-pill hub-status-soon">
                    COMING SOON
                  </span>
                </div>
              </div>

              <div className="hub-tool-body">
                <h3 className="hub-tool-name">Brand & Style Vault</h3>
                <p className="hub-tool-tagline">
                  Centralized repository for corporate palettes, typography presets,
                  vector watermarks, and team-shared CSS design contracts.
                </p>
                <div className="hub-upcoming-tag">
                  Design tokens & style sync
                </div>
              </div>

              <div className="hub-tool-footer">
                <span className="hub-disabled-label">Part of ForgeGrow AI Suite</span>
              </div>
            </div>
          </div>
        </section>

        {/* Recent Documents Section */}
        <section className="hub-section">
          <div className="hub-section-header">
            <div>
              <h2 className="hub-section-title">Recent Workspace Documents</h2>
              <p className="hub-section-desc">
                Stored privately in your browser's IndexedDB. Click any file to edit.
              </p>
            </div>
            <button className="hub-link-action" onClick={onNewDoc}>
              <Plus size={15} />
              <span>Create Document</span>
            </button>
          </div>

          <div className="hub-docs-grid">
            {docs.slice(0, 8).map((d) => {
              const words = d.source.trim().split(/\s+/).filter(Boolean).length;
              const isCurrent = d.id === currentDoc.id;
              return (
                <div
                  key={d.id}
                  className={`hub-doc-card ${isCurrent ? "current" : ""}`}
                  onClick={() => onSelectDoc(d.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      onSelectDoc(d.id);
                    }
                  }}
                >
                  <div className="hub-doc-card-top">
                    <span className="hub-doc-icon">
                      <FileText size={18} />
                    </span>
                    {isCurrent && (
                      <span className="hub-current-pill">Active</span>
                    )}
                  </div>
                  <h4 className="hub-doc-name">{d.name}</h4>
                  <div className="hub-doc-meta">
                    <span>
                      <Clock size={12} />
                      {new Date(d.updated).toLocaleDateString(undefined, {
                        month: "short",
                        day: "numeric",
                      })}
                    </span>
                    <span>·</span>
                    <span>{words} words</span>
                    <span>·</span>
                    <span>{d.settings.paper}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Ecosystem Footer Banner */}
        <footer className="hub-footer-card">
          <div className="hub-footer-left">
            <ShieldCheck size={20} className="hub-shield-icon" />
            <div>
              <strong>Local-First Workspace Architecture</strong>
              <p>
                Your documents stay safely stored in your browser. PDF typesetting processes
                render jobs in-memory without persistent server-side document storage.
              </p>
            </div>
          </div>
          <div className="hub-footer-right">
            <a
              href="https://forgegrowai.com"
              target="_blank"
              rel="noopener noreferrer"
              className="hub-company-link"
            >
              <span>Visit forgegrowai.com</span>
              <ExternalLink size={13} />
            </a>
          </div>
        </footer>
      </div>
    </div>
  );
};
