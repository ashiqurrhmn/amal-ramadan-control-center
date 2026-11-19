import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { FirebaseSignInScreen } from "@/integrations/firebase/FirebaseDashboardApp";
import { isFirebaseHostEnabled } from "@/integrations/firebase/mode";

describe("Firebase host mode", () => {
  it("is enabled only by an explicit true value", () => {
    expect(isFirebaseHostEnabled({ VITE_USE_FIREBASE: " true " })).toBe(true);
    expect(isFirebaseHostEnabled({ VITE_USE_FIREBASE: "false" })).toBe(false);
    expect(isFirebaseHostEnabled({})).toBe(false);
  });

  it("submits a trimmed email and the password", async () => {
    const onSignIn = vi.fn().mockResolvedValue(undefined);
    render(<FirebaseSignInScreen onSignIn={onSignIn} />);

    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: " admin@example.test " },
    });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "secret" } });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    await waitFor(() => expect(onSignIn).toHaveBeenCalledWith("admin@example.test", "secret"));
  });

  it("shows a safe error when Firebase rejects sign-in", async () => {
    const onSignIn = vi.fn().mockRejectedValue(new Error("internal details"));
    render(<FirebaseSignInScreen onSignIn={onSignIn} />);

    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "admin@example.test" },
    });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "wrong" } });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Sign-in failed. Check your email, password, and Firebase access.",
    );
    expect(screen.queryByText("internal details")).not.toBeInTheDocument();
  });
});
