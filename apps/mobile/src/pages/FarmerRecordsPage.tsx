import React from "react";
import { View } from "react-native";
import { MapPin, ChevronRight } from "lucide-react-native";
import { T, C, row } from "../components/ui";
import { RecordCollection } from "../components/RecordCollection";
import type { RecordActions } from "@doomfarm/domain/types";

export default function FarmerRecordsPage(props: RecordActions) {
  return (
    <RecordCollection
      page="Farmers"
      tiles={true}
      {...props}
      renderRecord={(r) => (
        <View style={[row, { gap: 14 }]}>
          <View
            style={{
              width: 46,
              height: 46,
              borderRadius: 23,
              backgroundColor: "#e5ecd9",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <T color={C.green} size={16} bold>
              {r.name
                .split(" ")
                .filter(Boolean)
                .slice(0, 2)
                .map((n) => n[0])
                .join("")}
            </T>
          </View>
          <View style={{ flex: 1, gap: 4, minWidth: 0 }}>
            <T bold size={16}>
              {r.name}
            </T>
            <View style={[row, { gap: 4 }]}>
              <MapPin size={13} color={C.muted} />
              <T size={13} color={C.muted} numberOfLines={1}>
                {[r.village, r.district, r.state].filter(Boolean).join(", ") ||
                  "—"}
              </T>
            </View>
            {!!r.area && (
              <T size={12} color={C.green}>
                {r.area + " acres"}
              </T>
            )}
          </View>
          <ChevronRight size={16} color={C.muted} />
        </View>
      )}
    />
  );
}
