import React from "react";
import { View } from "react-native";
import { Landmark, ArrowUpRight, Bookmark } from "lucide-react-native";
import { T, C, row, IconBox, Tag } from "../components/ui";
import { RecordCollection } from "../components/RecordCollection";
import type { RecordActions } from "@doomfarm/domain/types";

export default function GovernmentSchemesPage(props: RecordActions) {
  return (
    <RecordCollection
      page="Government schemes"
      tiles={true}
      {...props}
      renderRecord={(r) => {
        const app = props.d.Applications.find(
          (a) =>
            a.scheme === r.id &&
            (a._owner === props.uid || props.uid === "guest"),
        );
        return (
          <View style={{ gap: 11 }}>
            <View
              style={[
                row,
                { gap: 8, justifyContent: "space-between", flexWrap: "wrap" },
              ]}
            >
              <View style={[row, { gap: 10 }]}>
                <IconBox icon={Landmark} bg="#e5eddf" />
                <T bold color={C.green} size={12}>
                  {r.state}
                </T>
              </View>
              <View style={[row, { gap: 6 }]}>
                {app?.bookmark && (
                  <Bookmark size={15} color={C.green} fill={C.green} />
                )}
                {app?.status && app.status !== "Saved" && (
                  <Tag tone={app.status === "Rejected" ? "red" : "green"}>
                    {app.status}
                  </Tag>
                )}
              </View>
            </View>
            <T size={19} bold>
              {r.name}
            </T>
            <T size={13} color={C.muted}>
              {r.details}
            </T>
            <View
              style={[
                row,
                {
                  gap: 8,
                  justifyContent: "space-between",
                  borderTopWidth: 1,
                  borderColor: C.line,
                  paddingTop: 10,
                },
              ]}
            >
              <T size={12} color={C.muted}>
                {"Verified " + r.verified}
              </T>
              <ArrowUpRight size={16} color={C.green} />
            </View>
          </View>
        );
      }}
    />
  );
}
