import { APP_LOCALES, DEFAULT_LOCALE } from "@intgetion/kit/locale";
import { describe, expect, it } from "vitest";

import { routing } from "./routing";

describe("locale sync with @intgetion/kit", () => {
  it("routing locales match kit APP_LOCALES", () => {
    expect([...routing.locales]).toEqual([...APP_LOCALES]);
  });

  it("routing default locale matches kit DEFAULT_LOCALE", () => {
    expect(routing.defaultLocale).toBe(DEFAULT_LOCALE);
  });
});
