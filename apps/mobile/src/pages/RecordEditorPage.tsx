import { Input, Choices, Sheet } from "../components/Fields";
import type { Draft, Workspace, RecordKind, Role } from "@doomfarm/domain/types";
import React, { useState } from "react";
import { View, Pressable } from "react-native";
import { Paperclip, Save, MapPin, Trash2 } from "lucide-react-native";
import * as Picker from "expo-document-picker";
import * as Location from "expo-location";
import { T, C, Button, row, Toggle } from "../components/ui";
import {
  fields,
  dateKey,
  rupee,
  extractPhoneDigits,
  isValidPhone,
} from "@doomfarm/domain/data";
import { hasBookingConflict } from "@doomfarm/domain/finance";
import { upload } from "../services/backend";

export function Form({
  kind,
  initial = {},
  d,
  uid,
  role,
  onSave,
  onClose,
}: {
  kind: RecordKind;
  initial?: Draft;
  d: Workspace;
  uid: string;
  role: Role;
  onSave: (kind: RecordKind, row: Draft) => Promise<void>;
  onClose: () => void;
}) {
  const spec = fields[kind] || [];
  const [v, set] = useState<Draft>(() => {
    const defaults: Record<string, any> = {};
    for (const [k, , type] of spec) {
      if (Array.isArray(type)) defaults[k] = type[0];
      if (type === "date" && ["date", "start", "end", "verified"].includes(k)) {
        defaults[k] = dateKey();
      }
    }
    return {
      ...defaults,
      ...(kind === "Bookings"
        ? { units: 1, delivery: 0, deposit: 0, paid: 0, status: "Requested" }
        : {}),
      ...initial,
    };
  });
  const [err, error] = useState("");
  const [busy, setBusy] = useState(false);
  const [pick, setPick] = useState("");

  const change = (k: string, x: any) => set((a) => ({ ...a, [k]: x }));

  const machine = d.Equipment.find((e) => e.id === v.equipment);
  const manager =
    role === "Administrator" ||
    (uid !== "guest" && machine?._owner === uid);
  const effectiveRate = initial.id
    ? Number(v.rate ?? machine?.rate ?? 0)
    : Number(machine?.rate ?? 0);
  const total =
    effectiveRate * (Number(v.units) || 0) + (Number(v.delivery) || 0);

  async function save() {
    setBusy(true);
    error("");
    try {
      const copy: Draft = { ...v };
      for (const [k, label, t] of spec) {
        if (
          t === "date" &&
          v[k] &&
          (!/^\d{4}-\d{2}-\d{2}$/.test(String(v[k])) ||
            !Number.isFinite(Date.parse(String(v[k]))) ||
            new Date(v[k] + "T12:00:00Z").toISOString().slice(0, 10) !== v[k])
        ) {
          throw Error(label + " must use YYYY-MM-DD.");
        }
        if ((t === "number" || t === "coordinate") && v[k] !== undefined) {
          if (String(v[k]).trim() === "") {
            copy[k] = "";
          } else {
            copy[k] = Number(v[k]);
            if (
              !Number.isFinite(copy[k]) ||
              (t === "number" && Number(copy[k]) < 0)
            ) {
              throw Error("Check " + label.toLowerCase());
            }
          }
        }
      }

      if (kind !== "Bookings" && !String(v.name || "").trim()) {
        throw Error("Enter a name or description.");
      }

      if (v.phone && String(v.phone).trim() !== "") {
        if (!isValidPhone(String(v.phone))) {
          throw Error("Enter a valid 10-digit mobile number.");
        }
        copy.phone = extractPhoneDigits(String(v.phone));
      }

      if (kind === "Bookings") {
        if (
          !machine ||
          !String(v.customer || "").trim() ||
          !v.start ||
          !v.end ||
          String(v.end) < String(v.start) ||
          !(Number(v.units) > 0) ||
          Number(v.paid || 0) > total
        ) {
          throw Error(
            "Check customer, equipment, dates, quantity and payment.",
          );
        }

        if (!initial.id && (!machine.listed || machine.condition === "Under repair")) {
          throw Error("Selected equipment is unavailable for booking.");
        }

        if (
          ["Requested", "Approved", "Active", "Overdue"].includes(
            String(v.status || "Requested"),
          ) &&
          hasBookingConflict(
            d,
            machine.id,
            String(v.start),
            String(v.end),
            String(v.id || ""),
          )
        ) {
          throw Error("Another confirmed booking covers these dates.");
        }

        Object.assign(copy, {
          name: machine.name,
          rate: effectiveRate,
          total,
        });

        if (!manager && !initial.id) {
          Object.assign(copy, {
            paid: 0,
            deposit: 0,
            delivery: 0,
            status: "Requested",
            total: Number(machine.rate || 0) * Number(v.units),
          });
        }
      }

      if (kind === "Equipment" && v.listed && !(Number(v.rate) > 0)) {
        throw Error("Enter a rental rate before listing equipment.");
      }

      if (kind === "Farm & crops" && !v.farmer) {
        throw Error(
          d.Farmers.length
            ? "Select the farmer for this record."
            : "Add a farmer record first before logging crops.",
        );
      }

      if (kind === "Transactions" && !(Number(v.amount) > 0)) {
        throw Error("Enter an amount greater than zero.");
      }

      if (
        kind === "Equipment" &&
        Number(v.maintenance || 0) !== Number(initial.maintenance || 0)
      ) {
        copy.maintenanceDate = dateKey();
      }

      if (
        kind === "Government schemes" &&
        (!/^https:\/\/([\w-]+\.)+(gov\.in|nic\.in)\//i.test(
          String(v.source || ""),
        ) ||
          !v.verified ||
          String(v.verified) > dateKey())
      ) {
        throw Error(
          "Enter a verified official .gov.in or .nic.in source and verification date.",
        );
      }

      await onSave(kind, copy);
      onClose();
    } catch (e: any) {
      error(e?.message || "Failed to save record.");
    } finally {
      setBusy(false);
    }
  }

  async function attach() {
    try {
      const r = await Picker.getDocumentAsync({
        type: ["image/jpeg", "image/png", "image/webp", "application/pdf"],
        copyToCacheDirectory: true,
      });
      if (r.canceled) return;
      const f = r.assets[0];
      if ((f.size || 0) > 5 * 1024 * 1024) {
        throw Error("Choose a file smaller than 5 MB.");
      }
      setBusy(true);
      const a = await upload(uid, f);
      change("files", [...(v.files || []), a]);
    } catch (e: any) {
      error(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet
      title={
        (initial.id ? "Edit " : "New ") +
        ({
          Farmers: "farmer",
          Equipment: "equipment",
          Bookings: "booking",
          "Farm & crops": "farm record",
          Transactions: "transaction",
          "Government schemes": "scheme",
        }[kind] || kind)
      }
      onClose={onClose}
    >
      {spec
        .filter(([k]) => {
          if (kind !== "Bookings") return true;
          if (initial.id && k === "equipment") return false;
          if (
            !manager &&
            ["paid", "deposit", "delivery", "status", "method"].includes(k)
          ) {
            return false;
          }
          return true;
        })
        .map(([k, label, type]) => {
          const opts: (string | [string, string])[] | null = Array.isArray(type)
            ? (type as string[])
            : type === "farmer"
              ? [
                  ...(kind === "Transactions"
                    ? ([["", "None (General)"]] as [string, string][])
                    : []),
                  ...d.Farmers.map(
                    (f) => [f.id, f.name] as [string, string],
                  ),
                ]
              : type === "equipment"
                ? d.Equipment.filter(
                    (e) =>
                      (e.listed && e.condition !== "Under repair") ||
                      e.id === initial.equipment,
                  ).map(
                    (e) =>
                      [e.id, e.name + " · " + (e.location || "India")] as [
                        string,
                        string,
                      ],
                  )
                : null;

          if (opts) {
            return (
              <View key={k} style={{ gap: 4 }}>
                <T bold size={12}>
                  {label}
                </T>
                {type === "equipment" || type === "farmer" ? (
                  <>
                    {opts.length === 0 ? (
                      <T size={12.5} color="#a13d32">
                        {type === "farmer"
                          ? "No farmer records yet. Add a farmer first."
                          : "No listed equipment available."}
                      </T>
                    ) : (
                      <>
                        <Button
                          small
                          label={
                            opts.find((x) =>
                              Array.isArray(x) ? x[0] === v[k] : x === v[k],
                            )?.[1] || "Select " + label.toLowerCase()
                          }
                          onPress={() => setPick(pick === k ? "" : k)}
                        />
                        {pick === k && (
                          <Choices
                            compact
                            items={opts}
                            value={String(v[k] ?? "")}
                            onChange={(x) => {
                              if (k === "equipment") {
                                const eq = d.Equipment.find((e) => e.id === x);
                                set((a) => ({
                                  ...a,
                                  equipment: x,
                                  rate: eq?.rate,
                                }));
                              } else {
                                change(k, x);
                              }
                              setPick("");
                            }}
                          />
                        )}
                      </>
                    )}
                  </>
                ) : (
                  <Choices
                    compact
                    items={opts}
                    value={String(v[k] ?? "")}
                    onChange={(x) => change(k, x)}
                  />
                )}
              </View>
            );
          }

          return (
            <Input
              compact
              key={k}
              label={label}
              value={String(v[k] ?? "")}
              placeholder={
                type === "date"
                  ? "YYYY-MM-DD"
                  : k === "phone"
                    ? "10-digit mobile number"
                    : ""
              }
              number={type === "number" || type === "coordinate"}
              keyboardType={
                k === "phone"
                  ? "number-pad"
                  : type === "number" || type === "coordinate"
                    ? "decimal-pad"
                    : "default"
              }
              onChange={(x) => change(k, x)}
            />
          );
        })}

      {kind === "Equipment" && (
        <>
          <Toggle
            value={!!v.listed}
            onValueChange={(x) => change("listed", x)}
            label="List for rent"
          />
          <Button
            small
            icon={MapPin}
            label="Use current location"
            onPress={async () => {
              try {
                const p = await Location.requestForegroundPermissionsAsync();
                if (!p.granted) {
                  throw Error("Location permission is required.");
                }
                const l = await Location.getCurrentPositionAsync({});
                set((a) => ({
                  ...a,
                  lat: l.coords.latitude,
                  lng: l.coords.longitude,
                }));
              } catch (e: any) {
                error(e.message);
              }
            }}
          />
        </>
      )}

      {["Equipment", "Farmers", "Farm & crops", "Transactions"].includes(
        kind,
      ) && (
        <View style={{ gap: 6 }}>
          <Button
            small
            label="Attach photo or document"
            icon={Paperclip}
            onPress={attach}
            disabled={busy}
          />
          {v.files?.map((f, i) => (
            <View
              key={i}
              style={[
                row,
                {
                  justifyContent: "space-between",
                  paddingHorizontal: 10,
                  paddingVertical: 6,
                  borderRadius: 8,
                  backgroundColor: "#f3f6ee",
                },
              ]}
            >
              <T size={13} style={{ flex: 1 }} numberOfLines={1}>
                {f.name}
              </T>
              <Pressable
                accessibilityLabel="Remove attachment"
                onPress={() =>
                  change(
                    "files",
                    (v.files || []).filter((_, idx) => idx !== i),
                  )
                }
                style={{ padding: 4 }}
              >
                <Trash2 size={15} color="#9a3a2d" />
              </Pressable>
            </View>
          ))}
        </View>
      )}

      {kind === "Bookings" && (
        <T bold>
          {"Rental total " +
            rupee(total) +
            " · Balance " +
            rupee(Math.max(0, total - (Number(v.paid) || 0)))}
        </T>
      )}

      {!!err && (
        <T accessibilityRole="alert" color="#a13d32">
          {err}
        </T>
      )}

      <Button
        primary
        disabled={busy}
        icon={Save}
        label={busy ? "Saving…" : "Save"}
        onPress={save}
      />
    </Sheet>
  );
}
