// ---------------------------------------------------------------------------
// SavedVersionChoiceModal
// Domain-specific wrapper around the generic `VersionChoiceModal` for the
// case where a newer saved version exists on the server than the live /
// offline / draft variant currently loaded locally.
//
// The user explicitly chooses which base to edit from.
// ---------------------------------------------------------------------------

import CompareArrowsIcon from "@mui/icons-material/CompareArrows";
import { VersionChoiceModal } from "./VersionChoiceModal";
import type { SavedVersionPromptData } from "../utils/savedVersionChoice";

export interface SavedVersionChoiceModalProps {
  open: boolean;
  prompt: SavedVersionPromptData | null;
  /** Title of the newest saved note. */
  savedTitle: string;
  /** Title currently held by the live / offline editor. */
  localTitle: string;
  onUseSaved: () => void;
  onUseLocal: () => void;
}

export const SavedVersionChoiceModal: React.FC<
  SavedVersionChoiceModalProps
> = ({ open, prompt, savedTitle, localTitle, onUseSaved, onUseLocal }) => {
  return (
    <VersionChoiceModal
      open={open}
      icon={<CompareArrowsIcon />}
      title="Version mismatch"
      description="A newer version of this note was saved on the server than the live / offline version currently loaded here. Choose which version to edit."
      versionA={{
        name: "Current live / offline version",
        description: "Version currently loaded in the editor.",
        title: localTitle,
        content: prompt?.localMarkdown ?? "",
        updatedAt: prompt?.localAt,
      }}
      versionB={{
        name: "Last saved version",
        description: "Newest version saved on the server.",
        title: savedTitle,
        content: prompt?.savedMarkdown ?? "",
        updatedAt: prompt?.savedAt,
      }}
      explanation={
        <>
          <strong>Keep current live/offline version</strong> continues with the
          version already loaded here.{" "}
          <strong>Edit last saved version</strong> replaces the current live /
          offline variant with the newest saved content.
        </>
      }
      chooseALabel="Keep current live/offline version"
      chooseBLabel="Edit last saved version"
      onChooseA={onUseLocal}
      onChooseB={onUseSaved}
      onCancel={onUseLocal}
    />
  );
};
