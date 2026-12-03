import React from "react";
import { View, Pressable, ScrollView, Platform, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  LayoutDashboard,
  UsersRound,
  Sprout,
  Tractor,
  Store,
  CalendarDays,
  Landmark,
  ChartNoAxesCombined,
  Bell,
  ShieldCheck,
  LifeBuoy,
  LogOut,
  ChevronRight,
  UserRound,
  X,
  type LucideIcon,
} from "lucide-react-native";
import { C, T, row } from "../components/ui";
import { Brand } from "../components/BrandLogo";
import type { WorkspaceController } from "../state/controller";
import type { Route } from "@doomfarm/domain/types";

export { Brand };

const groups: [string, [Route, LucideIcon][]][] = [
  [
    "Workspace",
    [
      ["Dashboard", LayoutDashboard],
      ["Farmers", UsersRound],
      ["Farm & crops", Sprout],
      ["Equipment", Tractor],
    ],
  ],
  [
    "Management",
    [
      ["Rental marketplace", Store],
      ["Bookings", CalendarDays],
      ["Government schemes", Landmark],
    ],
  ],
  [
    "Insights",
    [
      ["Reports", ChartNoAxesCombined],
      ["Transactions", ChartNoAxesCombined],
      ["Notifications", Bell],
      ["Admin panel", ShieldCheck],
    ],
  ],
];

export function Sidebar({
  workspace: w,
  onClose,
}: {
  workspace: WorkspaceController;
  onClose?: () => void;
}) {
  const unread = w.d.Notifications.filter((n) => !n.read).length;
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const drawerWidth = Math.min(Math.max(width - 52, 268), 344);

  function link(
    route: Route,
    Icon: LucideIcon,
    label: string = route,
    onPressOverride?: () => void,
  ) {
    const active = route === w.page && !onPressOverride;
    return (
      <Pressable
        key={label}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ selected: active }}
        onPress={onPressOverride || (() => w.go(route))}
        style={({ pressed }) => [
          row,
          {
            minHeight: 39,
            paddingHorizontal: 11,
            gap: 11,
            borderRadius: 10,
            backgroundColor: active
              ? "#d7eaa9"
              : pressed
                ? "#31563e"
                : "transparent",
          },
        ]}
      >
        <Icon
          size={17}
          strokeWidth={1.7}
          color={active ? "#193923" : "#c1d4c4"}
        />
        <T
          size={13.5}
          bold={active}
          color={active ? "#193923" : "#edf3e9"}
          style={{ flex: 1 }}
        >
          {label}
        </T>
        {route === "Notifications" && unread > 0 && (
          <View
            style={{
              backgroundColor: active ? "#214530" : "#d7eaa9",
              paddingHorizontal: 6,
              paddingVertical: 1,
              borderRadius: 8,
            }}
          >
            <T size={10} bold color={active ? "#fff" : "#193923"}>
              {String(unread)}
            </T>
          </View>
        )}
      </Pressable>
    );
  }

  return (
    <View
      style={{
        flex: 1,
        width: onClose ? drawerWidth : "100%",
        paddingTop: insets.top + 10,
        paddingBottom: insets.bottom + 8,
        paddingHorizontal: 12,
        backgroundColor: "#183d2d",
      }}
    >
      <View
        style={[
          row,
          {
            justifyContent: "space-between",
            paddingHorizontal: 8,
            paddingVertical: 4,
            marginBottom: 12,
          },
        ]}
      >
        <Brand dark compact={Boolean(onClose)} />
        {onClose && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close navigation"
            onPress={onClose}
            style={({ pressed }) => ({
              width: 34,
              height: 34,
              borderRadius: 17,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: pressed ? "#31563e" : "#254e3a",
            })}
          >
            <X size={18} color="#edf3e9" />
          </Pressable>
        )}
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        {...(Platform.OS === "web" ? { dataSet: { noscrollbar: "true" } } : {})}
        contentContainerStyle={{ gap: 12, paddingBottom: 20 }}
      >
        {groups.map(([group, links]) => (
          <View key={group} style={{ gap: 2 }}>
            <T
              size={10}
              color="#aec1a9"
              bold
              style={{
                paddingHorizontal: 11,
                marginBottom: 3,
                letterSpacing: 1.4,
                textTransform: "uppercase",
              }}
            >
              {group}
            </T>
            {links
              .filter(
                ([route]) =>
                  route !== "Admin panel" || w.role === "Administrator",
              )
              .map(([route, Icon]) => link(route, Icon))}
          </View>
        ))}
      </ScrollView>

      <View
        style={{
          borderTopWidth: 1,
          borderColor: "#41614b",
          marginTop: 8,
          paddingTop: 8,
          gap: 4,
          paddingBottom: 6,
        }}
      >
        {link("Login", LogOut, "Sign out", () => w.logout())}
        {link("Help & support", LifeBuoy)}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="User profile"
          onPress={() => w.go("Profile")}
          style={[row, { gap: 10, padding: 8, marginTop: 2 }]}
        >
          <View
            style={{
              height: 34,
              width: 34,
              borderRadius: 17,
              backgroundColor: "#e4c780",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <T bold color="#183d2d" size={13}>
              {w.profile.name
                .split(" ")
                .filter(Boolean)
                .slice(0, 2)
                .map((x) => x[0])
                .join("")}
            </T>
          </View>
          <View style={{ flex: 1 }}>
            <T size={13.5} color="white" bold numberOfLines={1}>
              {w.profile.name}
            </T>
            <T size={11.5} color="#c0d0be" numberOfLines={1}>
              {w.role}
            </T>
          </View>
          <ChevronRight size={15} color="#c0d0be" />
        </Pressable>
      </View>
    </View>
  );
}

export function MobileTabs({ workspace: w }: { workspace: WorkspaceController }) {
  const links: [Route, LucideIcon, string][] = [
    ["Dashboard", LayoutDashboard, "Dashboard"],
    ["Farmers", UsersRound, "Farmers"],
    ["Rental marketplace", Store, "Rentals"],
    ["Bookings", CalendarDays, "Bookings"],
    ["Profile", UserRound, "Profile"],
  ];
  return (
    <View
      style={[
        row,
        {
          backgroundColor: "#fff",
          borderTopWidth: 1,
          borderColor: C.line,
          paddingVertical: 4,
          paddingHorizontal: 4,
          gap: 2,
        },
      ]}
    >
      {links.map(([route, Icon, label]) => {
        const active = route === w.page;
        return (
          <Pressable
            key={route}
            accessibilityRole="button"
            accessibilityLabel={route}
            accessibilityState={{ selected: active }}
            onPress={() => w.go(route)}
            style={[
              {
                flex: 1,
                minHeight: 43,
                alignItems: "center",
                justifyContent: "center",
                gap: 2,
                borderRadius: 10,
                paddingHorizontal: 2,
                backgroundColor: active ? "#eef4e6" : "transparent",
              },
              Platform.OS === "web" ? ({ outlineStyle: "none" } as any) : null,
            ]}
          >
            <Icon
              size={17}
              color={active ? C.green : C.muted}
              strokeWidth={active ? 2.4 : 1.7}
            />
            <T
              size={10}
              bold={active}
              color={active ? C.green : C.muted}
              numberOfLines={1}
            >
              {label}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}
