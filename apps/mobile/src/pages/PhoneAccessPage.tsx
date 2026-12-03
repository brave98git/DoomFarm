import React, { useState, useEffect } from "react";
import {
  Image,
  View,
  Pressable,
  TextInput,
  Platform,
  useWindowDimensions,
} from "react-native";
import {
  ArrowRight,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  Lock,
  Phone,
  Globe,
  ChevronDown,
} from "lucide-react-native";
import { T, C, row, card, Button, Toggle } from "../components/ui";
import { Brand } from "../components/BrandLogo";
import Scene from "../components/motion/Scene";
import { Input, Choices } from "../components/Fields";
import {
  roles,
  extractPhoneDigits,
  isValidPhone,
} from "@doomfarm/domain/data";
import {
  saveLocalCredentials,
  loadLocalCredentials,
  clearLocalCredentials,
} from "../services/backend";
import type { Profile, Role } from "@doomfarm/domain/types";

interface LoginProps {
  register: boolean;
  onMode: (register: boolean) => void;
  onSignIn: (phone: string, password: string) => Promise<Profile | void>;
  onRegister: (payload: {
    name: string;
    phone: string;
    password: string;
    role: Role;
  }) => Promise<Profile | void>;
  langName?: string;
  onLanguage?: () => void;
}

export function Login({
  register,
  onMode,
  onSignIn,
  onRegister,
  langName,
  onLanguage,
}: LoginProps) {
  const [phone, P] = useState("");
  const [password, Pass] = useState("");
  const [confirm, Confirm] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [remember, setRemember] = useState(true);
  const [hasSaved, setHasSaved] = useState(false);
  const [busy, B] = useState(false);
  const [name, N] = useState("");
  const [role, O] = useState<Role>("Farmer");
  const [err, E] = useState("");

  useEffect(() => {
    let active = true;
    loadLocalCredentials()
      .then((creds) => {
        if (!active || !creds) return;
        P((cur) => (cur ? cur : creds.phone));
        Pass((cur) => (cur ? cur : creds.password));
        setRemember(true);
        setHasSaved(true);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const { width, height } = useWindowDimensions();
  const compact = width < 500 || (height > 0 && height < 760);
  const tight = height > 0 && height < 680;
  const ultraTight = height > 0 && height < 610;
  const heroHeight = register
    ? height > 0 && height < 760
      ? 0
      : 64
    : ultraTight
      ? 68
      : tight
        ? 78
        : compact
          ? 92
          : 112;
  const inputHeight = tight ? 38 : compact ? 41 : 44;

  const digits = extractPhoneDigits(phone);
  const phoneValid = isValidPhone(phone);

  function switchMode(isReg: boolean) {
    E("");
    onMode(isReg);
  }

  async function submit() {
    B(true);
    E("");
    try {
      if (!phoneValid) {
        throw Error("Enter a valid 10-digit mobile number.");
      }
      if (!password) {
        throw Error("Enter your password.");
      }
      if (register) {
        if (!name.trim()) throw Error("Enter your full name.");
        if (password.length < 6) {
          throw Error("Password must be at least 6 characters.");
        }
        if (password !== confirm) {
          throw Error("Passwords do not match.");
        }
        const profile = (await onRegister({
          name: name.trim(),
          phone: digits,
          password,
          role,
        })) as Profile | undefined;
        if (remember && profile?.role !== "Administrator") {
          await saveLocalCredentials(digits, password);
        } else if (!remember) {
          await clearLocalCredentials();
        }
      } else {
        const profile = (await onSignIn(digits, password)) as
          | Profile
          | undefined;
        if (remember && profile?.role !== "Administrator") {
          await saveLocalCredentials(digits, password);
        } else if (!remember) {
          await clearLocalCredentials();
        }
      }
    } catch (e: any) {
      E(e?.message || "Authentication failed.");
    } finally {
      B(false);
    }
  }

  const formContent = (
    <Scene>
      <View
        style={[
          card,
          {
            padding: tight ? 13 : compact ? 15 : 18,
            gap: ultraTight ? 7 : tight ? 8 : compact ? 10 : 12,
            borderRadius: tight ? 14 : 16,
          },
        ]}
      >
        <View
          style={[
            row,
            { justifyContent: "space-between", alignItems: "center", gap: 8 },
          ]}
        >
          <Brand compact />
          {onLanguage && langName && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Language"
              onPress={onLanguage}
              style={[
                row,
                {
                  gap: 5,
                  paddingHorizontal: 9,
                  minHeight: tight ? 28 : 32,
                  borderRadius: 16,
                  borderWidth: 1,
                  borderColor: C.line,
                  backgroundColor: "#fafbf7",
                },
              ]}
            >
              <Globe color={C.muted} size={14} />
              <T size={12}>{langName}</T>
              <ChevronDown size={12} color={C.muted} />
            </Pressable>
          )}
        </View>
        {heroHeight > 0 && (
          <Image
            source={require("../../assets/farmland.jpg")}
            style={{ width: "100%", height: heroHeight, borderRadius: 12 }}
            resizeMode="cover"
          />
        )}
        <View style={{ gap: 2 }}>
          <T
            bold
            size={tight ? 20 : compact ? 22 : 24}
            style={{ letterSpacing: -0.6 }}
          >
            {register ? "Create your account" : "Sign in to DoomFarm"}
          </T>
          <T
            color={C.muted}
            size={tight ? 12 : 12.5}
            style={{ lineHeight: tight ? 16 : 17 }}
          >
            {register
              ? "Register with your 10-digit mobile number and password."
              : "Sign in using your 10-digit mobile number and password."}
          </T>
        </View>

      <Choices
        compact={compact}
        items={["Sign in", "Create account"]}
        value={register ? "Create account" : "Sign in"}
        onChange={(v) => switchMode(v === "Create account")}
      />

      {register && (
        <>
          <Input
            compact={compact}
            label="Full name"
            placeholder="Enter full name"
            value={name}
            onChange={N}
            autoComplete="name"
            textContentType="name"
          />
          <View style={{ gap: 4 }}>
            <T bold size={compact ? 12 : 13}>
              Role
            </T>
            <Choices
              compact={compact}
              items={roles.slice(0, 3)}
              value={role}
              onChange={(r) => O(r as Role)}
            />
          </View>
        </>
      )}

      <View style={{ gap: compact ? 4 : 5 }}>
        <View style={[row, { justifyContent: "space-between" }]}>
          <T bold size={compact ? 12 : 13}>
            Mobile number (10 digits)
          </T>
          <View style={[row, { gap: 4 }]}>
            {phone.length > 0 &&
              (phoneValid ? (
                <CheckCircle2 size={12} color={C.green} />
              ) : (
                <AlertCircle size={12} color="#a23d32" />
              ))}
            <T
              size={11}
              color={
                phone.length === 0
                  ? C.muted
                  : phoneValid
                    ? C.green
                    : "#a23d32"
              }
            >
              {digits.length + "/10 digits"}
            </T>
          </View>
        </View>
        <View
          style={[
            row,
            {
              borderWidth: 1,
              borderColor:
                phone.length > 0 && !phoneValid ? "#c96a5d" : "#cfd7c9",
              borderRadius: 11,
              backgroundColor: "white",
              minHeight: inputHeight,
              overflow: "hidden",
            },
          ]}
        >
          <View
            style={[
              row,
              {
                paddingHorizontal: 10,
                alignSelf: "stretch",
                backgroundColor: "#f3f6ee",
                borderRightWidth: 1,
                borderColor: "#e1e5da",
                gap: 4,
              },
            ]}
          >
            <Phone size={13} color={C.green} />
            <T bold size={12.5} color={C.ink}>
              +91
            </T>
          </View>
          <TextInput
            accessibilityLabel="Mobile number"
            value={phone}
            onChangeText={(t) => P(t.replace(/[^\d+\-\s]/g, ""))}
            placeholder="10-digit mobile number"
            placeholderTextColor="#7c897d"
            keyboardType="number-pad"
            autoComplete="username"
            textContentType="username"
            importantForAutofill="yes"
            selectionColor={C.green}
            cursorColor={C.green}
            underlineColorAndroid="transparent"
            maxLength={15}
            style={{
              flex: 1,
              paddingHorizontal: 10,
              paddingVertical: tight ? 6 : 8,
              fontFamily: "Satoshi",
              fontSize: tight ? 14 : 14.5,
              color: C.ink,
              backgroundColor: "transparent",
              includeFontPadding: false,
              minWidth: 0,
            }}
          />
        </View>
      </View>

      <View style={{ gap: compact ? 4 : 5 }}>
        <T bold size={compact ? 12 : 13}>
          Password
        </T>
        <View
          style={[
            row,
            {
              borderWidth: 1,
              borderColor: "#cfd7c9",
              borderRadius: 11,
              backgroundColor: "white",
              minHeight: inputHeight,
              paddingRight: 4,
            },
          ]}
        >
          <View style={{ paddingLeft: 10 }}>
            <Lock size={14} color={C.muted} />
          </View>
          <TextInput
            accessibilityLabel="Password"
            value={password}
            onChangeText={Pass}
            placeholder={
              register ? "Minimum 6 characters" : "Enter your password"
            }
            placeholderTextColor="#7c897d"
            secureTextEntry={!showPass}
            autoCapitalize="none"
            autoComplete={register ? "new-password" : "current-password"}
            textContentType={register ? "newPassword" : "password"}
            importantForAutofill="yes"
            selectionColor={C.green}
            cursorColor={C.green}
            underlineColorAndroid="transparent"
            onSubmitEditing={() => {
              if (!register) submit();
            }}
            style={{
              flex: 1,
              paddingHorizontal: 9,
              paddingVertical: tight ? 6 : 8,
              fontFamily: "Satoshi",
              fontSize: tight ? 14 : 14.5,
              color: C.ink,
              backgroundColor: "transparent",
              includeFontPadding: false,
              minWidth: 0,
            }}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Toggle password visibility"
            onPress={() => setShowPass((s) => !s)}
            style={{
              width: 36,
              height: 36,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {showPass ? (
              <EyeOff size={16} color={C.muted} />
            ) : (
              <Eye size={16} color={C.muted} />
            )}
          </Pressable>
        </View>
      </View>

      {register && (
        <Input
          compact={compact}
          label="Confirm password"
          placeholder="Re-enter password"
          value={confirm}
          onChange={Confirm}
          secureTextEntry={!showPass}
          autoCapitalize="none"
          autoComplete="new-password"
          textContentType="newPassword"
          onSubmitEditing={submit}
        />
      )}

      <View
        style={[
          row,
          { justifyContent: "space-between", flexWrap: "wrap", gap: 8 },
        ]}
      >
        <Toggle
          value={remember}
          onValueChange={setRemember}
          label="Save password on this device"
        />
        {hasSaved && !register && (
          <Pressable
            accessibilityRole="button"
            onPress={async () => {
              P("");
              Pass("");
              setHasSaved(false);
              await clearLocalCredentials();
            }}
          >
            <T size={12} bold color={C.green}>
              Clear saved
            </T>
          </Pressable>
        )}
      </View>

      {!!err && (
        <View
          style={[
            row,
            {
              gap: 8,
              padding: 10,
              borderRadius: 10,
              backgroundColor: "#f9eae5",
            },
          ]}
        >
          <AlertCircle size={16} color="#9a3a2d" />
          <T
            color="#9a3a2d"
            size={13}
            accessibilityRole="alert"
            style={{ flex: 1 }}
          >
            {err}
          </T>
        </View>
      )}

      <Button
        primary
        small={tight}
        icon={ArrowRight}
        label={
          busy ? "Please wait…" : register ? "Create account" : "Sign in"
        }
        disabled={busy}
        onPress={submit}
        style={{ width: "100%" }}
      />
      </View>
    </Scene>
  );

  return (
    <View
      style={{
        alignSelf: "center",
        width: "100%",
        maxWidth: 440,
        marginVertical: 0,
      }}
    >
      {Platform.OS === "web" ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          {formContent}
        </form>
      ) : (
        formContent
      )}
    </View>
  );
}
