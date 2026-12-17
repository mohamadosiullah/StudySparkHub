import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import CloudUserManagement from "@/components/CloudUserManagement";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(), login: vi.fn(), logout: vi.fn(), role: vi.fn(), load: vi.fn(),
  update: vi.fn(), eq: vi.fn(), select: vi.fn(),
}));
vi.mock("@/lib/cloudProfiles", () => ({ loadAllCloudProfiles: mocks.load }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  auth: { getSession: mocks.getSession, signInWithPassword: mocks.login, signOut: mocks.logout,
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe: vi.fn() } } }) },
  rpc: mocks.role,
  from: () => ({ update: mocks.update }),
  channel: () => { const channel = { on: () => channel, subscribe: () => channel }; return channel; },
  removeChannel: vi.fn(),
} }));

const session = { user: { id: "cloud-admin", email: "admin@example.test" } };
const profiles = Array.from({ length: 15 }, (_, index) => ({
  id: `profile-${index}`, user_id: `user-${index}`, full_name: `Student ${index + 1}`,
  ssid: `SS-${String(index + 1).padStart(6, "0")}`, email: `student${index + 1}@example.test`,
  is_blocked: false, created_at: "2026-03-28T00:00:00Z", updated_at: "2026-03-28T00:00:00Z",
}));
beforeEach(() => {
  vi.clearAllMocks();
  mocks.getSession.mockResolvedValue({ data: { session }, error: null });
  mocks.role.mockResolvedValue({ data: true, error: null });
  mocks.load.mockResolvedValue({ profiles, total: 15 });
  mocks.update.mockReturnValue({ eq: mocks.eq });
  mocks.eq.mockReturnValue({ select: mocks.select });
  mocks.select.mockResolvedValue({ data: [{ user_id: "user-0" }], error: null });
});
afterEach(cleanup);
function openPanel() {
  const onCountChange = vi.fn();
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter><CloudUserManagement visible onCountChange={onCountChange} /></MemoryRouter>
  </QueryClientProvider>);
  return onCountChange;
}

describe("separate Cloud account management", () => {
  it("shows all 15 accounts and reports the exact total", async () => {
    const count = openPanel();
    expect(await screen.findByText("Showing 15 of 15 registered Cloud accounts")).toBeInTheDocument();
    expect(screen.getAllByRole("article")).toHaveLength(15);
    await waitFor(() => expect(count).toHaveBeenCalledWith(15));
    fireEvent.change(screen.getByLabelText("Search Cloud accounts"), { target: { value: "SS-000015" } });
    expect(await screen.findByText("Showing 1 of 15 registered Cloud accounts")).toBeInTheDocument();
    expect(screen.getByRole("article", { name: "Account SS-000015" })).toHaveTextContent("user-14");
  });
  it("does not fetch profiles for a non-admin Cloud session", async () => {
    mocks.role.mockResolvedValue({ data: false, error: null });
    openPanel();
    expect(await screen.findByRole("alert")).toHaveTextContent("does not have admin access");
    expect(mocks.load).not.toHaveBeenCalled();
  });
  it("offers a separate sign-in without fetching private profiles", async () => {
    mocks.getSession.mockResolvedValue({ data: { session: null }, error: null });
    mocks.login.mockResolvedValue({ error: new Error("Invalid credentials") });
    openPanel();
    fireEvent.change(await screen.findByLabelText("Cloud admin email"), { target: { value: "admin@example.test" } });
    fireEvent.change(screen.getByLabelText("Cloud admin password"), { target: { value: "test-only-password" } });
    fireEvent.click(screen.getByRole("button", { name: /^Sign in to Cloud accounts$/ }));
    expect(await screen.findByText("Cloud sign-in failed. Check your Cloud email and password.")).toBeInTheDocument();
    expect(mocks.load).not.toHaveBeenCalled();
  });
  it("updates only the selected Cloud account and refetches the list", async () => {
    openPanel();
    const article = await screen.findByRole("article", { name: "Account SS-000001" });
    fireEvent.click(article.querySelector("button")!);
    expect(await screen.findByText("Cloud account status updated.")).toBeInTheDocument();
    expect(mocks.update).toHaveBeenCalledWith({ is_blocked: true });
    expect(mocks.eq).toHaveBeenCalledWith("user_id", "user-0");
    await waitFor(() => expect(mocks.load).toHaveBeenCalledTimes(2));
  });
  it("reports failed reads instead of showing a false zero count", async () => {
    mocks.load.mockRejectedValue(new Error("Read denied"));
    const count = openPanel();
    expect(await screen.findByRole("alert")).toHaveTextContent("Unable to load the complete account list");
    expect(count).not.toHaveBeenCalledWith(0);
    expect(screen.queryByText("Showing 0 of 0 registered Cloud accounts")).not.toBeInTheDocument();
  });
});