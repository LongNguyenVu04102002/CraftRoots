import { useEditorState } from "@tiptap/react";
import { useState } from "react";

export default function RichTextToolbar({ editor, disabled }) {
  const [link, setLink] = useState(null);
  const [linkError, setLinkError] = useState("");
  const state = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive("bold"), italic: e.isActive("italic"),
      underline: e.isActive("underline"), strike: e.isActive("strike"),
      bullet: e.isActive("bulletList"), ordered: e.isActive("orderedList"),
      link: e.isActive("link"),
      heading: [2, 3, 4].find(level => e.isActive("heading", { level })) || 0,
      align: ["left", "center", "right", "justify"].find(textAlign => e.isActive({ textAlign })) || "left",
      undo: e.can().chain().focus().undo().run(),
      redo: e.can().chain().focus().redo().run(),
    }),
  });
  const run = command => { if (!disabled) command(editor.chain().focus()).run(); };
  const button = (name, content, active, command, unavailable = false) => (
    <button key={name} type="button" title={name} aria-label={name} aria-pressed={active}
      className={active ? "is-active" : ""} disabled={disabled || unavailable}
      onMouseDown={e => e.preventDefault()} onClick={() => run(command)}>{content}</button>
  );
  const saveLink = () => {
    try {
      const url = new URL(link.trim());
      if (!["https:", "http:"].includes(url.protocol)) throw new Error();
      run(c => c.extendMarkRange("link").setLink({ href: url.href }));
      setLink(null); setLinkError("");
    } catch { setLinkError("Enter a URL starting with https:// or http://."); }
  };
  return (
    <div className="richtext-toolbar" role="group" aria-label="Text formatting">
      <select aria-label="Paragraph style" disabled={disabled} value={state.heading}
        onChange={e => { const level = Number(e.target.value); run(c => level ? c.setHeading({ level }) : c.setParagraph()); }}>
        <option value={0}>Paragraph</option>
        {[2,3,4].map(n => <option key={n} value={n}>Heading {n}</option>)}
      </select>
      {button("Bold", <strong>B</strong>, state.bold, c => c.toggleBold())}
      {button("Italic", <em>I</em>, state.italic, c => c.toggleItalic())}
      {button("Underline", <u>U</u>, state.underline, c => c.toggleUnderline())}
      {button("Strikethrough", <s>S</s>, state.strike, c => c.toggleStrike())}
      {[["left","Left"],["center","Center"],["right","Right"],["justify","Justify"]].map(([a, name]) =>
        button("Align " + name.toLowerCase(), name, state.align === a, c => c.setTextAlign(a)))}
      {button("Bullet list", "• List", state.bullet, c => c.toggleBulletList())}
      {button("Numbered list", "1. List", state.ordered, c => c.toggleOrderedList())}
      <button type="button" disabled={disabled} aria-pressed={state.link} className={state.link ? "is-active" : ""}
        onMouseDown={e => e.preventDefault()} onClick={() => { setLink(editor.getAttributes("link").href || ""); setLinkError(""); }}>Link</button>
      {button("Remove link", "Unlink", undefined, c => c.unsetLink(), !state.link)}
      {button("Undo", "↶", undefined, c => c.undo(), !state.undo)}
      {button("Redo", "↷", undefined, c => c.redo(), !state.redo)}
      {link !== null && <div className="richtext-link">
        <input aria-label="Link URL" value={link} disabled={disabled} onChange={e => setLink(e.target.value)}
          onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); saveLink(); } }} placeholder="https://..." />
        <button type="button" disabled={disabled} onClick={saveLink}>Apply</button>
        <button type="button" onClick={() => setLink(null)}>Cancel</button>
        {linkError && <small role="alert">{linkError}</small>}
      </div>}
    </div>
  );
}
