import { useMemo, useState } from "react";
import CodeMirror, { EditorView } from "@uiw/react-codemirror";
import { css } from "@codemirror/lang-css";
import {
  Settings2,
  Palette,
  Columns2,
  Code2,
  Search,
  Check,
  CheckCircle2,
  ShieldCheck,
  Upload,
  Download,
  Sparkles,
  AlertTriangle,
  Eye,
  ArrowRight,
} from "lucide-react";
import { defaults, type Settings } from "./document";
import { themeLibrary } from "./themes";
import { compileCSS, starterCSS } from "./custom-css";
import { ForgeSelect, type ForgeSelectOption } from "./components/ForgeSelect";
import "./designer.css";
export type DesignSection = "Themes" | "Layout" | "CSS";
type Props = {
  settings: Settings;
  onChange: (p: Partial<Settings>) => void;
  onTheme: (name: string) => void;
  dark: boolean;
  section: DesignSection;
  setSection: (s: DesignSection) => void;
  onImportCSS: () => void;
  onDownloadCSS: () => void;
  onPreview: () => void;
};
function Select({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string | number;
  options: Array<string | number | ForgeSelectOption>;
  onChange: (v: string) => void;
}) {
  return (
    <div className="form-label">
      <span className="form-label-text">{label}</span>
      <ForgeSelect
        label={label}
        value={value}
        options={options}
        onChange={onChange}
      />
    </div>
  );
}
function Toggle({
  label,
  description,
  value,
  onChange,
}: {
  label: string;
  description?: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="toggle-row">
      <span>
        {label}
        {description && <small>{description}</small>}
      </span>
      <input
        type="checkbox"
        aria-label={label}
        checked={value}
        onChange={(e) => onChange(e.target.checked)}
      />
    </label>
  );
}
export default function DesignPanel({
  settings: s,
  onChange: change,
  onTheme,
  dark,
  section,
  setSection,
  onImportCSS,
  onDownloadCSS,
  onPreview,
}: Props) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [confirmReset, setConfirmReset] = useState(false);
  const compiled = useMemo(() => compileCSS(s.customCSS), [s.customCSS]);
  const filtered = themeLibrary.filter(
    (t) =>
      (category === "All" || t.category === category) &&
      `${t.name} ${t.description}`.toLowerCase().includes(search.toLowerCase()),
  );
  const current = themeLibrary.find((t) => t.name === s.theme);
  return (
    <section className="design-panel">
      <div className="panel-label">
        <span>
          <Settings2 size={14} /> DOCUMENT DESIGN
        </span>
        <span className="design-version">YOUR WORDS, ELEVATED</span>
      </div>
      <div
        className="designer-tabs"
        role="tablist"
        aria-label="Document design sections"
      >
        {(["Themes", "Layout", "CSS"] as const).map((t, i) => {
          const Icon = [Palette, Columns2, Code2][i];
          return (
            <button
              key={t}
              role="tab"
              aria-selected={section === t}
              onClick={() => setSection(t)}
              className={section === t ? "active" : ""}
            >
              <Icon size={15} />
              {t === "CSS" ? "Custom CSS" : t}
              {t === "CSS" && s.customCSS && (
                <span
                  className={"css-dot " + (!s.cssEnabled ? "disabled" : "")}
                />
              )}
            </button>
          );
        })}
      </div>
      <div className="design-scroll" role="tabpanel" aria-label={section}>
        {section === "Themes" && (
          <>
            <div className="designer-kicker">
              THE THEME COLLECTION <span>{themeLibrary.length} styles</span>
            </div>
            <h2>Find your kind of beautiful.</h2>
            <p className="design-intro">
              Made for your next report, idea, or big moment.
            </p>
            <div className="theme-search">
              <Search size={15} />
              <input
                aria-label="Search themes"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Find your style…"
              />
              {search && (
                <button
                  onClick={() => setSearch("")}
                  aria-label="Clear theme search"
                >
                  ×
                </button>
              )}
            </div>
            <div className="theme-categories">
              {["All", "Work", "Learning", "Creative"].map((c) => (
                <button
                  key={c}
                  aria-pressed={category === c}
                  onClick={() => setCategory(c)}
                  className={category === c ? "active" : ""}
                >
                  {c}
                </button>
              ))}
            </div>
            <div className="theme-grid upgraded-themes">
              {filtered.map((t) => (
                <button
                  key={t.name}
                  aria-label={t.name}
                  aria-pressed={s.theme === t.name}
                  title={t.description}
                  className={
                    "theme-card " + (s.theme === t.name ? "selected" : "")
                  }
                  onClick={() => onTheme(t.name)}
                >
                  <div
                    className={
                      "theme-sheet " + (t.columns === 2 ? "two-col-sample" : "")
                    }
                    style={{ color: t.accent }}
                  >
                    <span />
                    <b style={{ fontFamily: t.font }}>Aa</b>
                    <div className="sample-lines">
                      <i />
                      <i />
                      <i />
                      <i />
                      <i />
                      <i />
                    </div>
                    <div
                      className="sample-block"
                      style={{ background: t.accent + "15" }}
                    />
                  </div>
                  <span>{t.name}</span>
                  <small>{t.columns === 2 ? "Two columns" : t.category}</small>
                  {s.theme === t.name && (
                    <CheckCircle2 size={16} className="theme-check" />
                  )}
                </button>
              ))}
            </div>
            {!filtered.length && (
              <div className="theme-empty">
                <Search size={24} />
                <b>No themes found</b>
                <p>Try “report”, “notes”, or another category.</p>
                <button
                  className="btn"
                  onClick={() => {
                    setSearch("");
                    setCategory("All");
                  }}
                >
                  Show all themes
                </button>
              </div>
            )}
            <div className="selected-theme-note">
              <span style={{ background: s.accent }} />
              <div>
                <b>{s.theme}</b>
                <small>{current?.description}</small>
              </div>
            </div>
            <button
              className="designer-next"
              onClick={() => setSection("Layout")}
            >
              <span>Now, make it your own.</span>
              <ArrowRight size={16} />
            </button>
          </>
        )}
        {section === "Layout" && (
          <>
            <div className="designer-kicker">THE FINISHING TOUCHES</div>
            <h2>A place for every word.</h2>
            <p className="design-intro">
              Fine-tune your page, from type to white space.
            </p>
            <div className="setting-heading">
              Document layout <span>PDF & live preview</span>
            </div>
            <div
              className="column-options"
              role="group"
              aria-label="Document columns"
            >
              {([1, 2] as const).map((n) => (
                <button
                  key={n}
                  aria-label={n === 1 ? "Single column" : "Two columns"}
                  aria-pressed={s.columns === n}
                  className={s.columns === n ? "selected" : ""}
                  onClick={() => change({ columns: n })}
                >
                  <div className={"layout-mini col-" + n}>
                    <b />
                    {Array.from({ length: n }).map((_, i) => (
                      <span key={i}>
                        <i />
                        <i />
                        <i />
                        <i />
                      </span>
                    ))}
                  </div>
                  <span>{n === 1 ? "Single column" : "Two columns"}</span>
                  <small>
                    {n === 1 ? "Clear & spacious" : "Compact & editorial"}
                  </small>
                  {s.columns === n && <Check size={15} />}
                </button>
              ))}
            </div>
            {s.columns === 2 && (
              <div className="column-details">
                <Select
                  label="Column gap (mm)"
                  value={s.columnGap}
                  options={[6, 8, 9, 10, 12, 14]}
                  onChange={(v) => change({ columnGap: +v })}
                />
                <Toggle
                  label="Column divider"
                  value={s.columnRule}
                  onChange={(columnRule) => change({ columnRule })}
                />
                <Toggle
                  label="Full-width tables"
                  description="Let tables span both columns"
                  value={s.wideTables}
                  onChange={(wideTables) => change({ wideTables })}
                />
                <p className="field-help">
                  The opening title, cover, and contents remain full-width. Use
                  PDF Preview to check final column flow.
                </p>
              </div>
            )}
            <div className="setting-heading">Page setup</div>
            <div className="form-row">
              <Select
                label="Paper size"
                value={s.paper}
                options={["A4", "Letter"]}
                onChange={(paper) => change({ paper })}
              />
              <Select
                label="Orientation"
                value={s.orientation}
                options={["portrait", "landscape"]}
                onChange={(v) =>
                  change({ orientation: v as Settings["orientation"] })
                }
              />
            </div>
            <Select
              label="Margins (mm)"
              value={s.margin}
              options={[12, 16, 20, 25, 32]}
              onChange={(v) => change({ margin: +v })}
            />
            <div className="setting-heading">Typography</div>
            <Select
              label="Font family"
              value={s.font}
              options={[
                { value: "DM Sans", label: "DM Sans", fontFamily: '"DM Sans", sans-serif' },
                { value: "Manrope", label: "Manrope", fontFamily: '"Manrope", sans-serif' },
                { value: "Georgia", label: "Georgia", fontFamily: 'Georgia, serif' },
                { value: "Arial", label: "Arial", fontFamily: 'Arial, sans-serif' },
                { value: "IBM Plex Mono", label: "IBM Plex Mono", fontFamily: '"IBM Plex Mono", monospace' },
                { value: "Noto Sans Devanagari", label: "Noto Sans Devanagari", fontFamily: '"Noto Sans Devanagari", sans-serif' },
              ]}
              onChange={(font) => change({ font })}
            />
            <div className="form-row">
              <Select
                label="Font size (pt)"
                value={s.size}
                options={[9, 10, 11, 12, 13, 14, 16]}
                onChange={(v) => change({ size: +v })}
              />
              <Select
                label="Line spacing"
                value={s.line}
                options={[1.3, 1.5, 1.55, 1.65, 1.75, 1.8, 1.85, 1.9, 2]}
                onChange={(v) => change({ line: +v })}
              />
            </div>
            <div className="form-row">
              <Select
                label="Headings"
                value={s.heading}
                options={["Classic", "Uppercase", "Underlined"]}
                onChange={(heading) => change({ heading })}
              />
              <Select
                label="Tables"
                value={s.table}
                options={["Striped", "Bordered", "Minimal"]}
                onChange={(table) => change({ table })}
              />
            </div>
            <div className="color-label">
              Accent color
              <div>
                {[
                  "#35735c",
                  "#465979",
                  "#5d62a1",
                  "#9c6346",
                  "#b18539",
                  "#525a58",
                ].map((c) => (
                  <button
                    key={c}
                    aria-label={"Accent " + c}
                    aria-pressed={s.accent === c}
                    style={{ background: c }}
                    onClick={() => change({ accent: c })}
                  >
                    {s.accent === c && <Check size={13} />}
                  </button>
                ))}
                <input
                  aria-label="Custom accent color"
                  type="color"
                  value={s.accent}
                  onChange={(e) => change({ accent: e.target.value })}
                />
              </div>
            </div>
            <div className="setting-heading">Document extras</div>
            <Toggle
              label="Add a title page"
              value={s.cover}
              onChange={(cover) => change({ cover })}
            />
            <Toggle
              label="Table of contents"
              value={s.toc}
              onChange={(toc) => change({ toc })}
            />
            <Toggle
              label="Page numbers"
              value={s.numbers}
              onChange={(numbers) => change({ numbers })}
            />
            <label className="form-label">
              Header
              <input
                value={s.header}
                maxLength={150}
                onChange={(e) => change({ header: e.target.value })}
                placeholder="Company / project name"
              />
            </label>
            <label className="form-label">
              Footer
              <input
                value={s.footer}
                maxLength={150}
                onChange={(e) => change({ footer: e.target.value })}
                placeholder="Confidential · Your organization"
              />
            </label>
            <div className="reset-design">
              {confirmReset ? (
                <>
                  <p>
                    Reset theme and layout? Your Markdown and custom CSS will be
                    kept.
                  </p>
                  <div>
                    <button
                      className="btn"
                      onClick={() => setConfirmReset(false)}
                    >
                      Cancel
                    </button>
                    <button
                      className="btn"
                      onClick={() => {
                        change({
                          ...defaults,
                          customCSS: s.customCSS,
                          cssEnabled: s.cssEnabled,
                        });
                        setConfirmReset(false);
                      }}
                    >
                      Reset design
                    </button>
                  </div>
                </>
              ) : (
                <button onClick={() => setConfirmReset(true)}>
                  Reset theme & layout
                </button>
              )}
            </div>
          </>
        )}
        {section === "CSS" && (
          <>
            <div className="designer-kicker">FOR THE DETAIL-ORIENTED</div>
            <h2>Your own finishing touch.</h2>
            <p className="design-intro">
              Bring a stylesheet, or write a little of your own.
            </p>
            <Toggle
              label="Apply custom CSS"
              description="Used in live preview, PDF, and browser print"
              value={s.cssEnabled}
              onChange={(cssEnabled) => change({ cssEnabled })}
            />
            <div className="css-file-actions">
              <button className="btn" onClick={onImportCSS}>
                <Upload size={15} />
                Import .css
              </button>
              <button
                className="btn"
                disabled={!s.customCSS}
                onClick={onDownloadCSS}
              >
                <Download size={15} />
                Save .css
              </button>
            </div>
            <div
              className={
                "custom-css-editor " + (!s.cssEnabled ? "css-paused" : "")
              }
            >
              <div className="css-editor-label">
                <span>
                  <Code2 size={13} />
                  document.css
                </span>
                <span>{s.cssEnabled ? "Live" : "Paused"}</span>
              </div>
              <CodeMirror
                onCreateEditor={(v) => {
                  v.scrollDOM.tabIndex = 0;
                  v.scrollDOM.setAttribute(
                    "aria-label",
                    "CSS editor scrolling area",
                  );
                  v.scrollDOM.setAttribute("role", "region");
                }}
                value={s.customCSS}
                height="310px"
                theme={dark ? "dark" : "light"}
                extensions={[
                  css(),
                  EditorView.lineWrapping,
                  EditorView.contentAttributes.of({
                    "aria-label": "Custom CSS editor",
                  }),
                ]}
                basicSetup={{ foldGutter: false, highlightActiveLine: true }}
                onChange={(customCSS) => change({ customCSS })}
              />
            </div>
            {!s.customCSS && (
              <button
                className="starter-css"
                onClick={() =>
                  change({ customCSS: starterCSS, cssEnabled: true })
                }
              >
                <Sparkles size={14} />
                Start with an example
                <ArrowRight size={14} />
              </button>
            )}
            <div
              className={
                "css-validation " + (compiled.error ? "has-error" : "")
              }
              role="status"
            >
              {compiled.error ? (
                <AlertTriangle size={16} />
              ) : (
                <CheckCircle2 size={16} />
              )}
              <span>
                {compiled.error ||
                  (!s.cssEnabled
                    ? "Styles are paused. Your CSS is still saved."
                    : s.customCSS
                      ? "Styles are scoped to your document."
                      : "Ready when you are. Import or write some CSS.")}
              </span>
            </div>
            {compiled.notices.length > 0 && (
              <details className="css-notices">
                <summary>
                  {compiled.notices.length} style
                  {compiled.notices.length === 1 ? "" : "s"} not applied
                </summary>
                <ul>
                  {compiled.notices.map((n) => (
                    <li key={n}>{n}</li>
                  ))}
                </ul>
              </details>
            )}
            <details className="css-guide" open>
              <summary>A small guide to custom CSS</summary>
              <p>
                Use normal selectors like <code>h1</code>, <code>p</code>,{" "}
                <code>blockquote</code>, or <code>.document-body</code>. Use{" "}
                <code>:root</code> for document-wide typography and color
                variables.
              </p>
              <p>
                Colors, fonts, spacing, borders, and print breaks are supported.{" "}
                <code>@media print</code> works too. Styles never reach the app
                interface.
              </p>
              <p>
                For reliable exports, remote imports, image URLs, scripts,
                hidden content, fixed positioning, and sizing that could clip
                content are not applied. Use Layout for page dimensions and
                columns.
              </p>
            </details>
            <div className="css-pair-tip">
              <Code2 size={17} />
              <div>
                <b>Markdown + CSS, together.</b>
                <p>
                  Import matching files, such as <code>report.md</code> and{" "}
                  <code>report.css</code>. Or use one CSS file with several
                  Markdown files. Export a source bundle to keep both.
                </p>
              </div>
            </div>
          </>
        )}
        <div className="design-note">
          <ShieldCheck size={17} />
          <span>
            Your design is saved with this document. Your original Markdown
            stays untouched.
          </span>
        </div>
      </div>
      <div className="designer-footer">
        <span>
          <span className="green-dot" />
          Autosaved locally
        </span>
        <button onClick={onPreview}>
          <Eye size={15} />
          View document
          <ArrowRight size={14} />
        </button>
      </div>
    </section>
  );
}
