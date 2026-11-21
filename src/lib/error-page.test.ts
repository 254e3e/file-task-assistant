import { describe, expect, it } from "vitest";
import { shouldAutoRetry, RETRY_WINDOW_MS } from "./error-page";

describe("error page auto-retry", () => {
  it("retries a first failure", () => {
    expect(shouldAutoRetry(null, 1000)).toBe(true);
  });
  it("stops after two quick retries so real errors still show", () => {
    expect(shouldAutoRetry({ n: 2, t: 1000 }, 2000)).toBe(false);
  });
  it("retries again once the window has passed", () => {
    expect(shouldAutoRetry({ n: 2, t: 1000 }, 1000 + RETRY_WINDOW_MS + 1)).toBe(true);
  });
});
