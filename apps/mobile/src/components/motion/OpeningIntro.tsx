import React, { useEffect, useRef } from "react";
import { Animated, Easing, Pressable, View } from "react-native";
import { BrandIcon } from "../BrandLogo";
import { T, row } from "../ui";

export default function OpeningIntro({ onFinish }: { onFinish: () => void }) {
  const opacity = useRef(new Animated.Value(1)).current;
  const iconScale = useRef(new Animated.Value(0.65)).current;
  const iconOpacity = useRef(new Animated.Value(0)).current;
  const textY = useRef(new Animated.Value(16)).current;
  const textOpacity = useRef(new Animated.Value(0)).current;
  const doneRef = useRef(false);

  const finishOnce = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    onFinish();
  };

  useEffect(() => {
    const anim = Animated.sequence([
      Animated.parallel([
        Animated.spring(iconScale, {
          toValue: 1,
          friction: 6,
          useNativeDriver: true,
        }),
        Animated.timing(iconOpacity, {
          toValue: 1,
          duration: 750,
          useNativeDriver: true,
        }),
      ]),
      Animated.parallel([
        Animated.timing(textY, {
          toValue: 0,
          duration: 600,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(textOpacity, {
          toValue: 1,
          duration: 600,
          useNativeDriver: true,
        }),
      ]),
      Animated.delay(2100),
      Animated.timing(opacity, {
        toValue: 0,
        duration: 550,
        easing: Easing.inOut(Easing.cubic),
        useNativeDriver: true,
      }),
    ]);

    anim.start(({ finished }) => {
      if (finished) finishOnce();
    });
    return () => anim.stop();
  }, []);

  return (
    <Animated.View
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 999,
        backgroundColor: "#163728",
        alignItems: "center",
        justifyContent: "center",
        padding: 24,
        opacity,
      }}
    >
      <Pressable
        onPress={finishOnce}
        style={{
          flex: 1,
          width: "100%",
          alignItems: "center",
          justifyContent: "center",
          gap: 16,
        }}
      >
        <Animated.View
          style={{
            opacity: iconOpacity,
            transform: [{ scale: iconScale }],
          }}
        >
          <BrandIcon size={92} dark />
        </Animated.View>

        <Animated.View
          style={{
            alignItems: "center",
            gap: 8,
            opacity: textOpacity,
            transform: [{ translateY: textY }],
          }}
        >
          <View style={[row, { gap: 0 }]}>
            <T
              bold
              size={38}
              color="#ffffff"
              style={{ letterSpacing: -1.4 }}
            >
              Doom
            </T>
            <T
              bold
              size={38}
              color="#d2eaa1"
              style={{ letterSpacing: -1.4 }}
            >
              Farm
            </T>
          </View>
          <T size={13} color="#c7dbc8">
            Farm records · Rentals · Schemes
          </T>
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}
