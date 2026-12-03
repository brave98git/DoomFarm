import React, { useEffect, useState } from "react";
import {
  Pressable,
  ScrollView,
  StatusBar,
  View,
  ActivityIndicator,
  Platform,
  AppState,
  KeyboardAvoidingView,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { useFonts } from "expo-font";
import {
  Menu,
  Globe,
  Bell,
  ChevronDown,
  ChevronRight,
  Layers3,
} from "lucide-react-native";
import {
  C,
  row,
  T,
  Tag,
  langNames,
  translate,
  i18n,
} from "./src/components/ui";
import { Brand, MobileTabs, Sidebar } from "./src/navigation/Navigation";
import WorkspaceRouter from "./src/navigation/WorkspaceRouter";
import { WorkspaceDialogs } from "./src/navigation/WorkspaceDialogs";
import { useWorkspace } from "./src/state/useWorkspace";
import Scene from "./src/components/motion/Scene";
import OpeningIntro from "./src/components/motion/OpeningIntro";

export default function App() {
  const w = useWorkspace();
  const [introDone, setIntroDone] = useState(false);
  const [fonts, error] = useFonts({
    Satoshi: require("./assets/Satoshi-Medium.ttf"),
    SatoshiBold: require("./assets/Satoshi-Bold.ttf"),
  });
  const small = w.width < 768;

  useEffect(() => {
    if (Platform.OS !== "web" || typeof document === "undefined") return;
    if (document.getElementById("df-scrollbar-styles")) return;
    const style = document.createElement("style");
    style.id = "df-scrollbar-styles";
    style.textContent = `
      html, body, #root {
        height: 100%;
        margin: 0;
        padding: 0;
        background-color: #f6f6ef;
      }
      * {
        scrollbar-width: thin;
        scrollbar-color: rgba(32, 89, 64, 0.22) transparent;
      }
      *::-webkit-scrollbar {
        width: 5px;
        height: 5px;
      }
      *::-webkit-scrollbar-track {
        background: transparent;
      }
      *::-webkit-scrollbar-thumb {
        background: rgba(32, 89, 64, 0.22);
        border-radius: 999px;
      }
      *::-webkit-scrollbar-thumb:hover {
        background: rgba(32, 89, 64, 0.42);
      }
      [data-noscrollbar="true"] {
        scrollbar-width: none;
        -ms-overflow-style: none;
      }
      [data-noscrollbar="true"]::-webkit-scrollbar {
        display: none;
      }
      [role="button"]:focus:not(:focus-visible) {
        outline: none;
      }
    `;
    document.head.appendChild(style);
  }, []);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (next) => {
      if (next === "active") setIntroDone(false);
    });
    const onVisibility = () => {
      if (document.visibilityState === "visible") setIntroDone(false);
    };
    if (Platform.OS === "web" && typeof document !== "undefined") {
      document.addEventListener("visibilitychange", onVisibility);
    }
    return () => {
      subscription.remove();
      if (Platform.OS === "web" && typeof document !== "undefined") {
        document.removeEventListener("visibilitychange", onVisibility);
      }
    };
  }, []);

  if (!fonts && !error) return <ActivityIndicator style={{ flex: 1 }} />;

  if (!w.ready) {
    return (
      <SafeAreaProvider>
        <SafeAreaView
          style={{
            flex: 1,
            backgroundColor: C.bg,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <ActivityIndicator color={C.green} />
        </SafeAreaView>
      </SafeAreaProvider>
    );
  }

  if (!w.signedIn) {
    return (
      <SafeAreaProvider>
        <i18n.Provider value={(s) => translate(s, w.lang)}>
          <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
            <StatusBar barStyle="dark-content" backgroundColor={C.bg} />
            <KeyboardAvoidingView
              behavior={Platform.OS === "ios" ? "padding" : "height"}
              style={{ flex: 1, width: "100%" }}
            >
              <ScrollView
                testID="page-scroll"
                ref={w.scroll}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="on-drag"
                automaticallyAdjustKeyboardInsets
                contentContainerStyle={{
                  flexGrow: 1,
                  justifyContent: "center",
                  paddingHorizontal: small ? 12 : 20,
                  paddingVertical: small ? 10 : 16,
                  alignItems: "center",
                }}
              >
                <View style={{ width: "100%", maxWidth: 440, alignSelf: "center" }}>
                  <WorkspaceRouter workspace={w} />
                </View>
              </ScrollView>
            </KeyboardAvoidingView>
            <WorkspaceDialogs workspace={w} />
            {!introDone && (
              <OpeningIntro onFinish={() => setIntroDone(true)} />
            )}
          </SafeAreaView>
        </i18n.Provider>
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <i18n.Provider value={(s) => translate(s, w.lang)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
          <StatusBar barStyle="dark-content" backgroundColor={C.bg} />
          <View style={{ flex: 1, flexDirection: "row" }}>
            {w.desktop && (
              <View style={{ width: 224 }}>
                <Sidebar workspace={w} />
              </View>
            )}
            <View style={{ flex: 1, minWidth: 0 }}>
              <View
                style={[
                  row,
                  {
                    height: small ? 48 : 54,
                    paddingHorizontal: small ? 10 : 24,
                    backgroundColor: "#fff",
                    gap: small ? 4 : 10,
                    borderBottomWidth: 1,
                    borderColor: C.line,
                  },
                ]}
              >
                {!w.desktop && (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Open navigation"
                    onPress={() => w.D(true)}
                    style={small ? smallIconButton : iconButton}
                  >
                    <Menu size={20} color={C.ink} />
                  </Pressable>
                )}
                {small ? (
                  <Brand compact />
                ) : (
                  <View style={[row, { gap: 8 }]}>
                    <Layers3 size={16} color={C.muted} />
                    <T size={13} color={C.muted}>
                      Workspace
                    </T>
                    <ChevronRight size={13} color={C.muted} />
                    <T size={13} bold>
                      {w.page}
                    </T>
                  </View>
                )}
                <View style={{ flex: 1 }} />
                {w.role === "Administrator" && (
                  <Tag tone="gold">{small ? "Admin" : "Administrator"}</Tag>
                )}
                {small ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Language"
                    onPress={() => w.L(true)}
                    style={smallIconButton}
                  >
                    <Globe color={C.muted} size={18} />
                  </Pressable>
                ) : (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Language"
                    onPress={() => w.L(true)}
                    style={[row, { gap: 7, minHeight: 40, paddingHorizontal: 7 }]}
                  >
                    <Globe color={C.muted} size={16} />
                    <T size={13}>{langNames[w.lang]}</T>
                    <ChevronDown size={12} color={C.muted} />
                  </Pressable>
                )}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Open notifications"
                  style={small ? smallIconButton : iconButton}
                  onPress={() => w.go("Notifications")}
                >
                  <Bell size={19} color={C.ink} />
                  {w.d.Notifications.some((n) => !n.read) && (
                    <View
                      style={{
                        width: 7,
                        height: 7,
                        borderRadius: 4,
                        position: "absolute",
                        top: small ? 7 : 10,
                        right: small ? 7 : 10,
                        backgroundColor: "#b87f1e",
                      }}
                    />
                  )}
                </Pressable>
              </View>

              <ScrollView
                testID="page-scroll"
                ref={w.scroll}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={{
                  paddingHorizontal: small ? 10 : 24,
                  paddingTop: small ? 8 : 16,
                  paddingBottom: small ? 68 : 28,
                  alignItems: "center",
                }}
              >
                <View style={{ width: "100%", maxWidth: 1450 }}>
                  <Scene key={w.page}>
                    <WorkspaceRouter workspace={w} />
                  </Scene>
                </View>
              </ScrollView>

              {small && !w.drawer && <MobileTabs workspace={w} />}
            </View>
          </View>

          {w.drawer && !w.desktop && (
            <View
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                zIndex: 50,
                flexDirection: "row",
                backgroundColor: "rgba(22, 46, 36, 0.66)",
              }}
            >
              <View style={{ width: Math.min(Math.max(w.width - 52, 268), 344) }}>
                <Sidebar workspace={w} onClose={() => w.D(false)} />
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close navigation backdrop"
                onPress={() => w.D(false)}
                style={{ flex: 1 }}
              />
            </View>
          )}
          <WorkspaceDialogs workspace={w} />
          {!introDone && <OpeningIntro onFinish={() => setIntroDone(true)} />}
        </SafeAreaView>
      </i18n.Provider>
    </SafeAreaProvider>
  );
}

const iconButton = {
  width: 40,
  height: 40,
  alignItems: "center",
  justifyContent: "center",
} as const;

const smallIconButton = {
  width: 36,
  height: 36,
  alignItems: "center",
  justifyContent: "center",
} as const;
