// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { Header } from "@/components/header/Header";

const mockPathname = vi.fn();
vi.mock("next/navigation", () => ({
  usePathname: () => mockPathname(),
}));

// next-themes needs a provider; stub the hook for the header test.
vi.mock("next-themes", () => ({
  useTheme: () => ({ resolvedTheme: "light", setTheme: vi.fn() }),
}));

afterEach(() => {
  cleanup();
});

describe("Header", () => {
  it("renders the logo link home and the wordmark", () => {
    mockPathname.mockReturnValue("/workspace");
    render(<Header />);
    const homeLink = screen.getByRole("link", { name: /multrivia/i });
    expect(homeLink).toHaveAttribute("href", "/");
  });

  it("shows WORKSPACE subtitle in the workspace area", () => {
    mockPathname.mockReturnValue("/workspace/prepare");
    render(<Header />);
    expect(screen.getByText("WORKSPACE")).toBeInTheDocument();
  });

  it("shows PARTICIPATION subtitle outside the workspace", () => {
    mockPathname.mockReturnValue("/");
    render(<Header />);
    expect(screen.getByText("PARTICIPATION")).toBeInTheDocument();
  });

  it("shows the Monitor area link on /workspace/prepare", () => {
    mockPathname.mockReturnValue("/workspace/prepare");
    render(<Header />);
    const link = screen.getByRole("link", { name: "Monitor" });
    expect(link).toHaveAttribute("href", "/workspace/monitor");
  });
  it("hides the theme label on small screens", () => {
    mockPathname.mockReturnValue("/");
    render(<Header />);
    const label = screen.getByText("Dark");
    expect(label.className).toContain("hidden");
    expect(label.className).toContain("sm:inline");
  });
  it("keeps the subtitle outside the home link", () => {
    mockPathname.mockReturnValue("/workspace");
    render(<Header />);
    const homeLink = screen.getByRole("link", { name: /multrivia/i });
    expect(homeLink).not.toHaveTextContent("WORKSPACE");
    expect(screen.getByText("WORKSPACE")).toBeInTheDocument();
  });
  it("hides the area link on /workspace", () => {
    mockPathname.mockReturnValue("/workspace");
    render(<Header />);
    expect(screen.queryByRole("link", { name: "Monitor" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Prepare" })).toBeNull();
  });

  it("shows the theme toggle", () => {
    mockPathname.mockReturnValue("/");
    render(<Header />);
    expect(
      screen.getByRole("button", { name: "Toggle color theme" })
    ).toBeInTheDocument();
  });
});