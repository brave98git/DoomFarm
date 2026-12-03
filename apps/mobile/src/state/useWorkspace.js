import { useEffect, useRef, useState } from "react";
import { AppState, Platform, useWindowDimensions } from "react-native";
import {
  getSessionUser,
  readWorkspace,
  saveRecord,
  deleteRecord,
  signInWithPhonePassword,
  registerWithPhonePassword,
  signOutSession,
  updateUserProfile,
  getAuditLog,
  listUsersForAdmin,
  adminUpdateUserRole,
  markAllNotificationsRead,
  clearReadNotifications,
  syncAndBuildWorkspace,
  getSyncStatus,
  subscribeSync,
} from "../services/backend";
import { emptyData } from "@doomfarm/domain/data";

/** @type {import("@doomfarm/domain/types").Profile} */
const defaultProfile = {
  name: "Farmer",
  role: "Farmer",
  language: 0,
  sms: false,
  whatsapp: false,
};

export function useWorkspace() {
  const { width, height } = useWindowDimensions();
  const desktop = width >= 880;
  const compact = width < 640;

  const [page, P] = useState(
    /** @type {import("@doomfarm/domain/types").Route} */ ("Login"),
  );
  const [drawer, D] = useState(false);
  const [modal, M] = useState(
    /** @type {{type:"edit"|"detail",kind:import("@doomfarm/domain/types").RecordKind,initial?:any,r?:any}|null} */ (
      null
    ),
  );
  const [langs, L] = useState(false);
  const [lang, Lang] = useState(0);
  const [message, Msg] = useState("");
  const [user, U] = useState(
    /** @type {import("@doomfarm/domain/types").Profile|null} */ (null),
  );
  const [profile, Prof] = useState(
    /** @type {import("@doomfarm/domain/types").Profile} */ (defaultProfile),
  );
  const [ready, R] = useState(false);
  const [state, State] = useState({ data: emptyData(), queue: [] });
  const [audit, Audit] = useState(
    /** @type {import("@doomfarm/domain/types").AuditEntry[]} */ ([]),
  );
  const [users, Users] = useState(
    /** @type {import("@doomfarm/domain/types").Profile[]} */ ([]),
  );
  const [syncStatus, setSyncStatus] = useState(
    /** @type {import("@doomfarm/domain/types").SyncStatus} */ (() =>
      getSyncStatus()),
  );

  const uid = user?.id || "";
  const signedIn = Boolean(user?.id);
  const role = profile.role || "Farmer";
  const d = state.data;

  const ref = useRef(state);
  const account = useRef(uid);
  const roleRef = useRef(role);
  const syncingRef = useRef(false);
  const serial = useRef(Promise.resolve());
  const messageTimer = useRef(null);
  const scroll = useRef(null);

  account.current = uid;
  roleRef.current = role;

  function notify(m) {
    Msg(m);
    if (messageTimer.current) clearTimeout(messageTimer.current);
    messageTimer.current = setTimeout(() => Msg(""), 5000);
  }

  function go(p) {
    const requested = p === "Sign in" ? "Login" : p;
    if (!account.current && requested !== "Login" && requested !== "Register") {
      P("Login");
      D(false);
      M(null);
      L(false);
      return;
    }
    P(requested);
    D(false);
    M(null);
    L(false);
    scroll.current?.scrollTo({ y: 0, animated: false });
  }

  function setState(s) {
    ref.current = s;
    State(s);
  }

  function job(fn) {
    const task = serial.current.catch(() => {}).then(fn);
    serial.current = task.then(
      () => {},
      () => {},
    );
    return task;
  }

  async function loadAccountState(activeUser) {
    if (!activeUser?.id) {
      setState({ data: emptyData(), queue: [] });
      Prof(defaultProfile);
      Audit([]);
      Users([]);
      return;
    }
    const workspace = await readWorkspace(activeUser.id, activeUser.role);
    setState(workspace);
    Prof(activeUser);
    Lang(activeUser.language || 0);
    if (activeUser.role === "Administrator") {
      const [a, u] = await Promise.all([
        getAuditLog("Administrator"),
        listUsersForAdmin("Administrator"),
      ]);
      Audit(a);
      Users(u);
    } else {
      Audit([]);
      Users([]);
    }
  }

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const sessionUser = await getSessionUser();
        if (!mounted) return;
        U(sessionUser);
        account.current = sessionUser?.id || "";
        await loadAccountState(sessionUser);
        P(sessionUser ? "Dashboard" : "Login");
      } catch (e) {
        if (mounted) {
          P("Login");
          notify(e?.message || "Failed to load session.");
        }
      } finally {
        if (mounted) R(true);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!signedIn || page !== "Admin panel" || role !== "Administrator") return;
    let ok = true;
    Promise.all([getAuditLog(role), listUsersForAdmin(role)])
      .then(([a, u]) => {
        if (ok) {
          Audit(a);
          Users(u);
        }
      })
      .catch((e) => {
        if (ok) notify(e.message);
      });
    return () => {
      ok = false;
    };
  }, [page, uid, role, signedIn]);

  async function syncNow({
    force = true,
    pushLocal = true,
    silent = false,
  } = {}) {
    const activeUid = account.current;
    if (!activeUid) return null;
    if (syncingRef.current && !force) return null;
    syncingRef.current = true;
    try {
      const result = await syncAndBuildWorkspace(activeUid, roleRef.current, {
        pushLocal,
        force,
      });
      if (account.current !== activeUid) return null;
      setSyncStatus(result.status);
      if (result.changed || force) {
        setState({ data: result.data, queue: [] });
        if (result.profile) {
          U(result.profile);
          Prof(result.profile);
        }
        if ((result.profile?.role || roleRef.current) === "Administrator") {
          Audit(result.audit);
          Users(result.users);
        }
      }
      if (!silent) {
        notify(
          result.status.state === "synced"
            ? "Synced across devices"
            : "Saved locally (offline mode)",
        );
      }
      return result;
    } catch (e) {
      if (!silent) notify(e?.message || "Sync failed.");
      return null;
    } finally {
      syncingRef.current = false;
    }
  }

  useEffect(() => {
    const unsub = subscribeSync((type, nextStatus) => {
      setSyncStatus(nextStatus);
      if (type === "remote-update" && account.current) {
        readWorkspace(account.current, roleRef.current)
          .then((workspace) => {
            if (account.current) setState(workspace);
          })
          .catch(() => {});
      }
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!signedIn || !uid) return;
    const poll = setInterval(() => {
      syncNow({ force: false, pushLocal: false, silent: true });
    }, 3500);

    const onFocusOrOnline = () => {
      syncNow({ force: false, pushLocal: true, silent: true });
    };

    const appSub = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") onFocusOrOnline();
    });

    let cleanupWeb = () => {};
    if (Platform.OS === "web" && typeof window !== "undefined") {
      const onVisibility = () => {
        if (typeof document !== "undefined" && !document.hidden) {
          onFocusOrOnline();
        }
      };
      window.addEventListener("focus", onFocusOrOnline);
      window.addEventListener("online", onFocusOrOnline);
      if (typeof document !== "undefined") {
        document.addEventListener("visibilitychange", onVisibility);
      }
      cleanupWeb = () => {
        window.removeEventListener("focus", onFocusOrOnline);
        window.removeEventListener("online", onFocusOrOnline);
        if (typeof document !== "undefined") {
          document.removeEventListener("visibilitychange", onVisibility);
        }
      };
    }

    return () => {
      clearInterval(poll);
      appSub?.remove?.();
      cleanupWeb();
    };
  }, [signedIn, uid]);

  function edit(kind, initial = {}) {
    if (!signedIn) return;
    M({ type: "edit", kind, initial });
  }

  function detail(kind, r) {
    if (!signedIn) return;
    M({ type: "detail", kind, r });
  }

  async function refresh() {
    if (!signedIn) return;
    await job(async () => {
      await loadAccountState(user);
    });
  }

  async function save(kind, input) {
    if (!signedIn) throw Error("Please sign in first.");
    await job(async () => {
      if (account.current !== uid) {
        throw Error("Account changed. Reopen the record.");
      }
      const result = await saveRecord({
        uid,
        role,
        actorName: profile.name,
        kind,
        input,
      });
      setState({ data: result.data, queue: [] });
      if (role === "Administrator") {
        Audit(await getAuditLog(role));
      }
      notify("Saved");
    });
  }

  async function remove(kind, id) {
    if (!signedIn) throw Error("Please sign in first.");
    await job(async () => {
      if (account.current !== uid) {
        throw Error("Account changed. Reopen the record.");
      }
      const nextData = await deleteRecord({
        uid,
        role,
        actorName: profile.name,
        kind,
        id,
      });
      setState({ data: nextData, queue: [] });
      if (role === "Administrator") {
        Audit(await getAuditLog(role));
      }
      M(null);
      notify("Record deleted");
    });
  }

  async function signIn(phone, password) {
    const loggedIn = await signInWithPhonePassword(phone, password);
    U(loggedIn);
    account.current = loggedIn.id;
    await loadAccountState(loggedIn);
    P("Dashboard");
    D(false);
    M(null);
    L(false);
    notify("Signed in as " + loggedIn.name);
    return loggedIn;
  }

  async function register(payload) {
    const created = await registerWithPhonePassword(payload);
    U(created);
    account.current = created.id;
    await loadAccountState(created);
    P("Dashboard");
    D(false);
    M(null);
    L(false);
    notify("Account created");
    return created;
  }

  async function logout() {
    await serial.current.catch(() => {});
    await signOutSession();
    U(null);
    account.current = "";
    await loadAccountState(null);
    P("Login");
    D(false);
    M(null);
    L(false);
    notify("Signed out");
  }

  async function update(p) {
    if (!signedIn) {
      Lang(p.language || 0);
      return;
    }
    const updated = await updateUserProfile(uid, {
      ...profile,
      ...p,
    });
    U(updated);
    Prof(updated);
    Lang(updated.language || 0);
  }

  async function markAllRead() {
    if (!signedIn) return;
    const nextData = await markAllNotificationsRead(uid, role);
    setState({ data: nextData, queue: [] });
    notify("All notifications marked as read");
  }

  async function clearRead() {
    if (!signedIn) return;
    const nextData = await clearReadNotifications(uid, role);
    setState({ data: nextData, queue: [] });
    notify("Cleared read notifications");
  }

  async function changeUserRole(targetUserId, newRole) {
    const updatedUsers = await adminUpdateUserRole(role, targetUserId, newRole);
    Users(updatedUsers);
    Audit(await getAuditLog(role));
    notify("User role updated");
  }

  return {
    width,
    height,
    desktop,
    compact,
    page,
    drawer,
    D,
    modal,
    M,
    langs,
    L,
    lang,
    Lang,
    message,
    Msg,
    profile,
    ready,
    state,
    audit,
    users,
    syncStatus,
    syncNow,
    uid,
    signedIn,
    role,
    d,
    scroll,
    notify,
    go,
    refresh,
    edit,
    detail,
    save,
    remove,
    signIn,
    register,
    logout,
    update,
    markAllRead,
    clearRead,
    changeUserRole,
  };
}
