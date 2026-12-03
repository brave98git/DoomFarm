import FarmHero from "../components/FarmHero";
import { Chart } from "../components/FinancialChart";
import React, { useState } from "react";
import { View, Pressable, useWindowDimensions } from "react-native";
import {
  Tractor,
  Users,
  CalendarDays,
  ArrowUpRight,
  ChevronRight,
  ChevronDown,
  IndianRupee,
  UserRoundPlus,
  Landmark,
  CalendarPlus,
  ShieldCheck,
  Plus,
} from "lucide-react-native";
import { T, C, card, row, Button, IconBox, Tag } from "../components/ui";
import { sum, ledger, currentStatus, available } from "@doomfarm/domain/finance";
import { dateKey, rupee, fmtDate } from "@doomfarm/domain/data";

function Heading({
  children,
  action,
}: {
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <View
      style={[
        row,
        { justifyContent: "space-between", gap: 8, flexWrap: "wrap" },
      ]}
    >
      <T size={19} bold style={{ letterSpacing: -0.5 }}>
        {children}
      </T>
      {action}
    </View>
  );
}

export default function Dashboard({
  data: d,
  go,
  edit,
  detail,
  name,
  role,
  signedIn,
}) {
  const { width } = useWindowDimensions();
  const wide = width >= 1050;
  const narrow = width < 700;
  const [n, setN] = useState(6);

  const isAdmin = role === "Administrator";
  const income = sum(
    ledger(d).filter((t) => t.type === "Income"),
    "amount",
  );
  const active = d.Bookings.filter((b) => currentStatus(b) === "Active").length;
  const availableCount = d.Equipment.filter((e) => available(d, e)).length;
  const pendingCount = d.Bookings.filter(
    (b) => currentStatus(b) === "Requested",
  ).length;

  const actions = (
    [
      [
        "Add farmer",
        "Register a farmer",
        UserRoundPlus,
        "#e8efdf",
        "#597441",
        () => edit("Farmers"),
      ],
      [
        "Add equipment",
        "Update your inventory",
        Tractor,
        "#f5ecd6",
        "#917037",
        () => edit("Equipment"),
      ],
      [
        "New booking",
        "Schedule a rental",
        CalendarPlus,
        "#e6eeee",
        "#517676",
        () => edit("Bookings"),
      ],
      [
        "Explore schemes",
        "Find farmer benefits",
        Landmark,
        "#f2e9df",
        "#956f4d",
        () => go("Government schemes"),
      ],
    ] as const
  ).filter((_, i) => i !== 1 || role !== "Farmer");

  return (
    <View style={{ gap: narrow ? 12 : 16, width: "100%", minWidth: 0 }}>
      <FarmHero
        name={name}
        signedIn={signedIn}
        onRent={() => go("Rental marketplace")}
      />

      {isAdmin && (
        <View
          style={[
            card,
            {
              padding: narrow ? 14 : 18,
              backgroundColor: "#eef4e6",
              borderColor: "#c5d8b4",
              gap: 10,
            },
          ]}
        >
          <View
            style={[
              row,
              { justifyContent: "space-between", flexWrap: "wrap", gap: 10 },
            ]}
          >
            <View style={[row, { gap: 10, flex: 1, minWidth: 200 }]}>
              <IconBox icon={ShieldCheck} bg="#d7e6c4" fg={C.green} size={38} />
              <View style={{ flex: 1, gap: 2 }}>
                <T bold size={15}>
                  Administrator workspace
                </T>
                <T size={12} color={C.muted}>
                  {`${pendingCount} pending booking requests · ${d["Government schemes"].length} verified schemes`}
                </T>
              </View>
            </View>
            <View style={[row, { gap: 8, flexWrap: "wrap" }]}>
              <Button
                small
                primary
                icon={ShieldCheck}
                label="Admin panel"
                onPress={() => go("Admin panel")}
              />
              <Button
                small
                icon={Plus}
                label="Add scheme"
                onPress={() => edit("Government schemes")}
              />
            </View>
          </View>
        </View>
      )}

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: narrow ? 10 : 12 }}>
        {(
          [
            [
              "Total farmers",
              d.Farmers.length,
              Users,
              "#e8efdf",
              "#52743c",
              "Registered farmers",
              "Farmers",
            ],
            [
              "Total equipment",
              d.Equipment.length,
              Tractor,
              "#f6edda",
              "#967139",
              availableCount + " available to rent",
              role === "Farmer" ? "Rental marketplace" : "Equipment",
            ],
            [
              "Active bookings",
              active,
              CalendarDays,
              "#e6eeee",
              "#4f7676",
              "Ongoing rentals",
              "Bookings",
            ],
            [
              "Total revenue",
              rupee(income),
              IndianRupee,
              "#e9efdf",
              "#637d43",
              "Recorded income",
              "Reports",
            ],
          ] as const
        ).map(([label, value, I, bg, fg, sub, targetPage]) => (
          <Pressable
            key={label}
            onPress={() => go(targetPage)}
            style={[
              card,
              {
                padding: narrow ? 12 : 16,
                flexGrow: 1,
                flexBasis: narrow ? "45%" : 0,
                minWidth: narrow ? 136 : 0,
                gap: 6,
              },
            ]}
          >
            <View style={[row, { justifyContent: "space-between" }]}>
              <IconBox icon={I} bg={bg} fg={fg} size={34} />
              <ArrowUpRight size={14} color="#9da699" />
            </View>
            <T size={12} color={C.muted} bold>
              {label}
            </T>
            <T size={narrow ? 22 : 28} bold style={{ letterSpacing: -0.8 }}>
              {String(value)}
            </T>
            <T size={11} color={C.muted}>
              {sub}
            </T>
          </Pressable>
        ))}
      </View>

      <View style={{ flexDirection: wide ? "row" : "column", gap: 16 }}>
        <View
          style={[
            card,
            {
              flex: wide ? 1.65 : undefined,
              width: wide ? undefined : "100%",
              minWidth: 0,
              overflow: "hidden",
              padding: narrow ? 14 : 20,
              gap: 14,
            },
          ]}
        >
          <Heading
            action={
              <Button
                small
                label={n + " months"}
                icon={ChevronDown}
                onPress={() => setN(n === 6 ? 3 : 6)}
              />
            }
          >
            Financial overview
          </Heading>
          <View style={[row, { gap: 16 }]}>
            {[
              ["Income", "#337d58"],
              ["Expenses", "#ca8d2c"],
            ].map(([label, color]) => (
              <View key={label} style={[row, { gap: 6 }]}>
                <View
                  style={{
                    height: 8,
                    width: 8,
                    borderRadius: 4,
                    backgroundColor: color,
                  }}
                />
                <T color={C.muted} size={12}>
                  {label}
                </T>
              </View>
            ))}
          </View>
          <Chart data={d} n={n} />
        </View>

        <View
          style={[
            card,
            {
              flex: wide ? 1 : undefined,
              width: wide ? undefined : "100%",
              minWidth: 0,
              padding: narrow ? 14 : 20,
              gap: 8,
            },
          ]}
        >
          <Heading>Quick actions</Heading>
          {actions.map(([label, sub, I, bg, fg, fn]) => (
            <Pressable
              key={label}
              onPress={fn}
              style={({ pressed: hovered }) => [
                row,
                {
                  gap: 12,
                  paddingVertical: 8,
                  paddingHorizontal: 6,
                  borderRadius: 10,
                  backgroundColor: hovered ? C.bg : "transparent",
                },
              ]}
            >
              <IconBox icon={I} bg={bg} fg={fg} />
              <View style={{ flex: 1, gap: 2 }}>
                <T bold size={13}>
                  {label}
                </T>
                <T size={11} color={C.muted}>
                  {sub}
                </T>
              </View>
              <ChevronRight size={16} color="#929d8d" />
            </Pressable>
          ))}
        </View>
      </View>

      <View style={[card, { padding: narrow ? 14 : 20, gap: 12 }]}>
        <Heading
          action={
            <Button
              small
              label="View all"
              icon={ArrowUpRight}
              onPress={() => go("Bookings")}
            />
          }
        >
          Recent bookings
        </Heading>
        {d.Bookings.slice(0, 4).map((b) => {
          const st = currentStatus(b);
          const tone =
            st === "Overdue" || st === "Cancelled"
              ? "red"
              : st === "Requested"
                ? "gold"
                : "green";
          return (
            <Pressable
              onPress={() => detail("Bookings", b)}
              key={b.id}
              style={[
                row,
                {
                  gap: 12,
                  paddingVertical: 10,
                  borderTopWidth: 1,
                  borderColor: C.line,
                },
              ]}
            >
              <IconBox icon={Tractor} size={36} />
              <View style={{ flex: 1, gap: 3 }}>
                <T bold>{b.name}</T>
                <T size={12} color={C.muted}>
                  {b.customer +
                    (narrow ? " · " + fmtDate(b.start) + "–" + fmtDate(b.end) : "")}
                </T>
              </View>
              {!narrow && (
                <T color={C.muted} size={12}>
                  {fmtDate(b.start) + " – " + fmtDate(b.end)}
                </T>
              )}
              <Tag tone={tone}>{st}</Tag>
            </Pressable>
          );
        })}
        {!d.Bookings.length && <T color={C.muted}>No bookings yet</T>}
      </View>

      <View style={[card, { padding: narrow ? 14 : 18, gap: 12 }]}>
        <Heading>Workspace totals</Heading>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 14 }}>
          {[
            ["Available rentals", availableCount],
            [
              "Expenses",
              rupee(
                sum(
                  ledger(d).filter((t) => t.type === "Expense"),
                  "amount",
                ),
              ),
            ],
            [
              "Overdue payments",
              rupee(
                d.Bookings.filter(
                  (b) => b.end < dateKey() && b.status !== "Cancelled",
                ).reduce((s, b) => s + Math.max(0, b.total - b.paid), 0),
              ),
            ],
            [
              "Scheme applications",
              d.Applications.filter((a) =>
                ["Submitted", "Approved", "Rejected"].includes(a.status),
              ).length,
            ],
          ].map(([label, value]) => (
            <View
              key={label}
              style={{
                minWidth: 120,
                flex: 1,
                flexBasis: narrow ? "44%" : undefined,
                gap: 4,
              }}
            >
              <T size={12} color={C.muted}>
                {label}
              </T>
              <T size={20} bold>
                {String(value)}
              </T>
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}
