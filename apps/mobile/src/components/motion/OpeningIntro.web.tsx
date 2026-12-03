import React, { useLayoutEffect, useRef } from "react";
import { View, Pressable } from "react-native";
import gsap from "gsap";
import { BrandIcon } from "../BrandLogo";
import { T, row } from "../ui";

export default function OpeningIntro({ onFinish }: { onFinish: () => void }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const iconRef = useRef<HTMLDivElement>(null);
  const wordRef = useRef<HTMLDivElement>(null);
  const tagRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const doneRef = useRef(false);
  const tlRef = useRef<gsap.core.Timeline | null>(null);

  const finishOnce = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    onFinish();
  };

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) {
      finishOnce();
      return;
    }

    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      finishOnce();
      return;
    }

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        onComplete: finishOnce,
      });
      tlRef.current = tl;

      tl.fromTo(
        iconRef.current,
        { scale: 0.55, opacity: 0, rotate: -10, y: 14 },
        {
          scale: 1,
          opacity: 1,
          rotate: 0,
          y: 0,
          duration: 0.85,
          ease: "back.out(1.7)",
        },
        0,
      )
        .fromTo(
          wordRef.current,
          { y: 18, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.7, ease: "power3.out" },
          0.55,
        )
        .fromTo(
          tagRef.current,
          { y: 12, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.6, ease: "power2.out" },
          0.95,
        )
        .fromTo(
          barRef.current,
          { scaleX: 0 },
          {
            scaleX: 1,
            transformOrigin: "left center",
            duration: 2.85,
            ease: "power1.inOut",
          },
          0.6,
        )
        .to(
          root,
          {
            opacity: 0,
            y: -18,
            duration: 0.55,
            ease: "power3.inOut",
          },
          3.45,
        );
    }, root);

    return () => {
      ctx.revert();
    };
  }, []);

  const handleSkip = () => {
    if (tlRef.current) tlRef.current.kill();
    finishOnce();
  };

  return (
    <div
      ref={rootRef}
      data-testid="opening-intro"
      onClick={handleSkip}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 999,
        background:
          "radial-gradient(circle at 50% 38%, #22543d 0%, #163728 60%, #10291e 100%)",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: 24,
        cursor: "pointer",
      }}
    >
      <View style={{ alignItems: "center", gap: 16 }}>
        <div ref={iconRef}>
          <BrandIcon size={92} dark />
        </div>

        <div ref={wordRef}>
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
        </div>

        <div ref={tagRef}>
          <T size={13} color="#c7dbc8" style={{ letterSpacing: 0.4 }}>
            Farm records · Rentals · Schemes
          </T>
        </div>

        <div
          style={{
            width: 140,
            height: 3,
            borderRadius: 99,
            backgroundColor: "rgba(210, 234, 161, 0.22)",
            overflow: "hidden",
            marginTop: 6,
          }}
        >
          <div
            ref={barRef}
            style={{
              width: "100%",
              height: "100%",
              borderRadius: 99,
              backgroundColor: "#d2eaa1",
            }}
          />
        </div>
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Skip opening animation"
        onPress={handleSkip}
        style={{
          position: "absolute",
          bottom: 28,
          paddingHorizontal: 14,
          paddingVertical: 8,
          borderRadius: 18,
          backgroundColor: "rgba(255,255,255,0.1)",
        }}
      >
        <T size={12} color="#d9e8da">
          Tap to continue
        </T>
      </Pressable>
    </div>
  );
}
