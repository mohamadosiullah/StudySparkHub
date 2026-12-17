import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Session } from "@supabase/supabase-js";
import { useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { loadAllCloudProfiles } from "@/lib/cloudProfiles";
import { Button } from "@/components/ui/button";

export default function CloudUserManagement({ visible, onCountChange }: {
  visible: boolean; onCountChange: (count: number | null) => void;
}) {
  const queryClient = useQueryClient();
  const [session, setSession] = useState<Session | null>(null);
  const [sessionReady, setSessionReady] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [feedback, setFeedback] = useState("");
  const [params, setParams] = useSearchParams();
  const search = params.get("accountSearch") || "";
  const sort = params.get("accountSort") || "newest";
  const setParam = (key: string, value: string) => setParams(previous => {
    const next = new URLSearchParams(previous);
    if (value) next.set(key, value); else next.delete(key);
    return next;
  }, { replace: true });

  useEffect(() => {
    let active = true;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, next) => {
      if (active) { setSession(next); setSessionReady(true); }
    });
    supabase.auth.getSession().then(({ data, error }) => {
      if (active) {
        if (error) setFeedback("Unable to check your Cloud session. Please sign in again.");
        setSession(data.session); setSessionReady(true);
      }
    });
    return () => { active = false; subscription.unsubscribe(); };
  }, []);

  const admin = useQuery({
    queryKey: ["cloud-admin-role", session?.user.id], enabled: !!session,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("has_role", { _user_id: session!.user.id, _role: "admin" });
      if (error) throw error;
      return data === true;
    }, retry: false,
  });
  const key = ["cloud-admin-profiles", session?.user.id];
  const accounts = useQuery({ queryKey: key, queryFn: loadAllCloudProfiles,
    enabled: !!session && admin.data === true, retry: false, refetchInterval: 30000 });
  useEffect(() => {
    onCountChange(session && admin.data === true && !accounts.isError ? accounts.data?.total ?? null : null);
  }, [session, admin.data, accounts.data, accounts.isError, onCountChange]);

  useEffect(() => {
    if (!session || admin.data !== true) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const refresh = () => {
      clearTimeout(timer);
      timer = setTimeout(() => queryClient.invalidateQueries({ queryKey: ["cloud-admin-profiles", session.user.id] }), 200);
    };
    const channel = supabase.channel(`cloud-admin-profiles-${session.user.id}-${crypto.randomUUID()}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "profiles" }, refresh)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "profiles" }, refresh)
      .subscribe(status => { if (status === "SUBSCRIBED") refresh(); });
    return () => { clearTimeout(timer); supabase.removeChannel(channel); };
  }, [session?.user.id, admin.data, queryClient]);

  const login = useMutation({ mutationFn: async () => {
    const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) throw error;
    setSession(data.session); setPassword(""); setFeedback("");
  }, onError: () => setFeedback("Cloud sign-in failed. Check your Cloud email and password.") });
  const logout = useMutation({ mutationFn: async () => {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    setSession(null); setFeedback("");
    queryClient.removeQueries({ queryKey: ["cloud-admin-profiles"] });
    queryClient.removeQueries({ queryKey: ["cloud-admin-role"] });
  }, onError: () => setFeedback("Unable to sign out of Cloud. Please try again.") });
  const block = useMutation({ mutationFn: async ({ userId, blocked }: { userId: string; blocked: boolean }) => {
    const { data, error } = await supabase.from("profiles").update({ is_blocked: blocked })
      .eq("user_id", userId).select("user_id");
    if (error) throw error;
    if (data?.length !== 1) throw new Error("The account was not updated.");
  }, onSuccess: () => { setFeedback("Cloud account status updated."); queryClient.invalidateQueries({ queryKey: key }); },
  onError: () => setFeedback("The account status could not be updated. Please refresh and try again.") });

  const list = (accounts.data?.profiles || []).filter(profile =>
    [profile.full_name, profile.email, profile.user_id, profile.ssid].some(value =>
      (value || "").toLowerCase().includes(search.toLowerCase().trim()))
  ).sort((a, b) => {
    if (sort === "az") return (a.full_name || "").localeCompare(b.full_name || "") || a.id.localeCompare(b.id);
    const difference = new Date(a.created_at || 0).getTime() - new Date(b.created_at || 0).getTime();
    return (sort === "oldest" ? difference : -difference) || a.id.localeCompare(b.id);
  });

  return <section hidden={!visible} className="space-y-4" aria-label="Cloud user management">
    <div className="rounded-2xl border border-border bg-card p-5">
      <h2 className="font-heading text-xl font-bold">Cloud User Management{accounts.data && admin.data === true && session && !accounts.isError ? ` (${accounts.data.total})` : ""}</h2>
      <p className="mt-2 text-sm text-muted-foreground">These are your Lovable Cloud accounts. Firebase sign-in and Firebase accounts remain unchanged. New Firebase registrations do not appear here.</p>
      {session && <div className="mt-3 flex items-center gap-3"><span className="text-sm">Cloud session: {session.user.email}</span><Button variant="outline" onClick={() => logout.mutate()} disabled={logout.isPending}>Sign out of Cloud</Button></div>}
    </div>
    {feedback && <p role="status" className="text-sm">{feedback}</p>}
    {!sessionReady ? <p role="status">Checking Cloud sign-in…</p> : !session ?
      <form className="max-w-lg space-y-4 rounded-2xl border border-border bg-card p-5" onSubmit={event => { event.preventDefault(); login.mutate(); }}>
        <h3 className="font-heading text-lg font-semibold">Separate Cloud admin sign-in</h3>
        <p className="text-sm text-muted-foreground">Use your existing Cloud admin account. This does not sign you out of Firebase.</p>
        <label className="block text-sm">Cloud admin email<input type="email" autoComplete="username" required value={email} onChange={event => setEmail(event.target.value)} className="mt-1 w-full rounded-lg border border-input bg-background p-2" /></label>
        <label className="block text-sm">Cloud admin password<input type="password" autoComplete="current-password" required value={password} onChange={event => setPassword(event.target.value)} className="mt-1 w-full rounded-lg border border-input bg-background p-2" /></label>
        <Button type="submit" disabled={login.isPending}>{login.isPending ? "Signing in…" : "Sign in to Cloud accounts"}</Button>
      </form> : admin.isPending ? <p role="status">Checking Cloud admin access…</p> : admin.isError ?
      <div role="alert">Unable to verify Cloud admin access. <Button variant="outline" onClick={() => admin.refetch()}>Retry admin check</Button></div> : !admin.data ?
      <p role="alert">This Cloud account does not have admin access. Sign out of Cloud and use your Cloud admin account.</p> :
      <>
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex-1 text-sm">Search Cloud accounts<input value={search} onChange={event => setParam("accountSearch", event.target.value)} placeholder="Name, email, user ID or SSID" className="mt-1 w-full rounded-lg border border-input bg-card p-2" /></label>
          <label className="text-sm">Sort accounts<select value={sort} onChange={event => setParam("accountSort", event.target.value)} className="ml-2 rounded-lg border border-input bg-card p-2"><option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="az">Name A–Z</option></select></label>
          <Button variant="outline" onClick={() => accounts.refetch()} disabled={accounts.isFetching}>Refresh Cloud accounts</Button>
        </div>
        {accounts.isPending ? <p role="status">Loading all Cloud accounts…</p> : accounts.isError ?
          <p role="alert">Unable to load the complete account list. Please refresh Cloud accounts.</p> :
          <><p className="text-sm text-muted-foreground">Showing {list.length} of {accounts.data.total} registered Cloud accounts</p>
          {list.length === 0 && <p>No matching Cloud accounts.</p>}
          <div className="space-y-3">{list.map(profile => <article key={profile.id} className="rounded-2xl border border-border bg-card p-5" aria-label={`Account ${profile.ssid}`}>
            <div className="flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-3">
              <h3 className="font-bold">{profile.full_name || "Name not provided"}</h3><span className="rounded-full bg-secondary px-3 py-1 font-mono text-xs">{profile.ssid}</span>
              <span className="text-xs">{profile.is_blocked ? "Blocked" : "Active"}</span>
            </div><Button variant="outline" disabled={block.isPending} onClick={() => block.mutate({ userId: profile.user_id, blocked: !profile.is_blocked })}>{profile.is_blocked ? "Unblock Cloud account" : "Block Cloud account"}</Button></div>
            <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
              <div><dt className="text-muted-foreground">Email address</dt><dd className="break-all">{profile.email || "Not provided"}</dd></div>
              <div><dt className="text-muted-foreground">User ID</dt><dd className="break-all font-mono text-xs">{profile.user_id} <button type="button" aria-label={`Copy user ID for ${profile.ssid}`} onClick={async () => { try { await navigator.clipboard.writeText(profile.user_id); setFeedback("User ID copied."); } catch { setFeedback("Copy unavailable. Select the user ID to copy it."); } }}>Copy</button></dd></div>
              <div><dt className="text-muted-foreground">Phone number</dt><dd>Not stored in Cloud profiles</dd></div>
              <div><dt className="text-muted-foreground">Registration date</dt><dd>{profile.created_at ? new Date(profile.created_at).toLocaleString() : "Not provided"}</dd></div>
              <div><dt className="text-muted-foreground">Profile record ID</dt><dd className="break-all font-mono text-xs">{profile.id}</dd></div>
              <div><dt className="text-muted-foreground">Last updated</dt><dd>{profile.updated_at ? new Date(profile.updated_at).toLocaleString() : "Not provided"}</dd></div>
              {profile.avatar_url && <div><dt className="text-muted-foreground">Profile photo URL</dt><dd className="break-all">{profile.avatar_url}</dd></div>}
            </dl>
            <p className="mt-3 text-xs text-muted-foreground">Cloud status changes apply only to this Cloud account, not its separate Firebase account.</p>
          </article>)}</div></>}
      </>}
  </section>;
}