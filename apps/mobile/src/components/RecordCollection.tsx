import { PageHeading } from "../components/PageHeading";
import type {
  RecordActions,
  CataloguePage,
  FarmRecord,
} from "@doomfarm/domain/types";
import React, { useState, useMemo } from "react";
import { View, Pressable, useWindowDimensions } from "react-native";
import {
  Plus,
  Download,
  Tractor,
  Users,
  Landmark,
  CalendarDays,
  Leaf,
  Wallet,
  MapPin,
  ChevronLeft,
  ChevronRight,
  SlidersHorizontal,
  X,
  RotateCcw,
} from "lucide-react-native";
import * as Location from "expo-location";
import { T, C, Button, card, row } from "../components/ui";
import { Input, Choices } from "../components/Fields";
import { available, currentStatus } from "@doomfarm/domain/finance";
import {
  dateKey,
  categories,
  statuses,
  shiftMonthDay,
} from "@doomfarm/domain/data";
import { download } from "../services/export";

const icons = {
  Farmers: Users,
  Equipment: Tractor,
  "Government schemes": Landmark,
  "Farm & crops": Leaf,
  Bookings: CalendarDays,
  Transactions: Wallet,
};

function km(a: { latitude: number; longitude: number }, e: FarmRecord) {
  if (e.lat == null || e.lng == null || e.lat === "" || e.lng === "")
    return Infinity;
  const lat = Number(e.lat);
  const lng = Number(e.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return Infinity;
  const rad = Math.PI / 180;
  const dlat = (lat - a.latitude) * rad;
  const dlng = (lng - a.longitude) * rad;
  return (
    12742 *
    Math.asin(
      Math.sqrt(
        Math.sin(dlat / 2) ** 2 +
          Math.cos(a.latitude * rad) *
            Math.cos(lat * rad) *
            Math.sin(dlng / 2) ** 2,
      ),
    )
  );
}

export function RecordCollection({
  page,
  d,
  uid,
  role,
  edit,
  detail,
  notify,
  renderRecord,
  tiles = false,
  go,
}: RecordActions & {
  page: CataloguePage;
  tiles?: boolean;
  go?: (page: any) => void;
  renderRecord: (record: FarmRecord) => React.ReactNode;
}) {
  const { width } = useWindowDimensions();
  const market = page === "Rental marketplace";
  const kind = market ? "Equipment" : page;
  const Icon = icons[kind] || Leaf;
  const small = width < 640;
  const twoCol = tiles && width >= 768;

  // Shared search & drawer toggle
  const [q, Q] = useState("");
  const [opts, O] = useState(false);

  // Page-specific filter states
  const [statusFilter, setStatusFilter] = useState("All");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [availFilter, setAvailFilter] = useState("All");
  const [condFilter, setCondFilter] = useState("All");
  const [districtFilter, setDistrictFilter] = useState("All");
  const [activityFilter, setActivityFilter] = useState("All");
  const [irrigationFilter, setIrrigationFilter] = useState("All");
  const [payStatusFilter, setPayStatusFilter] = useState("All");
  const [methodFilter, setMethodFilter] = useState("All");
  const [periodFilter, setPeriodFilter] = useState("All");
  const [benefitFilter, setBenefitFilter] = useState("All");
  const [sortOrder, setSortOrder] = useState("Default");

  const [place, P] = useState("");
  const [limit, L] = useState("");
  const [cat, A] = useState("");
  const [crop, H] = useState("");
  const [benefit, B] = useState("");
  const [gps, G] = useState<{ latitude: number; longitude: number } | null>(
    null,
  );
  const [day, D] = useState("");
  const [month, M] = useState(
    () => new Date(new Date().getFullYear(), new Date().getMonth(), 1),
  );
  const [calendar, K] = useState(false);

  const farmerNames = useMemo(() => {
    const map = new Map<string, string>();
    for (const f of d.Farmers || []) map.set(f.id, f.name);
    return map;
  }, [d.Farmers]);

  const activeFilterCount =
    (statusFilter !== "All" ? 1 : 0) +
    (categoryFilter !== "All" ? 1 : 0) +
    (availFilter !== "All" ? 1 : 0) +
    (condFilter !== "All" ? 1 : 0) +
    (districtFilter !== "All" ? 1 : 0) +
    (activityFilter !== "All" ? 1 : 0) +
    (irrigationFilter !== "All" ? 1 : 0) +
    (payStatusFilter !== "All" ? 1 : 0) +
    (methodFilter !== "All" ? 1 : 0) +
    (periodFilter !== "All" ? 1 : 0) +
    (benefitFilter !== "All" ? 1 : 0) +
    (sortOrder !== "Default" ? 1 : 0) +
    (place.trim() ? 1 : 0) +
    (limit.trim() ? 1 : 0) +
    (cat.trim() ? 1 : 0) +
    (crop.trim() ? 1 : 0) +
    (benefit.trim() ? 1 : 0) +
    (gps ? 1 : 0) +
    (day ? 1 : 0);

  function resetAllFilters() {
    Q("");
    setStatusFilter("All");
    setCategoryFilter("All");
    setAvailFilter("All");
    setCondFilter("All");
    setDistrictFilter("All");
    setActivityFilter("All");
    setIrrigationFilter("All");
    setPayStatusFilter("All");
    setMethodFilter("All");
    setPeriodFilter("All");
    setBenefitFilter("All");
    setSortOrder("Default");
    P("");
    L("");
    A("");
    H("");
    B("");
    G(null);
    D("");
  }

  const thisMonthPrefix = dateKey().slice(0, 7);
  const lastMonthPrefix = shiftMonthDay(-1, 1).slice(0, 7);

  let rows = (d[kind] || []).filter((r) => {
    if (market && !r.listed) return false;
    if (
      kind === "Equipment" &&
      !market &&
      role !== "Administrator" &&
      uid !== "guest" &&
      r._owner !== uid
    ) {
      return false;
    }
    if (
      kind === "Equipment" &&
      !market &&
      role === "Farmer" &&
      r._owner !== uid
    ) {
      return false;
    }

    if (q.trim()) {
      const needle = q.trim().toLowerCase();
      const fieldHit = Object.entries(r).some(
        ([k, v]) =>
          !k.startsWith("_") &&
          (typeof v === "string" || typeof v === "number") &&
          String(v).toLowerCase().includes(needle),
      );
      const farmerHit =
        r.farmer &&
        (farmerNames.get(r.farmer) || "").toLowerCase().includes(needle);
      const statusHit =
        kind === "Bookings" &&
        currentStatus(r).toLowerCase().includes(needle);
      const availHit =
        kind === "Equipment" &&
        (available(d, r) ? "available" : "unavailable").includes(needle);

      if (!fieldHit && !farmerHit && !statusHit && !availHit) return false;
    }

    if (place.trim()) {
      const pNeedle = place.trim().toLowerCase();
      const hay = [r.location, r.village, r.district, r.state, r.address]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (!hay.includes(pNeedle)) return false;
    }

    if (market || kind === "Equipment") {
      if (availFilter === "Available" && !available(d, r)) return false;
      if (availFilter === "Unavailable" && available(d, r)) return false;
      if (categoryFilter !== "All" && r.category !== categoryFilter)
        return false;
      if (!market && condFilter !== "All" && r.condition !== condFilter)
        return false;
      if (limit.trim() !== "") {
        const maxRate = Number(limit);
        if (Number.isFinite(maxRate) && maxRate >= 0 && Number(r.rate || 0) > maxRate)
          return false;
      }
    }

    if (kind === "Farmers") {
      if (statusFilter !== "All" && r.state !== statusFilter) return false;
      if (districtFilter !== "All" && r.district !== districtFilter)
        return false;
    }

    if (kind === "Farm & crops") {
      if (statusFilter !== "All" && r.season !== statusFilter) return false;
      if (activityFilter !== "All" && r.activity !== activityFilter)
        return false;
      if (irrigationFilter !== "All" && r.irrigation !== irrigationFilter)
        return false;
      if (
        crop.trim() &&
        !(r.crop || "").toLowerCase().includes(crop.trim().toLowerCase())
      )
        return false;
    }

    if (kind === "Bookings") {
      const st = currentStatus(r);
      if (statusFilter !== "All" && st !== statusFilter) return false;
      const balance = Math.max(0, Number(r.total || 0) - Number(r.paid || 0));
      if (
        payStatusFilter === "Balance due" &&
        (balance <= 0 || st === "Cancelled")
      )
        return false;
      if (payStatusFilter === "Paid in full" && balance > 0) return false;
      if (methodFilter !== "All" && r.method !== methodFilter) return false;
      if (day) {
        if (!(r.start && r.end && r.start <= day && r.end >= day))
          return false;
        if (statusFilter !== "Cancelled" && r.status === "Cancelled")
          return false;
      }
    }

    if (kind === "Government schemes") {
      const app = d.Applications.find(
        (a) => a.scheme === r.id && (a._owner === uid || uid === "guest"),
      );
      if (statusFilter === "Bookmarked" && !app?.bookmark) return false;
      if (
        statusFilter === "Applied" &&
        (!app || !["Submitted", "Approved", "Rejected", "Preparing"].includes(app.status || ""))
      )
        return false;
      if (districtFilter !== "All" && r.state !== districtFilter) return false;
      if (benefitFilter !== "All" && r.benefit !== benefitFilter) return false;
      if (
        cat.trim() &&
        !(r.category || "").toLowerCase().includes(cat.trim().toLowerCase())
      )
        return false;
      if (
        crop.trim() &&
        !(r.crop || "").toLowerCase().includes(crop.trim().toLowerCase())
      )
        return false;
      if (
        benefit.trim() &&
        !(r.benefit || "").toLowerCase().includes(benefit.trim().toLowerCase())
      )
        return false;
    }

    if (kind === "Transactions") {
      if (statusFilter !== "All" && r.type !== statusFilter) return false;
      if (methodFilter !== "All" && r.method !== methodFilter) return false;
      if (
        periodFilter === "This month" &&
        !(r.date || "").startsWith(thisMonthPrefix)
      )
        return false;
      if (
        periodFilter === "Last month" &&
        !(r.date || "").startsWith(lastMonthPrefix)
      )
        return false;
    }

    return true;
  });

  if (gps) {
    rows = rows
      .filter((e) => Number.isFinite(km(gps, e)))
      .sort((a, b) => km(gps, a) - km(gps, b));
  } else if (market && sortOrder === "Rate: Low–High") {
    rows = [...rows].sort((a, b) => Number(a.rate || 0) - Number(b.rate || 0));
  } else if (market && sortOrder === "Rate: High–Low") {
    rows = [...rows].sort((a, b) => Number(b.rate || 0) - Number(a.rate || 0));
  }

  const farmerStates = [
    "All",
    ...new Set((d.Farmers || []).map((f) => f.state).filter(Boolean) as string[]),
  ];
  const farmerDistricts = [
    "All",
    ...new Set(
      (d.Farmers || []).map((f) => f.district).filter(Boolean) as string[],
    ),
  ];
  const schemeStates = [
    "All",
    ...new Set(
      (d["Government schemes"] || [])
        .map((s) => s.state)
        .filter(Boolean) as string[],
    ),
  ];
  const schemeBenefits = [
    "All",
    ...new Set(
      (d["Government schemes"] || [])
        .map((s) => s.benefit)
        .filter(Boolean) as string[],
    ),
  ];

  const canAdd =
    !market &&
    (kind !== "Government schemes" || role === "Administrator") &&
    (kind !== "Equipment" || role !== "Farmer");

  return (
    <View style={{ gap: 14, width: "100%", minWidth: 0 }}>
      <PageHeading
        icon={Icon}
        title={
          ({
            Farmers: "Farmer records",
            Equipment: "Equipment inventory",
          } as Record<string, string>)[page] || page
        }
        action={
          canAdd && (
            <Button
              primary
              small={small}
              label={
                kind === "Farmers"
                  ? "Add farmer"
                  : kind === "Equipment"
                    ? "Add equipment"
                    : kind === "Bookings"
                      ? "New booking"
                      : "Create record"
              }
              icon={Plus}
              onPress={() => edit(kind)}
            />
          )
        }
      />

      <View style={[card, { padding: small ? 12 : 16, gap: 12 }]}>
        <View
          style={{
            flexDirection: small ? "column" : "row",
            gap: 8,
            alignItems: small ? "stretch" : "center",
          }}
        >
          <View
            style={{
              flex: small ? undefined : 1,
              width: small ? "100%" : undefined,
              minWidth: 0,
              position: "relative",
              justifyContent: "center",
            }}
          >
            <Input
              placeholder={"Search " + page.toLowerCase()}
              value={q}
              onChange={Q}
              style={{ paddingRight: q ? 36 : 12 }}
            />
            {!!q && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Clear search"
                onPress={() => Q("")}
                style={{
                  position: "absolute",
                  right: 8,
                  width: 30,
                  height: 30,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <X size={16} color={C.muted} />
              </Pressable>
            )}
          </View>

          <View style={[row, { gap: 8, flexWrap: "wrap" }]}>
            <Button
              small={small}
              icon={SlidersHorizontal}
              label={
                activeFilterCount > 0
                  ? `Filters (${activeFilterCount})`
                  : "Filters"
              }
              onPress={() => O(!opts)}
              style={
                opts || activeFilterCount > 0
                  ? { backgroundColor: C.sage, borderColor: "#83a478" }
                  : undefined
              }
            />
            {kind === "Bookings" && (
              <Button
                small={small}
                icon={CalendarDays}
                label={day ? day : "Calendar"}
                onPress={() => K(!calendar)}
                style={
                  calendar || day
                    ? { backgroundColor: C.sage, borderColor: "#83a478" }
                    : undefined
                }
              />
            )}
            {(activeFilterCount > 0 || q.trim() !== "") && (
              <Button
                small={small}
                icon={RotateCcw}
                label="Clear"
                onPress={resetAllFilters}
              />
            )}
            <Button
              icon={Download}
              small
              label="CSV"
              onPress={() =>
                download(page, rows, "csv").catch((e) => notify(e.message))
              }
            />
          </View>
        </View>

        {opts && (
          <View
            style={{
              gap: 12,
              paddingTop: 10,
              borderTopWidth: 1,
              borderColor: C.line,
            }}
          >
            {kind === "Farmers" && (
              <>
                {farmerStates.length > 1 && (
                  <View style={{ gap: 6 }}>
                    <T bold size={12} color={C.muted}>
                      State
                    </T>
                    <Choices
                      items={farmerStates}
                      value={statusFilter}
                      onChange={setStatusFilter}
                    />
                  </View>
                )}
                {farmerDistricts.length > 1 && (
                  <View style={{ gap: 6 }}>
                    <T bold size={12} color={C.muted}>
                      District
                    </T>
                    <Choices
                      items={farmerDistricts}
                      value={districtFilter}
                      onChange={setDistrictFilter}
                    />
                  </View>
                )}
                <Input
                  label="Location, village or district"
                  placeholder="e.g. Nashik, Baramati"
                  value={place}
                  onChange={P}
                />
              </>
            )}

            {kind === "Farm & crops" && (
              <>
                <View style={{ gap: 6 }}>
                  <T bold size={12} color={C.muted}>
                    Season
                  </T>
                  <Choices
                    items={["All", "Rabi", "Kharif", "Zaid"]}
                    value={statusFilter}
                    onChange={setStatusFilter}
                  />
                </View>
                <View style={{ gap: 6 }}>
                  <T bold size={12} color={C.muted}>
                    Activity
                  </T>
                  <Choices
                    items={[
                      "All",
                      "Sowing",
                      "Irrigation",
                      "Harvest",
                      "Sale",
                      "Other",
                    ]}
                    value={activityFilter}
                    onChange={setActivityFilter}
                  />
                </View>
                <View style={{ gap: 6 }}>
                  <T bold size={12} color={C.muted}>
                    Irrigation method
                  </T>
                  <Choices
                    items={["All", "Drip", "Canal", "Rainfed", "Sprinkler", "Well"]}
                    value={irrigationFilter}
                    onChange={setIrrigationFilter}
                  />
                </View>
                <Input
                  label="Crop"
                  placeholder="e.g. Onion, Wheat, Soybean"
                  value={crop}
                  onChange={H}
                />
              </>
            )}

            {(kind === "Equipment" || market) && (
              <>
                <View style={{ gap: 6 }}>
                  <T bold size={12} color={C.muted}>
                    Availability
                  </T>
                  <Choices
                    items={["All", "Available", "Unavailable"]}
                    value={availFilter}
                    onChange={setAvailFilter}
                  />
                </View>
                <View style={{ gap: 6 }}>
                  <T bold size={12} color={C.muted}>
                    Category
                  </T>
                  <Choices
                    items={["All", ...categories]}
                    value={categoryFilter}
                    onChange={setCategoryFilter}
                  />
                </View>
                {!market && (
                  <View style={{ gap: 6 }}>
                    <T bold size={12} color={C.muted}>
                      Condition
                    </T>
                    <Choices
                      items={["All", "Good", "Fair", "Under repair"]}
                      value={condFilter}
                      onChange={setCondFilter}
                    />
                  </View>
                )}
                <Input
                  label="Location"
                  placeholder="e.g. Nashik, Pune, Satara"
                  value={place}
                  onChange={P}
                />
                {market && (
                  <>
                    <Input
                      label="Maximum rate (₹)"
                      placeholder="e.g. 1000"
                      number
                      value={limit}
                      onChange={L}
                    />
                    <View style={{ gap: 6 }}>
                      <T bold size={12} color={C.muted}>
                        Sort by
                      </T>
                      <Choices
                        items={["Default", "Rate: Low–High", "Rate: High–Low"]}
                        value={sortOrder}
                        onChange={setSortOrder}
                      />
                    </View>
                    <Button
                      icon={MapPin}
                      label={gps ? "Clear distance sorting" : "Find near me"}
                      onPress={async () => {
                        if (gps) {
                          G(null);
                          return;
                        }
                        try {
                          if (
                            !(
                              await Location.requestForegroundPermissionsAsync()
                            ).granted
                          ) {
                            throw Error(
                              "Allow location access to sort by distance.",
                            );
                          }
                          G((await Location.getCurrentPositionAsync()).coords);
                        } catch (e: any) {
                          notify(e.message);
                        }
                      }}
                    />
                  </>
                )}
              </>
            )}

            {kind === "Bookings" && (
              <>
                <View style={{ gap: 6 }}>
                  <T bold size={12} color={C.muted}>
                    Booking status
                  </T>
                  <Choices
                    items={["All", ...statuses]}
                    value={statusFilter}
                    onChange={setStatusFilter}
                  />
                </View>
                <View style={{ gap: 6 }}>
                  <T bold size={12} color={C.muted}>
                    Payment status
                  </T>
                  <Choices
                    items={["All", "Balance due", "Paid in full"]}
                    value={payStatusFilter}
                    onChange={setPayStatusFilter}
                  />
                </View>
                <View style={{ gap: 6 }}>
                  <T bold size={12} color={C.muted}>
                    Payment method
                  </T>
                  <Choices
                    items={["All", "Cash", "Online"]}
                    value={methodFilter}
                    onChange={setMethodFilter}
                  />
                </View>
              </>
            )}

            {kind === "Government schemes" && (
              <>
                <View style={{ gap: 6 }}>
                  <T bold size={12} color={C.muted}>
                    Saved & applications
                  </T>
                  <Choices
                    items={["All", "Bookmarked", "Applied"]}
                    value={statusFilter}
                    onChange={setStatusFilter}
                  />
                </View>
                {schemeStates.length > 1 && (
                  <View style={{ gap: 6 }}>
                    <T bold size={12} color={C.muted}>
                      State
                    </T>
                    <Choices
                      items={schemeStates}
                      value={districtFilter}
                      onChange={setDistrictFilter}
                    />
                  </View>
                )}
                {schemeBenefits.length > 1 && (
                  <View style={{ gap: 6 }}>
                    <T bold size={12} color={C.muted}>
                      Benefit type
                    </T>
                    <Choices
                      items={schemeBenefits}
                      value={benefitFilter}
                      onChange={setBenefitFilter}
                    />
                  </View>
                )}
                <Input
                  label="Farmer category"
                  placeholder="e.g. Landholders, Small"
                  value={cat}
                  onChange={A}
                />
                <Input
                  label="Crop"
                  placeholder="e.g. Onion, Wheat"
                  value={crop}
                  onChange={H}
                />
                <Input
                  label="Benefit keyword"
                  placeholder="e.g. Income, Insurance, Subsidy"
                  value={benefit}
                  onChange={B}
                />
              </>
            )}

            {kind === "Transactions" && (
              <>
                <View style={{ gap: 6 }}>
                  <T bold size={12} color={C.muted}>
                    Type
                  </T>
                  <Choices
                    items={["All", "Income", "Expense"]}
                    value={statusFilter}
                    onChange={setStatusFilter}
                  />
                </View>
                <View style={{ gap: 6 }}>
                  <T bold size={12} color={C.muted}>
                    Payment method
                  </T>
                  <Choices
                    items={["All", "Cash", "Online"]}
                    value={methodFilter}
                    onChange={setMethodFilter}
                  />
                </View>
                <View style={{ gap: 6 }}>
                  <T bold size={12} color={C.muted}>
                    Period
                  </T>
                  <Choices
                    items={["All", "This month", "Last month"]}
                    value={periodFilter}
                    onChange={setPeriodFilter}
                  />
                </View>
              </>
            )}
          </View>
        )}

        {calendar && kind === "Bookings" && (
          <View
            style={{
              gap: 10,
              paddingTop: 10,
              borderTopWidth: 1,
              borderColor: C.line,
            }}
          >
            <View
              style={[
                row,
                { gap: 8, justifyContent: "space-between", flexWrap: "wrap" },
              ]}
            >
              <Button
                small
                label="Previous"
                icon={ChevronLeft}
                onPress={() =>
                  M(new Date(month.getFullYear(), month.getMonth() - 1, 1))
                }
              />
              <T bold>
                {month.toLocaleDateString("en-IN", {
                  month: "long",
                  year: "numeric",
                })}
              </T>
              <Button
                small
                label="Next"
                icon={ChevronRight}
                onPress={() =>
                  M(new Date(month.getFullYear(), month.getMonth() + 1, 1))
                }
              />
            </View>
            <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((t) => (
                <T
                  key={t}
                  size={11}
                  color={C.muted}
                  style={{ width: "14.28%", textAlign: "center", paddingBottom: 4 }}
                >
                  {t}
                </T>
              ))}
              {Array.from({ length: month.getDay() }, (_, i) => (
                <View key={"s" + i} style={{ width: "14.28%" }} />
              ))}
              {Array.from(
                {
                  length: new Date(
                    month.getFullYear(),
                    month.getMonth() + 1,
                    0,
                  ).getDate(),
                },
                (_, i) => {
                  const k = dateKey(
                    new Date(month.getFullYear(), month.getMonth(), i + 1),
                  );
                  const hasBooking = d.Bookings.some(
                    (b) =>
                      b.start <= k &&
                      b.end >= k &&
                      b.status !== "Cancelled",
                  );
                  return (
                    <Pressable
                      key={k}
                      onPress={() => D(day === k ? "" : k)}
                      style={{
                        width: "14.28%",
                        alignItems: "center",
                        paddingVertical: 7,
                        borderRadius: 8,
                        backgroundColor: day === k ? C.sage : "transparent",
                      }}
                    >
                      <T bold={day === k}>{String(i + 1)}</T>
                      <View
                        style={{
                          height: 5,
                          width: 5,
                          borderRadius: 3,
                          marginTop: 2,
                          backgroundColor: hasBooking ? C.green : "transparent",
                        }}
                      />
                    </Pressable>
                  );
                },
              )}
            </View>
            {!!day && (
              <View style={[row, { justifyContent: "space-between" }]}>
                <T size={12} color={C.green} bold>
                  {"Showing bookings for " + day}
                </T>
                <Button small label="Clear date" onPress={() => D("")} />
              </View>
            )}
          </View>
        )}
      </View>

      <T color={C.muted} size={12}>
        {rows.length + " records" + (day ? " · " + day : "")}
      </T>

      <View
        style={{
          flexDirection: twoCol ? "row" : "column",
          flexWrap: twoCol ? "wrap" : "nowrap",
          gap: 12,
          width: "100%",
        }}
      >
        {rows.map((r) => (
          <Pressable
            key={r.id}
            accessibilityRole="button"
            onPress={() => detail(kind, r)}
            style={({ pressed }) => [
              card,
              {
                padding: small ? 14 : 16,
                width: twoCol ? undefined : "100%",
                flexBasis: twoCol ? "47%" : undefined,
                flexGrow: twoCol ? 1 : 0,
                minWidth: 0,
                backgroundColor: pressed ? C.sage : C.paper,
              },
            ]}
          >
            {renderRecord(r)}
            {gps && (
              <T size={12} color={C.muted} style={{ marginTop: 6 }}>
                {km(gps, r).toFixed(1) + " km"}
              </T>
            )}
          </Pressable>
        ))}
      </View>

      {!rows.length && (
        <View style={[card, { padding: 20, gap: 10 }]}>
          <T bold>
            {kind === "Equipment" && !market && role === "Farmer"
              ? "Equipment inventory is managed by Equipment owners and Rental operators."
              : "No matching records"}
          </T>
          {kind === "Equipment" && !market && role === "Farmer" && go ? (
            <Button
              primary
              small
              label="Browse rental marketplace"
              onPress={() => go("Rental marketplace")}
            />
          ) : (
            (activeFilterCount > 0 || q.trim() !== "") && (
              <Button
                small
                icon={RotateCcw}
                label="Clear filters"
                onPress={resetAllFilters}
              />
            )
          )}
        </View>
      )}
    </View>
  );
}
