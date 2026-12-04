import { setAccountFixture } from "@/tests/support/account";
/**
 * @vitest-environment happy-dom
 */
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";



describe("recurring products", () => {
  beforeEach(() => {
    localStorage.clear();
    setAccountFixture();
  });

  afterEach(() => {
    cleanup();
    localStorage.clear();
    vi.resetModules();
  });

  it("restores an inactive product to the next purchase selection", async () => {
    const { default: RestokApp } = await import("@/components/restok-app");
    render(<RestokApp />);
    await screen.findByRole("button", { name: "Perfil de Ana" });

    fireEvent.click(screen.getAllByRole("button", { name: "Casa" })[0]);
    fireEvent.change(screen.getByRole("searchbox", { name: "Buscar produtos da casa" }), { target: { value: "Café" } });
    const selected = screen.getByRole("region", { name: "Selecionados para a próxima compra" });
    const outside = screen.getByRole("region", { name: "Fora da próxima compra" });
    const name = "Café na próxima compra";
    const toggle = within(selected).getByRole("switch", { name });
    toggle.focus();
    fireEvent.click(toggle);

    const moved = within(outside).getByRole("switch", { name, checked: false });
    await waitFor(() => expect(document.activeElement).toBe(moved));
    fireEvent.click(screen.getByRole("button", { name: "Desfazer" }));
    expect(within(selected).getByRole("switch", { name, checked: true })).toBeTruthy();
    expect(screen.getByText("Café voltou para a próxima compra.")).toBeTruthy();

    fireEvent.click(screen.getAllByRole("button", { name: "Compra" })[0]);
    fireEvent.click(screen.getByRole("button", { name: "Menu da compra" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Nova compra" }));

    const dialog = await screen.findByRole("dialog", { name: "Nova compra" });
    const search = within(dialog).getByRole("searchbox", { name: "Buscar produtos da casa" });
    fireEvent.change(search, { target: { value: "Café" } });
    expect((within(dialog).getByRole("checkbox", { name: /Café/ }) as HTMLInputElement).checked).toBe(true);
    expect(within(dialog).getByText("44 de 44 selecionados")).toBeTruthy();
  });
});
