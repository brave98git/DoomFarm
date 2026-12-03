import React from "react";
import { View, useWindowDimensions } from "react-native";
import { C, T } from "./ui";
import type { LucideIcon } from "lucide-react-native";

export function PageHeading({
  title,
  action,
  caption,
}: {
  title: string;
  icon?: LucideIcon;
  action?: React.ReactNode;
  caption?: string;
}) {
  const small = useWindowDimensions().width < 600;
  return (
    <View
      style={{
        gap: 8,
        borderBottomWidth: 1,
        borderColor: C.line,
        paddingBottom: 10,
      }}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 10,
          flexWrap: "wrap",
        }}
      >
        <View style={{ flex: 1, minWidth: 140, gap: 2 }}>
          <T
            accessibilityRole="header"
            size={small ? 21 : 28}
            bold
            style={{ letterSpacing: small ? -0.6 : -1.0 }}
          >
            {title}
          </T>
          {caption && (
            <T color={C.muted} size={13}>
              {caption}
            </T>
          )}
        </View>
        {action}
      </View>
    </View>
  );
}
