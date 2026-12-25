import { useEffect } from "react";
import { useThemeStore } from "../../../../zustand/useThemeStore";
import { useAppearanceSettings } from "../../../../zustand/useAppearanceSettings";
import { useEditorSettings } from "../../../../zustand/useEditorSettings";
import { useBreakpoint } from "../../../../hooks/useBreakpoint";
import { loadCodeBlockTheme } from "../../lowlight";

/** Resolves theme settings and injects the scoped code-block CSS. */
export const useEditorBoxTheme = () => {
  const { editMode } = useEditorSettings();
  const { isMobile } = useBreakpoint();
  const { theme } = useThemeStore();
  const { codeBlockThemeLight, codeBlockThemeDark } = useAppearanceSettings();
  const codeBlockTheme =
    theme.palette.mode === "dark" ? codeBlockThemeDark : codeBlockThemeLight;

  // Inject the scoped CSS once per theme change.
  useEffect(() => {
    loadCodeBlockTheme(codeBlockTheme);
  }, [codeBlockTheme]);

  return { editMode, isMobile, theme, codeBlockTheme };
};
