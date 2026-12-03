import React from "react";
import { Image, View } from "react-native";
import { C, T, row } from "./ui";

const logoSource = require("../../assets/logo.png");

export function BrandIcon({
  size = 34,
  dark = false,
}: {
  size?: number;
  dark?: boolean;
}) {
  const pad = dark ? Math.max(3, Math.round(size * 0.1)) : 0;
  const imgSize = size - pad * 2;
  return (
    <View
      accessibilityLabel="DoomFarm logo icon"
      style={{
        width: size,
        height: size,
        borderRadius: Math.round(size * 0.26),
        backgroundColor: dark ? "#ffffff" : "transparent",
        padding: pad,
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
        ...(dark
          ? {
              borderWidth: 1,
              borderColor: "rgba(210, 234, 161, 0.45)",
              shadowColor: "#000",
              shadowOpacity: 0.16,
              shadowRadius: 6,
              elevation: 3,
            }
          : {}),
      }}
    >
      <Image
        source={logoSource}
        resizeMode="contain"
        style={{ width: imgSize, height: imgSize }}
      />
    </View>
  );
}

export function Brand({
  dark = false,
  compact = false,
}: {
  dark?: boolean;
  compact?: boolean;
}) {
  const iconSize = compact ? 32 : 36;
  const fontSize = compact ? 18.5 : 22;
  return (
    <View style={[row, { gap: compact ? 8 : 10 }]}>
      <BrandIcon size={iconSize} dark={dark} />
      <View style={[row, { gap: 0 }]}>
        <T
          color={dark ? "#ffffff" : C.ink}
          size={fontSize}
          bold
          style={{ letterSpacing: compact ? -0.7 : -1.0 }}
        >
          Doom
        </T>
        <T
          color={dark ? "#d2eaa1" : C.green}
          size={fontSize}
          bold
          style={{ letterSpacing: compact ? -0.7 : -1.0 }}
        >
          Farm
        </T>
      </View>
    </View>
  );
}
