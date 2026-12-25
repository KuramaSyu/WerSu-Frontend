import { Box } from "@mui/material";
import {
  CODE_FONT_FAMILY,
  CODE_FONT_SIZE,
  CODE_LINE_HEIGHT,
} from "./constants";

export interface CodeBlockLineNumbersProps {
  lines: string[];
  lineRowCounts: number[];
}

export const CodeBlockLineNumbers = ({
  lines,
  lineRowCounts,
}: CodeBlockLineNumbersProps) => {
  if (lines.length === 0) return null;

  return (
    <Box
      component="div"
      contentEditable={false}
      aria-hidden="true"
      data-line-numbers=""
      sx={(theme) => ({
        flexShrink: 0,
        userSelect: "none",
        textAlign: "right",
        fontFamily: CODE_FONT_FAMILY,
        fontSize: CODE_FONT_SIZE,
        lineHeight: CODE_LINE_HEIGHT,
        color: theme.palette.text.disabled,
        pr: 1,
        mr: 1,
        borderRight: `1px solid ${theme.palette.divider}`,
      })}
    >
      {lines.map((_line, index) => (
        <div
          key={index}
          style={
            lineRowCounts[index]
              ? {
                  height: `calc(${lineRowCounts[index]} * ${CODE_LINE_HEIGHT}em)`,
                }
              : undefined
          }
        >
          {index + 1}
        </div>
      ))}
    </Box>
  );
};
