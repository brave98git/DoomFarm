import React from "react";
import { View, useWindowDimensions } from "react-native";
import { Plus, ShieldCheck, Users, Landmark, ClipboardList } from "lucide-react-native";
import { PageHeading } from "../components/PageHeading";
import { T, C, card, row, Button, Tag } from "../components/ui";
import { Choices } from "../components/Fields";
import { roles } from "@doomfarm/domain/data";
import type { WorkspaceController } from "../state/controller";
import type { Role } from "@doomfarm/domain/types";

export default function AdminPage({
  workspace,
}: {
  workspace: WorkspaceController;
}) {
  const { d, go, edit, audit, users, changeUserRole, notify } = workspace;
  const small = useWindowDimensions().width < 600;

  return (
    <View style={{ gap: 16 }}>
      <PageHeading
        title="Admin panel"
        icon={ShieldCheck}
        caption="Platform administration, user roles & audit trail"
      />

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
        {[
          ["Accounts", users.length],
          ["Farmers", d.Farmers.length],
          ["Equipment", d.Equipment.length],
          ["Bookings", d.Bookings.length],
          ["Schemes", d["Government schemes"].length],
        ].map(([label, count]) => (
          <View
            key={String(label)}
            style={[
              card,
              {
                padding: 14,
                minWidth: 110,
                flex: 1,
                flexBasis: small ? "44%" : undefined,
                gap: 4,
              },
            ]}
          >
            <T size={12} color={C.muted}>
              {label}
            </T>
            <T size={22} bold>
              {String(count)}
            </T>
          </View>
        ))}
      </View>

      <View style={[card, { padding: small ? 14 : 18, gap: 12 }]}>
        <View style={[row, { gap: 8 }]}>
          <Landmark size={18} color={C.green} />
          <T bold size={18}>
            Scheme administration
          </T>
        </View>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
          <Button
            icon={Plus}
            primary
            label="Add verified scheme"
            onPress={() => edit("Government schemes")}
          />
          <Button
            label="Review schemes"
            onPress={() => go("Government schemes")}
          />
        </View>
      </View>

      <View style={[card, { padding: small ? 14 : 18, gap: 12 }]}>
        <View style={[row, { gap: 8 }]}>
          <Users size={18} color={C.green} />
          <T bold size={18}>
            Registered users
          </T>
        </View>
        {users.map((u) => (
          <View
            key={u.id || u.phone}
            style={{
              paddingVertical: 10,
              borderTopWidth: 1,
              borderColor: C.line,
              gap: 8,
            }}
          >
            <View
              style={[
                row,
                { justifyContent: "space-between", flexWrap: "wrap", gap: 8 },
              ]}
            >
              <View>
                <T bold size={15}>
                  {u.name}
                </T>
                <T size={12} color={C.muted}>
                  {"+91 " + (u.phone || "—")}
                </T>
              </View>
              <Tag tone={u.role === "Administrator" ? "gold" : "green"}>
                {u.role}
              </Tag>
            </View>
            {u.role !== "Administrator" && u.id && (
              <Choices
                items={roles.slice(0, 3)}
                value={u.role}
                onChange={(nextRole) =>
                  changeUserRole(u.id!, nextRole as Role).catch((e) =>
                    notify(e.message),
                  )
                }
              />
            )}
          </View>
        ))}
      </View>

      <View style={[card, { padding: small ? 14 : 18, gap: 10 }]}>
        <View style={[row, { gap: 8 }]}>
          <ClipboardList size={18} color={C.green} />
          <T bold size={18}>
            Audit log
          </T>
        </View>
        {!audit.length && <T color={C.muted}>No changes recorded yet</T>}
        {audit.map((a, i) => (
          <View
            key={i}
            style={{
              paddingVertical: 8,
              borderTopWidth: i === 0 ? 0 : 1,
              borderColor: C.line,
              gap: 2,
            }}
          >
            <View
              style={[
                row,
                { justifyContent: "space-between", flexWrap: "wrap", gap: 6 },
              ]}
            >
              <T bold size={13}>
                {a.action + " · " + a.kind}
              </T>
              <T size={11} color={C.muted}>
                {new Date(a.created_at).toLocaleString()}
              </T>
            </View>
            <T size={12} color={C.muted}>
              {(a.recordName ? a.recordName + " · " : "") +
                "by " +
                (a.actorName || "User")}
            </T>
          </View>
        ))}
      </View>
    </View>
  );
}
