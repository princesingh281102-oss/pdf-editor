import { FilePenLine, MousePointer2, PenLine, Redo2, Type, Undo2 } from 'lucide-react';
import type { EditorTool } from '../types/annotations';

interface EditorToolbarProps {
  activeTool: EditorTool;
  canUndo: boolean;
  canRedo: boolean;
  onSelectTool: (tool: EditorTool) => void;
  onUndo: () => void;
  onRedo: () => void;
}

export function EditorToolbar({
  activeTool,
  canUndo,
  canRedo,
  onSelectTool,
  onUndo,
  onRedo,
}: EditorToolbarProps) {
  const tools: Array<{
    id: EditorTool;
    label: string;
    mobileLabel?: string;
    icon: typeof MousePointer2;
  }> = [
    { id: 'select', label: 'Select', icon: MousePointer2 },
    { id: 'text', label: 'Text', icon: Type },
    { id: 'edit-text', label: 'Edit text', mobileLabel: 'Edit', icon: FilePenLine },
    { id: 'signature', label: 'Signature', mobileLabel: 'Sign', icon: PenLine },
  ];

  return (
    <nav
      aria-label="Editing tools"
      className="absolute right-2.5 bottom-2.5 left-2.5 z-20 flex items-center justify-center gap-1 rounded-2xl border border-[#DCDCF0] bg-white p-1.5 text-[#2B2A6F] shadow-[0_10px_28px_rgba(20,19,46,0.18)] sm:right-auto sm:bottom-5 sm:left-1/2 sm:-translate-x-1/2 sm:gap-1.5 sm:px-2 sm:py-1.5 dark:border-[#343269] dark:shadow-[0_12px_32px_rgba(0,0,0,0.45)]"
    >
      {tools.map((tool) => {
        const Icon = tool.icon;
        const isActive = activeTool === tool.id;
        return (
          <button
            key={tool.id}
            type="button"
            onClick={() => onSelectTool(tool.id)}
            aria-pressed={isActive}
            aria-label={tool.label}
            className={`inline-flex min-h-11 items-center justify-center gap-1 rounded-xl px-2 text-xs font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B2A6F] sm:gap-1.5 sm:px-3.5 sm:text-sm ${
              isActive
                ? 'bg-[#FFC233] text-[#14132E]'
                : 'bg-[#F4F4FC] text-[#2B2A6F] hover:bg-[#E7E6F8]'
            }`}
          >
            <Icon className="h-4 w-4 shrink-0" />
            {tool.mobileLabel ? (
              <>
                <span className="sm:hidden">{tool.mobileLabel}</span>
                <span className="hidden sm:inline">{tool.label}</span>
              </>
            ) : (
              <span>{tool.label}</span>
            )}
          </button>
        );
      })}

      <div
        aria-hidden="true"
        className="mx-0.5 h-6 w-px shrink-0 bg-[#DCDCF0] sm:mx-1"
      />

      <button
        type="button"
        onClick={onUndo}
        disabled={!canUndo}
        aria-label="Undo"
        title="Undo (Ctrl+Z)"
        className="inline-flex min-h-11 min-w-9 items-center justify-center rounded-xl text-[#2B2A6F] transition-colors hover:bg-[#F4F4FC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B2A6F] disabled:opacity-35 sm:min-w-11"
      >
        <Undo2 className="h-4 w-4" />
      </button>

      <button
        type="button"
        onClick={onRedo}
        disabled={!canRedo}
        aria-label="Redo"
        title="Redo (Ctrl+Shift+Z)"
        className="inline-flex min-h-11 min-w-9 items-center justify-center rounded-xl text-[#2B2A6F] transition-colors hover:bg-[#F4F4FC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B2A6F] disabled:opacity-35 sm:min-w-11"
      >
        <Redo2 className="h-4 w-4" />
      </button>
    </nav>
  );
}
