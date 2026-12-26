import { CloseIcon } from '@/components/ui/icons'
import type { Project } from '@/content/projects'
import { DestinationList } from './DestinationList'

interface MapPanelProps {
  status: string
  currentId: string | null
  travelling: boolean
  /** A project is open: only the way out stays. */
  open: boolean
  onExit?: () => void
  onSkip?: () => void
  onSelect?: (project: Project) => void
  onHighlight?: (id: string | null) => void
}

const nothing = () => {}

/** What the full-screen map has beside its controls: the way out, and the projects. */
export function MapPanel({
  status,
  currentId,
  travelling,
  open,
  onExit,
  onSkip,
  onSelect = nothing,
  onHighlight = nothing,
}: MapPanelProps) {
  return (
    <div className="work__panel">
      <button type="button" className="work__exit" onClick={onExit}>
        <CloseIcon />
        Exit map
      </button>
      <p className="work__status" aria-live="polite">
        {status}
      </p>
      {travelling && (
        <button type="button" className="work__skip" onClick={onSkip}>
          Skip
        </button>
      )}
      <div className="work__places" inert={open}>
        <DestinationList currentId={currentId} disabled={travelling} onSelect={onSelect} onHighlight={onHighlight} />
      </div>
    </div>
  )
}
