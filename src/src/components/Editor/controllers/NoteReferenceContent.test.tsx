// @vitest-environment jsdom

import { describe, expect, it } from "vitest";
import { act, render } from "@testing-library/react";
import "../../../test/setup";
import { NoteReferenceContent } from "./NoteReferenceContent";

const flush = () => act(async () => undefined);

describe("NoteReferenceContent", () => {
  it("renders referenced markdown with the regular interactive node views", async () => {
    render(
      <NoteReferenceContent markdown={"```js\nconst answer = 42;\n```"} />,
    );
    await flush();

    // The code block must be the real editor node view, not a static
    // `<pre>`: only the node view has the copy button and line gutter.
    expect(
      document.querySelector('[aria-label="copy code block"]'),
    ).toBeInTheDocument();
    expect(document.querySelector("[data-line-numbers]")).toBeInTheDocument();
  });

  it("updates the rendered content when the referenced markdown changes", async () => {
    const { rerender } = render(
      <NoteReferenceContent markdown={"First version"} />,
    );
    await flush();
    expect(document.body).toHaveTextContent("First version");

    rerender(<NoteReferenceContent markdown={"Second version"} />);
    await flush();
    expect(document.body).toHaveTextContent("Second version");
  });
});
