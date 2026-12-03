import { PageHeading } from "../components/PageHeading";
import React, { useState, useEffect } from "react";
import { View } from "react-native";
import {
  ShieldCheck,
  LogOut,
  Phone,
  Trash2,
  RefreshCw,
} from "lucide-react-native";
import { T, C, row, card, Button, Tag, langNames } from "../components/ui";
import { Input, Choices } from "../components/Fields";
import {
  loadLocalCredentials,
  clearLocalCredentials,
  APP_VERSION,
  BUILD_NUMBER,
  SCHEMA_VERSION,
} from "../services/backend";

export function Profile({
  profile,
  uid,
  update,
  lang,
  setLang,
  logout,
  notify,
  syncStatus,
  onSync,
}) {
  const [name, N] = useState(profile.name);
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [hasSavedCreds, setHasSavedCreds] = useState(false);

  useEffect(() => {
    N(profile.name);
  }, [profile.name, uid]);

  useEffect(() => {
    let active = true;
    loadLocalCredentials()
      .then((creds) => {
        if (active) setHasSavedCreds(Boolean(creds));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [uid]);

  return (
    <View style={{ gap: 16 }}>
      <PageHeading
        title="Profile"
        icon={ShieldCheck}
        caption={profile.name}
        action={
          <Tag tone={profile.role === "Administrator" ? "gold" : "green"}>
            {profile.role}
          </Tag>
        }
      />

      <View style={[card, { padding: 18, gap: 14 }]}>
        {!!profile.phone && (
          <View
            style={[
              row,
              {
                gap: 10,
                padding: 12,
                borderRadius: 12,
                backgroundColor: "#f3f6ee",
              },
            ]}
          >
            <Phone size={16} color={C.green} />
            <View style={{ flex: 1 }}>
              <T size={11} color={C.muted}>
                Registered mobile number
              </T>
              <T bold size={14}>
                {"+91 " + profile.phone}
              </T>
            </View>
          </View>
        )}

        <Input label="Full name" value={name} onChange={N} />

        <View style={{ gap: 6 }}>
          <T bold size={13}>
            Language
          </T>
          <Choices
            items={langNames}
            value={langNames[lang]}
            onChange={(s) => setLang(langNames.indexOf(s))}
          />
        </View>

        <Button
          primary
          disabled={saving}
          label={saving ? "Saving…" : "Save"}
          onPress={async () => {
            setSaving(true);
            try {
              if (!name.trim()) throw Error("Enter your name.");
              await update({
                name: name.trim(),
                language: lang,
              });
              notify("Profile saved");
            } catch (e: any) {
              notify(e.message);
            } finally {
              setSaving(false);
            }
          }}
        />
      </View>

      <View style={[card, { padding: 18, gap: 12 }]}>
        <View style={[row, { justifyContent: "space-between", flexWrap: "wrap", gap: 8 }]}>
          <T bold size={17}>
            Account
          </T>
          {syncStatus && (
            <Tag
              tone={
                syncStatus.state === "offline"
                  ? "gold"
                  : syncStatus.state === "synced"
                    ? "green"
                    : "green"
              }
            >
              {syncStatus.state === "syncing"
                ? "Syncing…"
                : syncStatus.state === "offline"
                  ? "Offline (local)"
                  : "Synced"}
            </Tag>
          )}
        </View>
        {syncStatus?.lastSyncedAt && (
          <T size={12} color={C.muted}>
            {"All logged-in devices stay synced automatically."}
          </T>
        )}
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
          {onSync && (
            <Button
              icon={RefreshCw}
              disabled={syncing}
              label={syncing ? "Syncing…" : "Sync now"}
              onPress={async () => {
                setSyncing(true);
                try {
                  await onSync();
                } finally {
                  setSyncing(false);
                }
              }}
            />
          )}
          {hasSavedCreds && (
            <Button
              icon={Trash2}
              label="Clear saved password"
              onPress={async () => {
                await clearLocalCredentials();
                setHasSavedCreds(false);
                notify("Saved password cleared");
              }}
            />
          )}
          <Button icon={LogOut} label="Sign out" onPress={() => logout()} />
        </View>
        <T size={11.5} color={C.muted}>
          {`DoomFarm v${APP_VERSION} (Build ${BUILD_NUMBER}) · Schema v${SCHEMA_VERSION}`}
        </T>
      </View>
    </View>
  );
}
