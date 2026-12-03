import React from "react";
import { View } from "react-native";
import { Tractor, ArrowUpRight } from "lucide-react-native";
import { T, C, row, IconBox, Tag } from "../components/ui";
import { RecordCollection } from "../components/RecordCollection";
import type { RecordActions } from "@doomfarm/domain/types";
import { rupee } from "@doomfarm/domain/data";
import { available } from "@doomfarm/domain/finance";

export default function RentalMarketplacePage(props: RecordActions) {
  return (
    <RecordCollection
      page="Rental marketplace"
      tiles={true}
      {...props}
      renderRecord={(r) => {
        const isAvail = available(props.d, r);
        return (
          <View style={{ gap: 12 }}>
            <View style={[row, { justifyContent: "space-between" }]}>
              <IconBox icon={Tractor} bg="#f3e5bd" fg="#806123" />
              <Tag tone={isAvail ? "green" : "gold"}>
                {isAvail ? "Available" : "Unavailable"}
              </Tag>
            </View>
            <View style={{ gap: 4 }}>
              <T bold size={19}>
                {r.name}
              </T>
              <T color={C.muted} size={13}>
                {[r.category, r.location, r.owner].filter(Boolean).join(" · ")}
              </T>
            </View>
            <View
              style={[
                row,
                {
                  borderTopWidth: 1,
                  borderColor: C.line,
                  paddingTop: 10,
                  gap: 5,
                },
              ]}
            >
              <T size={19} bold color={C.green}>
                {rupee(r.rate)}
              </T>
              <T size={13} color={C.muted}>
                {"/ " + (r.unit || "Hour")}
              </T>
              <View style={{ flex: 1 }} />
              <ArrowUpRight size={18} color={C.green} />
            </View>
          </View>
        );
      }}
    />
  );
}
