import { useEffect, useRef } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import TextAlign from "@tiptap/extension-text-align";
import RichTextToolbar from "./RichTextToolbar";
import { cleanRichHtml } from "./richText";
import "./RichText.css";

export default function RichTextEditor({ value = "", onChange, disabled = false, label = "Nội dung" }) {
  const callback = useRef(onChange);
  useEffect(() => { callback.current = onChange; }, [onChange]);
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3, 4] },
        link: { openOnClick: false, autolink: false, linkOnPaste: false },
        blockquote: false,
        codeBlock: false,
        code: false,
        horizontalRule: false,
      }),
      TextAlign.configure({ types: ["heading", "paragraph"] }),
    ],
    content: cleanRichHtml(value),
    immediatelyRender: false,
    editable: !disabled,
    editorProps: { attributes: { role: "textbox", "aria-multiline": "true", "aria-label": label } },
    onUpdate: ({ editor }) => {
      const html = editor.isEmpty || !editor.getText().replace(/[\u200B-\u200D\uFEFF]/g, "").trim() ? "" : editor.getHTML();
      callback.current?.(html);
    },
  });
  useEffect(() => {
    if (!editor) return;
    const current = editor.isEmpty || !editor.getText().replace(/[\u200B-\u200D\uFEFF]/g, "").trim() ? "" : editor.getHTML();
    if (current !== value) {
      const html = cleanRichHtml(value);
      // Legacy text can normalize to a paragraph; don't reset the cursor on every parent render.
      if (current !== html) editor.commands.setContent(html, { emitUpdate: false });
    }
  }, [editor, value]);
  useEffect(() => {
    editor?.setEditable(!disabled, false);
  }, [editor, disabled]);
  if (!editor) return null;

  return (
    <div className="richtext-editor" aria-disabled={disabled}>
      <RichTextToolbar editor={editor} disabled={disabled} />
      <EditorContent editor={editor} />
    </div>
  );
}
