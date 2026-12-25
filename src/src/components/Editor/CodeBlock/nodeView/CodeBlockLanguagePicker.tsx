import { Autocomplete, TextField } from "@mui/material";
import { SUPPORTED_LANGUAGES } from "../../lowlight";

export interface CodeBlockLanguagePickerProps {
  language: string;
  onChange: (value: string | null) => void;
}

export const CodeBlockLanguagePicker = ({
  language,
  onChange,
}: CodeBlockLanguagePickerProps) => (
  <Autocomplete
    size="small"
    value={language}
    disableClearable
    blurOnSelect
    selectOnFocus
    handleHomeEndKeys
    options={SUPPORTED_LANGUAGES as string[]}
    onChange={(_event, value) => onChange(value)}
    slotProps={{
      popper: { placement: "bottom-end" },
      paper: { sx: { maxHeight: 320 } },
      listbox: {
        sx: { fontSize: "0.75rem", py: 0 },
      },
    }}
    sx={{
      width: 160,
      "& .MuiInputBase-input": {
        fontSize: "0.75rem",
        padding: "2px 6px",
      },
      "& .MuiSvgIcon-root": {
        fontSize: "1rem",
      },
    }}
    renderInput={(params) => (
      <TextField
        {...params}
        variant="standard"
        aria-label="code block language"
        placeholder="Language"
      />
    )}
  />
);
