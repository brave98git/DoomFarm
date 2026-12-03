import type {TextProps,ViewStyle,StyleProp} from "react-native";
import type {LucideIcon} from "lucide-react-native";
export {langNames,translate} from "../i18n/locale";
import React, { useContext, useEffect, useRef } from "react";
import { View, Text, Pressable, Platform, Animated } from "react-native";
import { ChevronDown } from "lucide-react-native";
export const C = {
  bg: "#f6f6ef",
  paper: "#ffffff",
  ink: "#182f25",
  muted: "#677467",
  green: "#205940",
  line: "#e1e5da",
  sage: "#e6efd6",
  gold: "#dfaf39",
};
export const font = "Satoshi";
export const row:ViewStyle = { flexDirection: "row", alignItems: "center" };
export const card:ViewStyle = {
  backgroundColor: C.paper,
  borderRadius: 16,
  borderWidth: 1,
  borderColor: C.line,
};
export const i18n = React.createContext((x) => x);
export function T({
  children,
  size = 14,
  color = C.ink,
  bold = false,
  style,
  ...rest
}:TextProps & {size?:number;color?:string;bold?:boolean}) {
  const tr = useContext(i18n);
  return (
    <Text
      {...rest}
      style={[
        {
          fontFamily: bold?"SatoshiBold":font,
          fontSize: size,
          color,
          flexShrink:1,
        },
        style,
      ]}
    >
      {typeof children === "string" ? tr(children) : children}
    </Text>
  );
}
export function Button({
  label,
  icon: Icon,
  onPress,
  primary = false,
  small = false,
  style,
  disabled = false,
}:{label:string;icon?:LucideIcon;onPress:()=>void;primary?:boolean;small?:boolean;style?:StyleProp<ViewStyle>;disabled?:boolean}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        row,
        {
          gap: 7,
          justifyContent: "center",
          alignSelf: "flex-start",
          paddingHorizontal: small ? 11 : 15,
          minHeight: small ? 35 : 40,
          borderRadius: 22,
          backgroundColor: primary
            ? pressed
              ? "#347849"
              : C.green
            : pressed
              ? "#f2f5ec"
              : "white",
          borderWidth: 1,
          borderColor: primary ? C.green : C.line,
          opacity: pressed || disabled ? 0.65 : 1,
        },
        style,
      ]}
    >
      {Icon && (
        <Icon size={small ? 14 : 16} color={primary ? "white" : C.green} />
      )}
      <T size={small ? 12 : 13.5} bold color={primary ? "white" : C.ink}>
        {label}
      </T>
    </Pressable>
  );
}
export function Tag({ children, tone = "green" }:{children:React.ReactNode;tone?:string}) {
  const palettes = {
    green: ["#eaf2e5", "#3c6740"],
    gold: ["#fbf1d8", "#896822"],
    blue: ["#e7eff3", "#477080"],
    red: ["#f9eae5", "#9a5343"],
  };
  const [bg, fg] = palettes[tone] || palettes.green;
  return (
    <View
      style={[
        row,
        {
          alignSelf: "center",
          gap: 5,
          borderRadius: 20,
          paddingHorizontal: 9,
          paddingVertical: 4,
          backgroundColor: bg,
        },
      ]}
    >
      <View
        style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: fg }}
      />
      <T size={11} bold color={fg}>
        {children}
      </T>
    </View>
  );
}
export function IconBox({ icon: Icon, bg = C.sage, fg = C.green, size = 38 }) {
  return (
    <View
      style={{
        height: size,
        width: size,
        alignItems: "center",
        justifyContent: "center",
        borderRadius: 10,
        backgroundColor: bg,
      }}
    >
      <Icon size={size * 0.52} strokeWidth={1.8} color={fg} />
    </View>
  );
}

export function Toggle({
  value,
  onValueChange,
  label,
  disabled = false,
}: {
  value: boolean;
  onValueChange: (next: boolean) => void;
  label?: string;
  disabled?: boolean;
}) {
  const tr = useContext(i18n);
  const anim = useRef(new Animated.Value(value ? 1 : 0)).current;

  useEffect(() => {
    Animated.timing(anim, {
      toValue: value ? 1 : 0,
      duration: 180,
      useNativeDriver: Platform.OS !== "web",
    }).start();
  }, [value, anim]);

  const translateX = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 18],
  });

  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label ? tr(label) : "Toggle"}
      accessibilityState={{ checked: value, disabled }}
      disabled={disabled}
      onPress={() => onValueChange(!value)}
      style={({ pressed }) => [
        row,
        {
          gap: 8,
          minHeight: 28,
          opacity: disabled ? 0.55 : pressed ? 0.85 : 1,
        },
        Platform.OS === "web"
          ? ({ cursor: disabled ? "not-allowed" : "pointer" } as any)
          : null,
      ]}
    >
      <View
        style={[
          {
            width: 42,
            height: 24,
            borderRadius: 12,
            padding: 3,
            justifyContent: "center",
            backgroundColor: value ? C.green : "#d4dcd0",
            borderWidth: 1,
            borderColor: value ? C.green : "#c2ccb9",
          },
          Platform.OS === "web"
            ? ({
                transition:
                  "background-color 180ms ease, border-color 180ms ease",
              } as any)
            : null,
        ]}
      >
        <Animated.View
          style={{
            width: 16,
            height: 16,
            borderRadius: 8,
            backgroundColor: "#ffffff",
            transform: [{ translateX }],
            shadowColor: "#0e2217",
            shadowOpacity: 0.2,
            shadowRadius: 3,
            shadowOffset: { width: 0, height: 1 },
            elevation: 2,
          }}
        />
      </View>
      {label && (
        <T size={12.5} color={value ? C.ink : C.muted} bold={value}>
          {label}
        </T>
      )}
    </Pressable>
  );
}
