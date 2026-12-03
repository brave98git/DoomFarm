import React from "react";
import { View } from "react-native";
import { CalendarDays } from "lucide-react-native";
import { T, C, row, IconBox, Tag } from "../components/ui";
import { RecordCollection } from "../components/RecordCollection";
import type { RecordActions } from "@doomfarm/domain/types";
import { rupee, fmtDate } from "@doomfarm/domain/data";
import { currentStatus } from "@doomfarm/domain/finance";

export default function BookingsPage(props: RecordActions) {
  return (
    <RecordCollection
      page="Bookings"
      tiles={false}
      {...props}
      renderRecord={(r) => {
        const st = currentStatus(r);
        const balance = Math.max(0, Number(r.total || 0) - Number(r.paid || 0));
        const tone =
          st === "Overdue" || st === "Cancelled"
            ? "red"
            : st === "Requested"
              ? "gold"
              : "green";
        return (
          <View style={{ gap: 10 }}>
            <View style={[row, { gap: 10 }]}>
              <IconBox icon={CalendarDays} bg="#e3ede9" />
              <View style={{ flex: 1, gap: 2, minWidth: 0 }}>
                <T size={16} bold>
                  {r.name}
                </T>
                <T color={C.muted} size={13}>
                  {r.customer}
                </T>
              </View>
              <Tag tone={tone}>{st}</Tag>
            </View>
            <View
              style={[
                row,
                {
                  justifyContent: "space-between",
                  flexWrap: "wrap",
                  gap: 6,
                  borderTopWidth: 1,
                  borderColor: C.line,
                  paddingTop: 8,
                },
              ]}
            >
              <T color={C.muted} size={13}>
                {fmtDate(r.start) + " – " + fmtDate(r.end)}
              </T>
              <View style={[row, { gap: 8 }]}>
                {balance > 0 && st !== "Cancelled" && (
                  <T size={12} color="#9a5343" bold>
                    {"Due " + rupee(balance)}
                  </T>
                )}
                <T bold>{rupee(r.total)}</T>
              </View>
            </View>
          </View>
        );
      }}
    />
  );
}
