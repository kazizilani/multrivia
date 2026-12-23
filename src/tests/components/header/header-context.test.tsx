// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { HeaderProvider, useHeader } from "@/components/header/header-context";

const mockPathname = vi.fn();
vi.mock("next/navigation", () => ({
    usePathname: () => mockPathname(),
}));

afterEach(() => {
    cleanup();
});

function Probe() {
    const { subtitle, link } = useHeader();
    return (
        <div>
            <span data-testid="subtitle">{subtitle}</span>
            <span data-testid="link">
                {link ? `${link.label}->${link.href}` : "none"}
            </span>
        </div>
    );
}

describe("HeaderProvider path logic", () => {
    it.each([
        ["/", "PARTICIPATION", "Workspace->/workspace"],
        ["/session/brac-cse-rahman-cs101", "PARTICIPATION", "Workspace->/workspace"],
        ["/workspace", "WORKSPACE", "none"],
        ["/workspace/prepare", "WORKSPACE", "Monitor->/workspace/monitor"],
        ["/workspace/monitor", "WORKSPACE", "Prepare->/workspace/prepare"],
        ["/workspace/monitor/brac-cse-rahman-cs101", "WORKSPACE", "Monitor->/workspace/monitor"],
    ])("path %s → subtitle %s, link %s", (path, subtitle, link) => {
        mockPathname.mockReturnValue(path);
        render(
            <HeaderProvider>
                <Probe />
            </HeaderProvider>
        );
        expect(screen.getByTestId("subtitle").textContent).toBe(subtitle);
        expect(screen.getByTestId("link").textContent).toBe(link);
    });
});