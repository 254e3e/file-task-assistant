import { useEffect, useState, type ReactNode } from 'react';
import { useEditor, EditorContent, type Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import TextAlign from '@tiptap/extension-text-align';
import { TextStyle, Color } from '@tiptap/extension-text-style';
import Highlight from '@tiptap/extension-highlight';
import { Table, TableRow, TableHeader, TableCell } from '@tiptap/extension-table';
import { AlignCenter, AlignJustify, AlignLeft, AlignRight, Bold, Eraser, Highlighter, Indent, Italic, Link2, Link2Off, List, ListOrdered, Minus, Outdent, Palette, Quote, Redo2, RemoveFormatting, Strikethrough, Table as TableIcon, Underline, Undo2, Columns3, Rows3, Trash2 } from 'lucide-react';
import { plainToHtml } from '@/lib/rich-text-format';

type Props = { value: string; onChange: (html: string) => void; label: string; minHeight?: number };

/** WooCommerce-style formatting editor used for product descriptions; stores HTML that the server cleans on save. */
export function RichTextEditor({ value, onChange, label, minHeight = 180 }: Props) {
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({ heading: { levels: [1, 2, 3, 4] }, link: { openOnClick: false, autolink: true, HTMLAttributes: { rel: 'noopener noreferrer nofollow', target: '_blank' } } }),
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      TextStyle, Color, Highlight.configure({ multicolor: true }),
      Table.configure({ resizable: false }), TableRow, TableHeader, TableCell,
    ],
    content: plainToHtml(value ?? ''),
    editorProps: { attributes: { class: 'admin-rich-content focus:outline-hidden', 'aria-label': label, role: 'textbox', 'aria-multiline': 'true' } },
    onUpdate: ({ editor }) => onChange(editor.isEmpty ? '' : editor.getHTML()),
  });
  return (
    <div className="admin-rich-editor min-w-0 overflow-hidden rounded-lg border bg-card focus-within:ring-2 focus-within:ring-ring/40">
      {editor && <Toolbar editor={editor} />}
      <div className="max-h-[520px] overflow-y-auto px-4 py-3" style={{ minHeight }} onClick={() => editor?.commands.focus()}>
        {editor ? <EditorContent editor={editor} /> : <div className="text-sm text-muted-foreground">Loading editor…</div>}
      </div>
    </div>
  );
}

function Btn({ on, title, onClick, children, disabled }: { on?: boolean; title: string; onClick: () => void; children: ReactNode; disabled?: boolean }) {
  return <button type="button" title={title} aria-label={title} aria-pressed={on} disabled={disabled} onMouseDown={e => e.preventDefault()} onClick={onClick}
    className={`inline-flex h-8 min-w-8 shrink-0 items-center justify-center rounded-md px-1.5 text-sm transition-colors disabled:opacity-40 ${on ? 'bg-primary/15 text-primary' : 'text-foreground hover:bg-secondary'}`}>{children}</button>;
}
const Sep = () => <span className="mx-0.5 h-6 w-px shrink-0 bg-border" aria-hidden="true" />;
const COLORS = ['#0b1f4b', '#1e3a8a', '#f97316', '#c2410c', '#15803d', '#b91c1c', '#475569', '#000000'];
const MARKS = ['#fef08a', '#fed7aa', '#bbf7d0', '#bfdbfe', '#fbcfe8'];

function Toolbar({ editor }: { editor: Editor }) {
  const [, force] = useState(0);
  useEffect(() => { const f = () => force(n => n + 1); editor.on('transaction', f); return () => { editor.off('transaction', f); }; }, [editor]);
  const c = () => editor.chain().focus();
  const style = editor.isActive('heading', { level: 1 }) ? 'h1' : editor.isActive('heading', { level: 2 }) ? 'h2' : editor.isActive('heading', { level: 3 }) ? 'h3' : editor.isActive('heading', { level: 4 }) ? 'h4' : editor.isActive('blockquote') ? 'quote' : 'p';
  const setStyle = (v: string) => {
    if (v === 'p') c().setParagraph().run();
    else if (v === 'quote') c().setParagraph().toggleBlockquote().run();
    else c().setHeading({ level: Number(v.slice(1)) as 1 | 2 | 3 | 4 }).run();
  };
  const link = () => {
    const prev = String(editor.getAttributes('link')['href'] ?? '');
    const url = window.prompt('Link address (https://…, mailto: or a page like /contact-us)', prev);
    if (url === null) return;
    if (!url.trim()) { c().extendMarkRange('link').unsetLink().run(); return; }
    if (!/^(https?:\/\/|mailto:|tel:|\/(?!\/)|#)/i.test(url.trim())) { window.alert('Use a link starting with https://, mailto:, tel: or /'); return; }
    c().extendMarkRange('link').setLink({ href: url.trim() }).run();
  };
  const inList = editor.isActive('listItem');
  const inTable = editor.isActive('table');
  return (
    <div role="toolbar" aria-label="Text formatting" className="flex flex-wrap items-center gap-0.5 border-b bg-secondary/50 p-1.5">
      <select aria-label="Text style" value={style} onChange={e => setStyle(e.target.value)} className="h-8 rounded-md border bg-card px-2 text-sm">
        <option value="p">Paragraph</option><option value="h1">Heading 1</option><option value="h2">Heading 2</option><option value="h3">Heading 3</option><option value="h4">Heading 4</option><option value="quote">Blockquote</option>
      </select>
      <Sep />
      <Btn title="Bold" on={editor.isActive('bold')} onClick={() => c().toggleBold().run()}><Bold className="h-4 w-4" /></Btn>
      <Btn title="Italic" on={editor.isActive('italic')} onClick={() => c().toggleItalic().run()}><Italic className="h-4 w-4" /></Btn>
      <Btn title="Underline" on={editor.isActive('underline')} onClick={() => c().toggleUnderline().run()}><Underline className="h-4 w-4" /></Btn>
      <Btn title="Strikethrough" on={editor.isActive('strike')} onClick={() => c().toggleStrike().run()}><Strikethrough className="h-4 w-4" /></Btn>
      <Palette className="ml-1 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      <select aria-label="Text color" value="" onChange={e => { const v = e.target.value; if (v === 'none') c().unsetColor().run(); else if (v) c().setColor(v).run(); }} className="h-8 w-[74px] rounded-md border bg-card px-1 text-xs">
        <option value="">Color</option>{COLORS.map(col => <option key={col} value={col} style={{ color: col }}>{col}</option>)}<option value="none">Default</option>
      </select>
      <Highlighter className="ml-1 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      <select aria-label="Text highlight" value="" onChange={e => { const v = e.target.value; if (v === 'none') c().unsetHighlight().run(); else if (v) c().setHighlight({ color: v }).run(); }} className="h-8 w-[84px] rounded-md border bg-card px-1 text-xs">
        <option value="">Highlight</option>{MARKS.map(col => <option key={col} value={col} style={{ background: col }}>{col}</option>)}<option value="none">None</option>
      </select>
      <Sep />
      <Btn title="Align left" on={editor.isActive({ textAlign: 'left' })} onClick={() => c().setTextAlign('left').run()}><AlignLeft className="h-4 w-4" /></Btn>
      <Btn title="Align center" on={editor.isActive({ textAlign: 'center' })} onClick={() => c().setTextAlign('center').run()}><AlignCenter className="h-4 w-4" /></Btn>
      <Btn title="Align right" on={editor.isActive({ textAlign: 'right' })} onClick={() => c().setTextAlign('right').run()}><AlignRight className="h-4 w-4" /></Btn>
      <Btn title="Justify" on={editor.isActive({ textAlign: 'justify' })} onClick={() => c().setTextAlign('justify').run()}><AlignJustify className="h-4 w-4" /></Btn>
      <Sep />
      <Btn title="Bullet list" on={editor.isActive('bulletList')} onClick={() => c().toggleBulletList().run()}><List className="h-4 w-4" /></Btn>
      <Btn title="Numbered list" on={editor.isActive('orderedList')} onClick={() => c().toggleOrderedList().run()}><ListOrdered className="h-4 w-4" /></Btn>
      <Btn title="Indent (nested list)" disabled={!inList || !editor.can().sinkListItem('listItem')} onClick={() => c().sinkListItem('listItem').run()}><Indent className="h-4 w-4" /></Btn>
      <Btn title="Outdent" disabled={!inList} onClick={() => c().liftListItem('listItem').run()}><Outdent className="h-4 w-4" /></Btn>
      <Btn title="Blockquote" on={editor.isActive('blockquote')} onClick={() => c().toggleBlockquote().run()}><Quote className="h-4 w-4" /></Btn>
      <Sep />
      <Btn title="Insert or edit link" on={editor.isActive('link')} onClick={link}><Link2 className="h-4 w-4" /></Btn>
      <Btn title="Remove link" disabled={!editor.isActive('link')} onClick={() => c().extendMarkRange('link').unsetLink().run()}><Link2Off className="h-4 w-4" /></Btn>
      <Btn title="Insert table" onClick={() => c().insertTable({ rows: 3, cols: 2, withHeaderRow: true }).run()}><TableIcon className="h-4 w-4" /></Btn>
      {inTable && <>
        <Btn title="Add table row" onClick={() => c().addRowAfter().run()}><Rows3 className="h-4 w-4" /></Btn>
        <Btn title="Add table column" onClick={() => c().addColumnAfter().run()}><Columns3 className="h-4 w-4" /></Btn>
        <Btn title="Delete table row" onClick={() => c().deleteRow().run()}><span className="text-xs font-semibold">−Row</span></Btn>
        <Btn title="Delete table column" onClick={() => c().deleteColumn().run()}><span className="text-xs font-semibold">−Col</span></Btn>
        <Btn title="Delete table" onClick={() => c().deleteTable().run()}><Trash2 className="h-4 w-4" /></Btn>
      </>}
      <Btn title="Horizontal divider" onClick={() => c().setHorizontalRule().run()}><Minus className="h-4 w-4" /></Btn>
      <Sep />
      <Btn title="Remove formatting" onClick={() => c().unsetAllMarks().run()}><RemoveFormatting className="h-4 w-4" /></Btn>
      <Btn title="Clear formatting (text and blocks)" onClick={() => c().unsetAllMarks().clearNodes().unsetTextAlign().run()}><Eraser className="h-4 w-4" /></Btn>
      <Btn title="Undo" disabled={!editor.can().undo()} onClick={() => c().undo().run()}><Undo2 className="h-4 w-4" /></Btn>
      <Btn title="Redo" disabled={!editor.can().redo()} onClick={() => c().redo().run()}><Redo2 className="h-4 w-4" /></Btn>
    </div>
  );
}
