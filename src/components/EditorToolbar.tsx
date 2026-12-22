import { useId } from 'react';
import {
  FilePenLine,
  Highlighter,
  Image,
  Link2,
  MousePointer2,
  PenLine,
  Redo2,
  Shapes,
  Type,
  Undo2,
} from 'lucide-react';
import type { EditorTool } from '../types/annotations';

interface EditorToolbarProps {
  activeTool: EditorTool;
  canUndo: boolean;
  canRedo: boolean;
  hasOptionsStrip: boolean;
  onSelectTool: (tool: EditorTool) => void;
  onUndo: () => void;
  onRedo: () => void;
}

type DockToolEntry =
  | {
      id: EditorTool;
      label: string;
      tooltip: string;
      icon: typeof MousePointer2;
      comingSoon?: false;
    }
  | {
      id: 'link' | 'image' | 'highlight' | 'shape';
      label: string;
      tooltip: string;
      icon: typeof MousePointer2;
      comingSoon: true;
    };

const DOCK_TOOLS: DockToolEntry[] = [
  { id: 'select', label: 'Select', tooltip: 'Select', icon: MousePointer2 },
  {
    id: 'edit-text',
    label: 'Edit existing text',
    tooltip: 'Edit existing text',
    icon: FilePenLine,
  },
  { id: 'text', label: 'Add text', tooltip: 'Add text', icon: Type },
  { id: 'signature', label: 'Sign', tooltip: 'Sign', icon: PenLine },
  {
    id: 'link',
    label: 'Link (Coming soon)',
    tooltip: 'Link — Coming soon',
    icon: Link2,
    comingSoon: true,
  },
  {
    id: 'image',
    label: 'Image (Coming soon)',
    tooltip: 'Image — Coming soon',
    icon: Image,
    comingSoon: true,
  },
  {
    id: 'highlight',
    label: 'Highlight (Coming soon)',
    tooltip: 'Highlight — Coming soon',
    icon: Highlighter,
    comingSoon: true,
  },
  {
    id: 'shape',
    label: 'Shape (Coming soon)',
    tooltip: 'Shape — Coming soon',
    icon: Shapes,
    comingSoon: true,
  },
];

interface DockIconButtonProps {
  icon: typeof MousePointer2;
  ariaLabel: string;
  tooltip: string;
  isActive?: boolean;
  isDisabled?: boolean;
  ariaPressed?: boolean;
  onClick: () => void;
}

function DockIconButton({
  icon: Icon,
  ariaLabel,
  tooltip,
  isActive = false,
  isDisabled = false,
  ariaPressed,
  onClick,
}: DockIconButtonProps) {
  const tooltipId = useId();

  return (
    <div title={tooltip} className="group relative flex shrink-0">
      <button
        type="button"
        aria-disabled={isDisabled ? 'true' : undefined}
        aria-pressed={ariaPressed}
        aria-label={ariaLabel}
        aria-describedby={tooltipId}
        title={tooltip}
        onClick={() => {
          if (!isDisabled) {
            onClick();
          }
        }}
        className={`peer inline-flex h-11 w-11 min-h-11 min-w-11 shrink-0 items-center justify-center rounded-xl border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2B2A6F] sm:h-10 sm:w-10 sm:min-h-10 sm:min-w-10 dark:focus-visible:outline-[#FFC233] ${
          isDisabled
            ? 'cursor-not-allowed border-[#2B2A6F]/15 bg-transparent text-[#2B2A6F]/35 dark:border-[#9290EE]/18 dark:text-[#A5A3E0]/40'
            : isActive
              ? 'border-[#FFC233] bg-[#FFC233] text-[#2B2A6F] shadow-xs'
              : 'border-[#2B2A6F]/25 bg-transparent text-[#2B2A6F] hover:border-[#2B2A6F]/55 hover:bg-[#F4F4FC] dark:border-[#9290EE]/35 dark:text-[#E8E7FA] dark:hover:border-[#9290EE]/65 dark:hover:bg-white/10'
        }`}
      >
        <Icon className="h-4.5 w-4.5 shrink-0" />
      </button>
      <span
        id={tooltipId}
        role="tooltip"
        className="pointer-events-none absolute top-1/2 left-full z-30 ml-2.5 hidden -translate-y-1/2 rounded-lg bg-[#14132E] px-2.5 py-1 text-xs font-semibold whitespace-nowrap text-white opacity-0 shadow-md transition-opacity group-hover:opacity-100 peer-focus-visible:opacity-100 sm:block dark:border dark:border-[#343269] dark:bg-[#232152]"
      >
        {tooltip}
      </span>
    </div>
  );
}

export function EditorToolbar({
  activeTool,
  canUndo,
  canRedo,
  hasOptionsStrip,
  onSelectTool,
  onUndo,
  onRedo,
}: EditorToolbarProps) {
  return (
    <nav
      aria-label="Editing tools"
      className={`order-3 mx-2.5 mb-2.5 z-20 flex shrink-0 items-center justify-start gap-1.5 overflow-x-auto rounded-2xl border border-[#DCDCF0] bg-white/95 p-1.5 text-[#2B2A6F] shadow-[0_10px_28px_rgba(20,19,46,0.18)] backdrop-blur-md sm:order-none sm:absolute sm:left-4 sm:mx-0 sm:mb-0 sm:w-auto sm:flex-col sm:justify-center sm:overflow-visible sm:-translate-y-1/2 dark:border-[#343269] dark:bg-[#19173A]/95 dark:text-[#E2E1F7] dark:shadow-[0_12px_32px_rgba(0,0,0,0.48)] ${
        hasOptionsStrip ? 'sm:top-[calc(50%+26px)]' : 'sm:top-1/2'
      }`}
    >
      {DOCK_TOOLS.map((tool) => {
        const isComingSoon = tool.comingSoon === true;
        const isActive = !isComingSoon && activeTool === tool.id;
        return (
          <DockIconButton
            key={tool.id}
            icon={tool.icon}
            ariaLabel={tool.label}
            tooltip={tool.tooltip}
            isActive={isActive}
            isDisabled={isComingSoon}
            ariaPressed={!isComingSoon ? isActive : undefined}
            onClick={() => {
              if (!isComingSoon) {
                onSelectTool(tool.id);
              }
            }}
          />
        );
      })}

      <div
        aria-hidden="true"
        className="mx-0.5 h-6 w-px shrink-0 bg-[#DCDCF0] sm:mx-0 sm:my-0.5 sm:h-px sm:w-6 dark:bg-[#343269]"
      />

      <DockIconButton
        icon={Undo2}
        ariaLabel="Undo"
        tooltip="Undo (Ctrl+Z)"
        isDisabled={!canUndo}
        onClick={onUndo}
      />

      <DockIconButton
        icon={Redo2}
        ariaLabel="Redo"
        tooltip="Redo (Ctrl+Shift+Z)"
        isDisabled={!canRedo}
        onClick={onRedo}
      />
    </nav>
  );
}
