import { describe, expect, it } from "vitest";
import { unwrapLinkedImages } from "./markdownImages";

describe("unwrapLinkedImages", () => {
  it("unwraps a self-linked attachment image", () => {
    const url =
      "/api/attachments/image?width=720&format=webp&key=attachments%252F0153f56e-bf52-49f3-95e0-56282af27018";
    expect(unwrapLinkedImages(`[![](${url})](${url})`)).toBe(`![](${url})`);
  });

  it("keeps alt text and preserves surrounding markdown", () => {
    expect(
      unwrapLinkedImages(
        "before\n\n[![diagram](http://x/a.png)](http://x/a.png)\n\nafter",
      ),
    ).toBe("before\n\n![diagram](http://x/a.png)\n\nafter");
  });

  it("leaves plain images and ordinary links untouched", () => {
    const input = "![alt](http://x/a.png) and [link](http://x/b)";
    expect(unwrapLinkedImages(input)).toBe(input);
  });
});
