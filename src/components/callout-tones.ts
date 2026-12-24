// How each callout looks, shared by the editor and the published page. Color only where it
// means something: green for good news, amber for care, red for harm.
import type { CalloutTone } from "@core/markdown/callouts";

import {
  CautionIcon,
  ImportantIcon,
  NoteIcon,
  TipIcon,
  WarningIcon,
  type EditorIcon,
} from "@/components/docs-editor/icons";

export const TONES: Record<CalloutTone, { label: string; icon: EditorIcon; color: string }> = {
  note: { label: "Note", icon: NoteIcon, color: "text-muted-foreground" },
  tip: { label: "Tip", icon: TipIcon, color: "text-good" },
  important: { label: "Important", icon: ImportantIcon, color: "text-foreground" },
  warning: { label: "Warning", icon: WarningIcon, color: "text-warn" },
  caution: { label: "Caution", icon: CautionIcon, color: "text-bad" },
};
