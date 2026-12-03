import { Input, Choices, Sheet } from "../components/Fields";
import React, { useState, useEffect } from "react";
import { Image, View, Platform, Linking } from "react-native";
import {
  FileText,
  Download,
  ExternalLink,
  Bookmark,
  CalendarPlus,
  Pencil,
  Trash2,
  CheckCircle2,
  IndianRupee,
  Play,
  Flag,
} from "lucide-react-native";
import { T, C, Button, row, Tag } from "../components/ui";
import { fields, rupee } from "@doomfarm/domain/data";
import { attachmentUrl } from "../services/backend";
import { currentStatus, hasBookingConflict } from "@doomfarm/domain/finance";
import { download } from "../services/export";
import type {
  Draft,
  FarmRecord,
  RecordKind,
  Role,
  Workspace,
} from "@doomfarm/domain/types";

function Photo({ file }) {
  const [uri, set] = useState(file.uri);
  useEffect(() => {
    let active = true;
    attachmentUrl(file)
      .then((u) => {
        if (active && u) set(u);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [file.path, file.uri]);
  return uri ? (
    <Image
      accessibilityLabel={file.name}
      source={{ uri }}
      resizeMode="contain"
      style={{
        width: "100%",
        height: 180,
        backgroundColor: C.bg,
        borderRadius: 8,
      }}
    />
  ) : null;
}

const currencyKeys = new Set([
  "rate",
  "total",
  "paid",
  "deposit",
  "delivery",
  "amount",
  "maintenance",
]);

export function Detail({
  kind,
  r,
  d,
  edit,
  uid,
  role,
  save,
  remove,
  close,
  notify,
}: {
  kind: RecordKind;
  r: FarmRecord;
  d: Workspace;
  edit: (kind: RecordKind, initial?: Draft) => void;
  uid: string;
  role: Role;
  save: (kind: RecordKind, input: Draft) => Promise<void>;
  remove: (kind: RecordKind, id: string) => Promise<void>;
  close: () => void;
  notify: (msg: string) => void;
}) {
  const [busy, B] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [paying, setPaying] = useState(false);
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState(r.method || "Cash");

  const eq = d.Equipment.find((e) => e.id === r.equipment);
  const manager =
    role === "Administrator" || (uid !== "guest" && eq?._owner === uid);

  const canEdit =
    role === "Administrator" ||
    (kind !== "Government schemes" &&
      (kind === "Bookings"
        ? manager ||
          ((r._owner === uid || uid === "guest") && r.status === "Requested")
        : kind === "Equipment"
          ? role !== "Farmer" && (r._owner === uid || uid === "guest")
          : r._owner === uid || uid === "guest"));

  const canDelete =
    role === "Administrator" ||
    (kind === "Government schemes"
      ? false
      : kind === "Bookings"
        ? manager ||
          ((r._owner === uid || uid === "guest") &&
            ["Requested", "Cancelled"].includes(r.status || ""))
        : kind === "Equipment"
          ? role !== "Farmer" && (r._owner === uid || uid === "guest")
          : r._owner === uid || uid === "guest");

  const app = d.Applications.find(
    (a) => a.scheme === r.id && (a._owner === uid || uid === "guest"),
  );

  const act = async (fn: () => Promise<void>) => {
    B(true);
    try {
      await fn();
    } catch (e: any) {
      notify(e?.message || "Action failed.");
    } finally {
      B(false);
    }
  };

  const bookingBalance = Math.max(
    0,
    Number(r.total || 0) - Number(r.paid || 0),
  );
  const bookingStatus = kind === "Bookings" ? currentStatus(r) : r.status;

  return (
    <Sheet title={r.name || kind} onClose={close}>
      {Object.entries(r)
        .filter(
          ([k, v]) =>
            !k.startsWith("_") &&
            ![
              "id",
              "name",
              "files",
              "equipment",
              "scheme",
              "source",
              "link",
              "farmer",
              "payments",
              "paymentDate",
              "maintenanceDate",
              "recordId",
              "recordKind",
              "timestamp",
              "read",
            ].includes(k) &&
            v !== "" &&
            v != null,
        )
        .map(([k, v]) => {
          const label =
            fields[kind]?.find((f) => f[0] === k)?.[1] ||
            k[0].toUpperCase() + k.slice(1);
          const displayVal =
            k === "status" && kind === "Bookings"
              ? bookingStatus
              : currencyKeys.has(k)
                ? rupee(v)
                : typeof v === "boolean"
                  ? v
                    ? "Yes"
                    : "No"
                  : String(v);
          const longValue = displayVal.length > 34;

          return (
            <View
              key={k}
              style={{
                flexDirection: longValue ? "column" : "row",
                gap: longValue ? 4 : 12,
                justifyContent: "space-between",
                borderBottomWidth: 1,
                borderColor: C.line,
                paddingBottom: 8,
              }}
            >
              <T size={13} color={C.muted}>
                {label}
              </T>
              {k === "status" ? (
                <Tag
                  tone={
                    displayVal === "Overdue" || displayVal === "Cancelled"
                      ? "red"
                      : displayVal === "Requested"
                        ? "gold"
                        : "green"
                  }
                >
                  {displayVal}
                </Tag>
              ) : (
                <T
                  style={{
                    flexShrink: 1,
                    textAlign: longValue ? "left" : "right",
                  }}
                >
                  {displayVal}
                </T>
              )}
            </View>
          );
        })}

      {r.farmer && (
        <View
          style={[
            row,
            {
              justifyContent: "space-between",
              borderBottomWidth: 1,
              borderColor: C.line,
              paddingBottom: 8,
            },
          ]}
        >
          <T size={13} color={C.muted}>
            Farmer
          </T>
          <T>{d.Farmers.find((f) => f.id === r.farmer)?.name || "—"}</T>
        </View>
      )}

      {r.files
        ?.filter((f) => f.mime?.startsWith("image/"))
        .map((f, i) => <Photo file={f} key={i} />)}

      {r.files?.map((f, i) => (
        <Button
          key={i}
          icon={FileText}
          label={f.name}
          onPress={() =>
            act(async () => {
              const u = await attachmentUrl(f);
              if (!u) throw Error("Attachment unavailable.");
              if (Platform.OS === "web" && u.startsWith("data:")) {
                const a = document.createElement("a");
                a.href = u;
                a.download = f.name;
                a.click();
              } else {
                await Linking.openURL(u);
              }
            })
          }
        />
      ))}

      {kind === "Government schemes" && (
        <>
          <T size={13} color={C.muted}>
            {r.deadline
              ? "Deadline · " + r.deadline
              : "Deadline unspecified in the cited source."}
          </T>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {!!r.source && (
              <Button
                icon={ExternalLink}
                label="Official source"
                onPress={() => Linking.openURL(r.source!)}
              />
            )}
            {!!r.link && (
              <Button
                icon={ExternalLink}
                label="Official application portal"
                onPress={() => Linking.openURL(r.link!)}
              />
            )}
          </View>
          <Button
            disabled={busy}
            icon={Bookmark}
            label={app?.bookmark ? "Remove bookmark" : "Bookmark scheme"}
            onPress={() =>
              act(() =>
                save("Applications", {
                  ...app,
                  name: r.name,
                  scheme: r.id,
                  bookmark: !app?.bookmark,
                  status: app?.status || "Saved",
                }),
              )
            }
          />
          <View style={{ gap: 6 }}>
            <T bold>My application status</T>
            <Choices
              items={["Saved", "Preparing", "Submitted", "Approved", "Rejected"]}
              value={app?.status}
              onChange={(status) =>
                act(() =>
                  save("Applications", {
                    ...app,
                    scheme: r.id,
                    name: r.name,
                    bookmark: app?.bookmark ?? true,
                    status,
                  }),
                )
              }
            />
          </View>
        </>
      )}

      {kind === "Equipment" &&
        r.listed &&
        (r.condition === "Under repair" ? (
          <T color="#9a3a2d" size={13} bold>
            Currently under repair — unavailable for booking.
          </T>
        ) : (
          <Button
            primary
            icon={CalendarPlus}
            label="Request booking"
            onPress={() => edit("Bookings", { equipment: r.id })}
          />
        ))}

      {kind === "Bookings" && (
        <View style={{ gap: 10 }}>
          {!!r.payments?.length && (
            <View style={{ gap: 4 }}>
              <T bold size={13}>
                Payment history
              </T>
              {r.payments.map((p, i) => (
                <T key={i} size={13} color={C.muted}>
                  {p.date + " · " + p.method + " · " + rupee(p.amount)}
                </T>
              ))}
            </View>
          )}
          <T bold size={15}>
            {"Outstanding balance · " + rupee(bookingBalance)}
          </T>

          {manager && (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {r.status === "Requested" && (
                <Button
                  primary
                  disabled={busy}
                  icon={CheckCircle2}
                  label="Approve booking"
                  onPress={() =>
                    act(async () => {
                      if (
                        hasBookingConflict(
                          d,
                          r.equipment,
                          r.start,
                          r.end,
                          r.id,
                        )
                      ) {
                        throw Error(
                          "Cannot approve: another booking overlaps these dates.",
                        );
                      }
                      await save(kind, { ...r, status: "Approved" });
                    })
                  }
                />
              )}
              {r.status === "Approved" && (
                <Button
                  primary
                  disabled={busy}
                  icon={Play}
                  label="Mark active"
                  onPress={() =>
                    act(() => save(kind, { ...r, status: "Active" }))
                  }
                />
              )}
              {["Active", "Overdue"].includes(bookingStatus || "") && (
                <Button
                  primary
                  disabled={busy}
                  icon={Flag}
                  label="Mark completed"
                  onPress={() =>
                    act(() => save(kind, { ...r, status: "Completed" }))
                  }
                />
              )}
              {bookingBalance > 0 && bookingStatus !== "Cancelled" && (
                <Button
                  disabled={busy}
                  icon={IndianRupee}
                  label="Record payment"
                  onPress={() => {
                    setPayAmount(String(bookingBalance));
                    setPaying(!paying);
                  }}
                />
              )}
            </View>
          )}

          {paying && manager && (
            <View
              style={{
                padding: 12,
                borderRadius: 12,
                backgroundColor: "#f3f6ee",
                gap: 10,
              }}
            >
              <Input
                label="Payment amount (₹)"
                number
                value={payAmount}
                onChange={setPayAmount}
              />
              <Choices
                items={["Cash", "Online"]}
                value={payMethod}
                onChange={setPayMethod}
              />
              <View style={[row, { gap: 8 }]}>
                <Button
                  primary
                  small
                  disabled={busy}
                  label="Save payment"
                  onPress={() =>
                    act(async () => {
                      const amt = Number(payAmount);
                      if (!Number.isFinite(amt) || amt <= 0) {
                        throw Error("Enter a valid payment amount.");
                      }
                      if (amt > bookingBalance) {
                        throw Error("Payment exceeds outstanding balance.");
                      }
                      await save(kind, {
                        ...r,
                        paid: Number(r.paid || 0) + amt,
                        method: payMethod,
                      });
                      setPaying(false);
                    })
                  }
                />
                <Button
                  small
                  label="Cancel"
                  onPress={() => setPaying(false)}
                />
              </View>
            </View>
          )}

          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            <Button
              icon={Download}
              label="Rental receipt PDF"
              onPress={() =>
                act(() =>
                  download(
                    "Rental receipt",
                    [
                      {
                        Customer: r.customer,
                        Equipment: r.name,
                        From: r.start,
                        Return: r.end,
                        Total: r.total,
                        Paid: r.paid,
                        Deposit: r.deposit,
                        Balance: bookingBalance,
                        Method: r.method,
                      },
                    ],
                    "pdf",
                  ),
                )
              }
            />
            {["Requested", "Approved", "Active"].includes(r.status || "") &&
              (manager || r._owner === uid || uid === "guest") && (
                <Button
                  disabled={busy}
                  label="Cancel booking"
                  onPress={() =>
                    act(async () => {
                      await save(kind, { ...r, status: "Cancelled" });
                      close();
                    })
                  }
                />
              )}
          </View>
        </View>
      )}

      {(canEdit || canDelete) && (
        <View
          style={{
            gap: 10,
            paddingTop: 8,
            borderTopWidth: 1,
            borderColor: C.line,
          }}
        >
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {canEdit && fields[kind] && (
              <Button
                icon={Pencil}
                label="Edit"
                onPress={() => edit(kind, r as Draft)}
              />
            )}
            {canDelete && !confirmDelete && (
              <Button
                icon={Trash2}
                label="Delete"
                onPress={() => setConfirmDelete(true)}
                style={{ borderColor: "#e2b8b1" }}
              />
            )}
          </View>

          {confirmDelete && (
            <View
              style={{
                padding: 12,
                borderRadius: 12,
                backgroundColor: "#f9eae5",
                gap: 10,
              }}
            >
              <T size={13} bold color="#9a3a2d">
                Delete this record permanently?
              </T>
              <View style={[row, { gap: 8 }]}>
                <Button
                  primary
                  small
                  disabled={busy}
                  icon={Trash2}
                  label={busy ? "Deleting…" : "Confirm delete"}
                  onPress={() => act(() => remove(kind, r.id))}
                  style={{
                    backgroundColor: "#a23d32",
                    borderColor: "#a23d32",
                  }}
                />
                <Button
                  small
                  label="Cancel"
                  onPress={() => setConfirmDelete(false)}
                />
              </View>
            </View>
          )}
        </View>
      )}
    </Sheet>
  );
}
