import { describe, expect, it } from "vitest";

import { commentCount } from "../src/content/comment-count.ts";

describe("commentCount", () => {
  it.each([
    [0, "0 комментариев"],
    [1, "1 комментарий"],
    [2, "2 комментария"],
    [4, "4 комментария"],
    [5, "5 комментариев"],
    [11, "11 комментариев"],
    [12, "12 комментариев"],
    [21, "21 комментарий"],
    [22, "22 комментария"],
    [111, "111 комментариев"],
  ])("counts %i as %s", (count, text) => {
    expect(commentCount(count)).toBe(text);
  });
});
