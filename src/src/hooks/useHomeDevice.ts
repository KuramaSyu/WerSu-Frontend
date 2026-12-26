import { useMediaQuery, useTheme } from "@mui/material";
import type { HomeDevice } from "../pages/Home/homeLayout";

/**
 * Resolve the current screen into one of the Home device classes.
 *
 * Thresholds follow the app's MUI breakpoints:
 *   mobile  < md   (< 900px)
 *   tablet  md..lg (900–1200px)
 *   desktop lg..xl (1200–1536px)
 *   xl      >= xl  (>= 1536px)
 */
export const useHomeDevice = (): HomeDevice => {
  const theme = useTheme();
  const isXL = useMediaQuery(theme.breakpoints.up("xl"));
  const isDesktop = useMediaQuery(theme.breakpoints.up("lg"));
  const isTablet = useMediaQuery(theme.breakpoints.up("md"));

  if (isXL) {
    return "xl";
  }
  if (isDesktop) {
    return "desktop";
  }
  if (isTablet) {
    return "tablet";
  }
  return "mobile";
};
