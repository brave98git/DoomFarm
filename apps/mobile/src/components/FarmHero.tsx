import React from "react";
import {
  Image,
  View,
  StyleSheet,
  useWindowDimensions,
  Pressable,
} from "react-native";
import { ArrowUpRight, MapPin, CalendarDays } from "lucide-react-native";
import { T, row, C } from "./ui";

export default function FarmHero({
  name,
  signedIn,
  onRent,
}: {
  name: string;
  signedIn: boolean;
  onRent: () => void;
}) {
  const { width, height } = useWindowDimensions();
  const small = width < 700;
  const compactHero = height < 680;
  return (
    <View
      style={{
        backgroundColor: "#133c2d",
        borderRadius: 18,
        overflow: "hidden",
        flexDirection: small ? "column-reverse" : "row",
      }}
    >
      <View
        style={{
          flex: 1,
          justifyContent: "center",
          padding: small ? 14 : compactHero ? 20 : 26,
          gap: small ? 6 : 8,
        }}
      >
        <View style={[row, { gap: 6 }]}>
          <CalendarDays color="#cadeaf" size={14} />
          <T color="#e1ecd9" size={11.5}>
            {new Date().toLocaleDateString("en-IN", {
              day: "numeric",
              month: "long",
              year: "numeric",
            })}
          </T>
        </View>
        <T
          color="white"
          bold
          accessibilityRole="header"
          size={small ? 24 : compactHero ? 32 : 36}
          style={{ letterSpacing: small ? -0.9 : -1.3 }}
        >
          Farm overview
        </T>
        <T color="#e2eadc" size={small ? 13 : 15}>
          {signedIn
            ? "Welcome back, " + name.split(" ")[0]
            : "Manage crops, equipment rentals and scheme benefits"}
        </T>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Browse rental listings"
          onPress={onRent}
          style={({ pressed }) => [
            row,
            {
              marginTop: 4,
              gap: 8,
              alignSelf: "flex-start",
              backgroundColor: pressed ? "#b6cb80" : "#d8ed9d",
              borderRadius: 22,
              minHeight: small ? 36 : 40,
              paddingHorizontal: 14,
            },
          ]}
        >
          <T color="#183524" bold size={12.5}>
            Rental marketplace
          </T>
          <ArrowUpRight size={16} color={C.green} />
        </Pressable>
      </View>
      <View
        style={{
          flex: small ? undefined : 1.15,
          minHeight: small ? (compactHero ? 88 : 108) : compactHero ? 168 : 204,
          overflow: "hidden",
          justifyContent: "flex-end",
          alignItems: "flex-end",
          padding: 12,
        }}
      >
        <Image
          testID="hero-image"
          source={require("../../assets/farmland.jpg")}
          resizeMode="cover"
          style={[StyleSheet.absoluteFill, { width: "100%", height: "100%" }]}
        />
        <View
          style={[
            row,
            {
              gap: 5,
              paddingVertical: 6,
              paddingHorizontal: 10,
              borderRadius: 18,
              backgroundColor: "#192c21d9",
            },
          ]}
        >
          <MapPin size={12} color="white" />
          <T color="white" size={11}>
            Maharashtra, India
          </T>
        </View>
      </View>
    </View>
  );
}
