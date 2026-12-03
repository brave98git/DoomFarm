import React from "react";
import { View } from "react-native";
import { Wheat } from "lucide-react-native";
import { T, C, row, IconBox, Tag } from "../components/ui";
import { RecordCollection } from "../components/RecordCollection";
import type { RecordActions } from "@doomfarm/domain/types";

export default function FarmAndCropsPage(props: RecordActions) {
  return (
    <RecordCollection
      page="Farm & crops"
      tiles={true}
      {...props}
      renderRecord={(r) => {
        const farmerName = props.d.Farmers.find(
          (f) => f.id === r.farmer,
        )?.name;
        return (
          <View style={{ gap: 12 }}>
            <View style={[row, { gap: 12 }]}>
              <IconBox icon={Wheat} bg="#f6e8c4" fg="#866121" />
              <View style={{ flex: 1, minWidth: 0 }}>
                <T bold size={17}>
                  {r.name}
                </T>
                <T size={13} color={C.muted}>
                  {[r.crop, farmerName].filter(Boolean).join(" · ")}
                </T>
              </View>
              {!!r.season && <Tag tone="gold">{r.season}</Tag>}
            </View>
            <View
              style={{
                borderTopWidth: 1,
                borderColor: C.line,
                paddingTop: 10,
              }}
            >
              <T color={C.muted} size={13}>
                {[r.area && r.area + " acres", r.irrigation, r.activity]
                  .filter(Boolean)
                  .join(" · ") || "—"}
              </T>
            </View>
          </View>
        );
      }}
    />
  );
}
