import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  redirect: vi.fn(),
}));

import { redirect } from "next/navigation";
import WorkspaceIndexPage from "@/app/workspace/page";

describe("workspace index route", () => {
  it("redirects to /workspace/prepare", () => {
    WorkspaceIndexPage();
    expect(redirect).toHaveBeenCalledWith("/workspace/prepare");
  });
});