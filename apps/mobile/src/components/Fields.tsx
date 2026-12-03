import React, { useState, useContext } from "react";
import {
  View,
  TextInput,
  useWindowDimensions,
  ScrollView,
  Pressable,
  Modal,
  StyleSheet,
} from "react-native";
import { X } from "lucide-react-native";
import { T, C, row, card, font, i18n } from "../components/ui";

export const inputStyle: import("react-native").TextStyle = {
  minHeight: 40,
  borderWidth: 1,
  borderColor: "#cfd7c9",
  borderRadius: 11,
  paddingHorizontal: 11,
  paddingVertical: 7,
  fontFamily: font,
  fontSize: 14,
  color: C.ink,
  backgroundColor: "white",
  minWidth: 0,
};

export function Input({
  label,
  value,
  onChange,
  placeholder,
  number = false,
  compact = false,
  ...props
}: Omit<import("react-native").TextInputProps, "onChange" | "value"> & {
  label?: string;
  value?: string | number;
  onChange: (text: string) => void;
  number?: boolean;
  compact?: boolean;
}) {
  const tr = useContext(i18n);
  return (
    <View style={{ gap: compact ? 4 : 5, width: "100%", minWidth: 0 }}>
      {label && (
        <T bold size={compact ? 12 : 13}>
          {label}
        </T>
      )}
      <TextInput
        accessibilityLabel={tr(label || placeholder || "Input")}
        value={String(value ?? "")}
        onChangeText={onChange}
        placeholder={tr(placeholder || "")}
        placeholderTextColor="#7c897d"
        keyboardType={number ? "decimal-pad" : "default"}
        style={[
          inputStyle,
          compact ? { minHeight: 36, paddingVertical: 5, fontSize: 13.5 } : null,
        ]}
        {...props}
      />
    </View>
  );
}

export function Choices({
  items,
  value,
  onChange,
  compact = false,
}: {
  items: (string | [string, string])[];
  value?: string;
  onChange: (value: string) => void;
  compact?: boolean;
}) {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
      {items.map((item) => {
        const [v, label] = Array.isArray(item) ? item : [item, item];
        const selected = value === v;
        return (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected }}
            aria-pressed={selected}
            key={v}
            onPress={() => onChange(v)}
            style={{
              paddingVertical: compact ? 5 : 6,
              paddingHorizontal: compact ? 10 : 12,
              minHeight: compact ? 31 : 35,
              justifyContent: "center",
              borderRadius: 11,
              borderWidth: 1,
              borderColor: selected ? "#83a478" : C.line,
              backgroundColor: selected ? C.sage : "white",
            }}
          >
            <T size={compact ? 12 : 12.5} bold={selected}>
              {label}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Sheet({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const { width, height } = useWindowDimensions();
  const small = width < 600;
  const maxDialogHeight =
    height > 0
      ? Math.round(height * (small ? 0.74 : 0.8))
      : undefined;
  return (
    <Modal transparent animationType="none" onRequestClose={onClose}>
      <View
        style={{
          flex: 1,
          backgroundColor: "rgba(22, 39, 30, 0.56)",
          padding: small ? 16 : 24,
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <Pressable
          accessibilityLabel="Close dialog backdrop"
          onPress={onClose}
          style={StyleSheet.absoluteFill}
        />
        <View
          testID="dialog-sheet"
          style={[
            card,
            {
              width: small ? "92%" : "100%",
              maxWidth: small ? 350 : 450,
              maxHeight: maxDialogHeight ?? (small ? "74%" : "80%"),
              padding: small ? 14 : 18,
              gap: small ? 10 : 12,
              borderRadius: 16,
              backgroundColor: "#ffffff",
              zIndex: 2,
              shadowColor: "#000",
              shadowOpacity: 0.16,
              shadowRadius: 20,
              elevation: 8,
            },
          ]}
        >
          <View
            style={[
              row,
              {
                justifyContent: "space-between",
                gap: 8,
                borderBottomWidth: 1,
                borderColor: C.line,
                paddingBottom: 8,
              },
            ]}
          >
            <T bold size={small ? 17 : 19} style={{ flex: 1 }}>
              {title}
            </T>
            <Pressable
              accessibilityLabel="Close"
              accessibilityRole="button"
              onPress={onClose}
              style={{
                width: 30,
                height: 30,
                borderRadius: 15,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: "#f3f6ee",
              }}
            >
              <X color={C.ink} size={16} />
            </Pressable>
          </View>
          <ScrollView
            showsVerticalScrollIndicator={true}
            keyboardShouldPersistTaps="handled"
            style={{ marginRight: -4 }}
            contentContainerStyle={{
              gap: small ? 9 : 11,
              paddingBottom: 4,
              paddingRight: 8,
            }}
          >
            {children}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
