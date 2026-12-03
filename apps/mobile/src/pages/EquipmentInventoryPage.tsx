import React from "react";
import { View } from "react-native";
import { Tractor } from "lucide-react-native";
import { T, C, row, IconBox, Tag } from "../components/ui";
import { RecordCollection } from "../components/RecordCollection";
import type { RecordActions } from "@doomfarm/domain/types";
import { rupee } from "@doomfarm/domain/data";
import { available } from "@doomfarm/domain/finance";

export default function EquipmentInventoryPage(
  props: RecordActions & { go?: (p: any) => void },
) {
  return (
    <RecordCollection
      page="Equipment"
      tiles={true}
      {...props}
      renderRecord={(r) => {
        const isAvail = available(props.d, r);
        return (
          <View style={{ gap: 12 }}>
            <View
              style={[
                row,
                { justifyContent: "space-between", flexWrap: "wrap", gap: 6 },
              ]}
            >
              <IconBox icon={Tractor} bg="#e7ecd9" />
              <View style={[row, { gap: 6 }]}>
                {r.condition === "Under repair" && (
                  <Tag tone="red">Under repair</Tag>
                )}
                <Tag tone={isAvail ? "green" : "gold"}>
                  {isAvail ? "Available" : "Unavailable"}
                </Tag>
              </View>
            </View>
            <View style={{ gap: 3 }}>
              <T size={18} bold>
                {r.name}
              </T>
              <T color={C.muted} size={13}>
                {[r.category, r.location, r.condition]
                  .filter(Boolean)
                  .join(" · ")}
              </T>
            </View>
            {!!r.rate && (
              <View
                style={[
                  row,
                  {
                    borderTopWidth: 1,
                    borderColor: C.line,
                    paddingTop: 8,
                    justifyContent: "space-between",
                  },
                ]}
              >
                <T bold color={C.green}>
                  {rupee(r.rate) + " / " + (r.unit || "Hour")}
                </T>
                <T size={12} color={C.muted}>
                  {r.listed ? "Listed" : "Unlisted"}
                </T>
              </View>
            )}
          </View>
        );
      }}
    />
  );
}
