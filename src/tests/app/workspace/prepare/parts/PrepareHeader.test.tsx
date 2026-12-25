// src/tests/app/workspace/prepare/parts/PrepareHeader.test.tsx
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { PrepareHeader } from "@/app/workspace/prepare/parts/PrepareHeader";

describe("PrepareHeader", () => {
    it("renders eyebrow and heading", () => {
        render(<PrepareHeader />);
        expect(screen.getByText("Session Rules · Question Design")).toBeTruthy();
        expect(screen.getByRole("heading", { name: "Settings & Questions" })).toBeTruthy();
    });
});