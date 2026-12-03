import React, { useState } from "react";
import { View, Pressable } from "react-native";
import { Bell, CheckCircle2, CheckCheck, Trash2 } from "lucide-react-native";
import { PageHeading } from "../components/PageHeading";
import { Choices } from "../components/Fields";
import { T, C, card, row, Button, IconBox, Tag } from "../components/ui";
import { dateKey, shiftDay } from "@doomfarm/domain/data";
import type { RecordKind } from "@doomfarm/domain/types";
import type { WorkspaceController } from "../state/controller";

function getCategory(n: {
  category?: string;
  name?: string;
  details?: string;
  scheme?: unknown;
}) {
  if (n.category) return n.category;
  const s = `${n.name || ""} ${n.details || ""}`.toLowerCase();
  if (
    n.scheme ||
    s.includes("scheme") ||
    s.includes("kisan") ||
    s.includes("subsidy") ||
    s.includes("application")
  ) {
    return "Schemes";
  }
  if (s.includes("booking") || s.includes("rental") || s.includes("overdue")) {
    return "Rentals";
  }
  return "Records";
}

function formatWhen(date?: string, timestamp?: string) {
  if (!timestamp) return date || "";
  try {
    const dt = new Date(timestamp);
    if (Number.isNaN(dt.getTime())) return date || "";
    const time = dt.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
    return date ? `${date} · ${time}` : time;
  } catch {
    return date || "";
  }
}

export default function NotificationsPage({
  workspace,
}: {
  workspace: WorkspaceController;
}) {
  const { d, uid, notify, save, remove, detail, markAllRead, clearRead } =
    workspace;
  const [filter, setFilter] = useState("All");

  const deadlineAlerts = d["Government schemes"]
    .filter(
      (s) =>
        s.deadline && s.deadline >= dateKey() && s.deadline <= shiftDay(7),
    )
    .map((s) => ({
      id: "deadline-" + s.id,
      name: s.name,
      details: "Application deadline · " + s.deadline,
      category: "Schemes",
      date: s.verified,
      scheme: s,
      read: false,
      _owner: uid,
    }));

  const allItems = [...d.Notifications, ...deadlineAlerts];
  const items = allItems.filter((n) => {
    if (filter === "Unread") return !n.read;
    if (filter === "All") return true;
    return getCategory(n) === filter;
  });
  const hasUnread = d.Notifications.some((n) => !n.read);
  const hasRead = d.Notifications.some((n) => n.read);

  return (
    <View style={{ gap: 14 }}>
      <PageHeading
        title="Notifications"
        icon={Bell}
        action={
          <View style={[row, { gap: 8, flexWrap: "wrap" }]}>
            {hasUnread && (
              <Button
                small
                icon={CheckCheck}
                label="Mark all read"
                onPress={() => markAllRead().catch((e) => notify(e.message))}
              />
            )}
            {hasRead && (
              <Button
                small
                icon={Trash2}
                label="Clear read"
                onPress={() => clearRead().catch((e) => notify(e.message))}
              />
            )}
          </View>
        }
      />

      <Choices
        items={["All", "Unread", "Rentals", "Records", "Schemes"]}
        value={filter}
        onChange={setFilter}
      />

      {items.map((n: any) => {
        const category = getCategory(n);
        const linked =
          !n.scheme && n.recordKind && n.recordId
            ? d[n.recordKind as RecordKind]?.find((r) => r.id === n.recordId)
            : null;
        return (
          <Pressable
            key={n.id}
            style={[
              card,
              row,
              {
                padding: 16,
                gap: 12,
                backgroundColor: n.read ? "#fafbf7" : C.paper,
              },
            ]}
            onPress={() =>
              n.scheme
                ? detail("Government schemes", n.scheme)
                : !n.read
                  ? save("Notifications", { ...n, read: true }).catch((e) =>
                      notify(e.message),
                    )
                  : linked
                    ? detail(n.recordKind as RecordKind, linked)
                    : detail("Notifications", n)
            }
          >
            <IconBox
              icon={Bell}
              bg={n.read ? "#eef1ea" : C.sage}
              fg={n.read ? C.muted : C.green}
            />
            <View style={{ flex: 1, gap: 4 }}>
              <View style={[row, { gap: 6, flexWrap: "wrap" }]}>
                {!n.read && (
                  <View
                    style={{
                      width: 7,
                      height: 7,
                      borderRadius: 4,
                      backgroundColor: "#b87f1e",
                    }}
                  />
                )}
                <T bold={!n.read}>{n.name}</T>
                <Tag tone={category === "Schemes" ? "gold" : "green"}>
                  {category}
                </Tag>
              </View>
              <T size={13} color={C.muted}>
                {n.details}
              </T>
              <T size={11} color={C.muted}>
                {formatWhen(n.date, n.timestamp)}
              </T>
            </View>
            {n.read ? (
              <View style={[row, { gap: 8 }]}>
                <CheckCircle2 color={C.green} size={17} />
                {!n.scheme && (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Delete notification"
                    onPress={(e) => {
                      e?.stopPropagation?.();
                      remove("Notifications", n.id).catch((err) =>
                        notify(err.message),
                      );
                    }}
                    style={{ padding: 6 }}
                  >
                    <Trash2 size={16} color="#9a3a2d" />
                  </Pressable>
                )}
              </View>
            ) : null}
          </Pressable>
        );
      })}

      {!items.length && (
        <View style={[card, { padding: 20 }]}>
          <T color={C.muted}>No recent notifications</T>
        </View>
      )}
    </View>
  );
}
