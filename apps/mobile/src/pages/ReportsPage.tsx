import { PageHeading } from "../components/PageHeading";
import React, { useState } from "react";
import { View, useWindowDimensions } from "react-native";
import { Download, FileBarChart } from "lucide-react-native";
import { T, C, Button, card, row } from "../components/ui";
import { Choices } from "../components/Fields";
import { available, sum, ledger } from "@doomfarm/domain/finance";
import { dateKey, rupee } from "@doomfarm/domain/data";
import { download } from "../services/export";
import { Chart } from "../components/FinancialChart";

export function Reports({ d, go, notify }) {
  const narrow = useWindowDimensions().width < 600;
  const [period, P] = useState("This month");
  const [offset, O] = useState(0);

  const m = new Date();
  m.setDate(1);
  if (period === "This month") m.setMonth(m.getMonth() + offset);
  else m.setFullYear(m.getFullYear() + offset);

  const prefix = dateKey(m).slice(0, period === "This month" ? 7 : 4);
  const items = ledger(d).filter((x) => x.date?.startsWith(prefix));
  const bs = d.Bookings.filter(
    (b) => b.start?.startsWith(prefix) && b.status !== "Cancelled",
  );
  const revenue = sum(
    items.filter((t) => t.type === "Income"),
    "amount",
  );
  const expense = sum(
    items.filter((t) => t.type === "Expense"),
    "amount",
  );

  const metrics = [
    ["Income", rupee(revenue)],
    ["Expenses", rupee(expense)],
    ["Net balance", rupee(revenue - expense)],
    [
      "Rental revenue",
      rupee(
        sum(
          items.filter((t) => t.rental && t.type === "Income"),
          "amount",
        ),
      ),
    ],
    ["Available rentals", d.Equipment.filter((e) => available(d, e)).length],
    [
      "Equipment utilized",
      new Set(
        bs
          .filter((b) => ["Active", "Completed", "Overdue"].includes(b.status))
          .map((b) => b.equipment),
      ).size +
        " / " +
        d.Equipment.length,
    ],
    [
      "Overdue payments",
      rupee(
        sum(
          d.Bookings.filter(
            (b) => b.end < dateKey() && b.status !== "Cancelled",
          ).map((b) => ({ v: Math.max(0, b.total - b.paid) })),
          "v",
        ),
      ),
    ],
    [
      "Scheme applications",
      d.Applications.filter((a) =>
        ["Submitted", "Approved", "Rejected"].includes(a.status),
      ).length,
    ],
  ];

  return (
    <View style={{ gap: 16, width: "100%", minWidth: 0 }}>
      <PageHeading icon={FileBarChart} title="Reports" caption={prefix} />

      <View style={[card, { padding: narrow ? 14 : 18, gap: 14 }]}>
        <Choices
          items={["This month", "This year"]}
          value={period}
          onChange={(p) => {
            P(p);
            O(0);
          }}
        />
        <View
          style={[
            row,
            { gap: 10, justifyContent: "space-between", flexWrap: "wrap" },
          ]}
        >
          <Button small label="Previous" onPress={() => O(offset - 1)} />
          <T bold size={16}>
            {prefix}
          </T>
          <Button small label="Next" onPress={() => O(offset + 1)} />
        </View>
        <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
          {["csv", "pdf"].map((f) => (
            <Button
              key={f}
              small={narrow}
              icon={Download}
              label={"Export " + f.toUpperCase()}
              onPress={() =>
                download(
                  "Farm report " + prefix,
                  metrics.map(([metric, value]) => ({
                    metric,
                    value,
                    period: prefix,
                  })),
                  f,
                ).catch((e) => notify(e.message))
              }
            />
          ))}
          <Button
            small={narrow}
            label="Transactions"
            onPress={() => go("Transactions")}
          />
        </View>
      </View>

      <View style={[card, { padding: narrow ? 14 : 18, gap: 10 }]}>
        {metrics.map(([l, v]) => (
          <View
            style={[
              row,
              {
                justifyContent: "space-between",
                gap: 8,
                paddingVertical: 6,
                borderBottomWidth: 1,
                borderColor: C.line,
              },
            ]}
            key={l}
          >
            <T color={C.muted} style={{ flex: 1 }}>
              {l}
            </T>
            <T bold>{String(v)}</T>
          </View>
        ))}
      </View>

      <View
        style={[
          card,
          {
            padding: narrow ? 14 : 18,
            gap: 14,
            width: "100%",
            minWidth: 0,
            overflow: "hidden",
          },
        ]}
      >
        <T size={19} bold>
          Financial overview
        </T>
        <Chart data={d} />
      </View>
    </View>
  );
}
