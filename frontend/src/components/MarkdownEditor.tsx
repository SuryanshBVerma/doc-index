import "@blocknote/core/fonts/inter.css";
import { useCreateBlockNote } from "@blocknote/react";
import { BlockNoteView } from "@blocknote/mantine";
import "@blocknote/mantine/style.css";

interface Props {
  initialMarkdown?: string;
  onChangeMarkdown: (markdown: string) => void;
}

export function MarkdownEditor({ onChangeMarkdown }: Props) {
  const editor = useCreateBlockNote();

  async function handleChange() {
    const markdown = await editor.blocksToMarkdownLossy(editor.document);
    onChangeMarkdown(markdown);
  }

  return (
    <div className="bg-white rounded-lg shadow p-4">
      <BlockNoteView editor={editor} onChange={handleChange} />
    </div>
  );
}
