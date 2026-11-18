import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DemoApp } from "@/demo/DemoApp";

let savedTheme: string | null = null;

beforeEach(() => {
  savedTheme = null;
  vi.stubGlobal("localStorage", {
    getItem: () => savedTheme,
    setItem: (_key: string, value: string) => {
      savedTheme = value;
    },
  });
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  delete document.documentElement.dataset.theme;
  document.documentElement.style.colorScheme = "";
});

describe("theme toggle", () => {
  it("switches the app theme and restores the saved choice on mount", async () => {
    const user = userEvent.setup();
    const firstMount = render(<DemoApp />);

    expect(screen.getByRole("switch", { name: "Switch to dark mode" })).toBeInTheDocument();
    expect(document.documentElement.dataset.theme).toBe("light");

    await user.click(screen.getByRole("switch", { name: "Switch to dark mode" }));

    expect(screen.getByRole("switch", { name: "Switch to light mode" })).toBeInTheDocument();
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(savedTheme).toBe("dark");

    firstMount.unmount();
    render(<DemoApp />);
    expect(screen.getByRole("switch", { name: "Switch to light mode" })).toBeInTheDocument();
  });
});
