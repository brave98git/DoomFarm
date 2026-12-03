import { dateKey } from "./data";

export const currentStatus = (b) =>
  ["Approved", "Active"].includes(b.status) && b.end < dateKey()
    ? "Overdue"
    : b.status;

export function allReservations(d) {
  const seen = new Set();
  const list = [];
  for (const b of d.Bookings || []) {
    if (seen.has(b.id)) continue;
    seen.add(b.id);
    list.push({
      id: b.id,
      equipment: b.equipment,
      start: b.start,
      end: b.end,
      status: b.status,
    });
  }
  for (const r of d.reservations || []) {
    if (r.id && seen.has(r.id)) continue;
    list.push({
      id: r.id,
      equipment: r.equipment,
      start: r.start_date,
      end: r.end_date,
      status: r.status,
    });
  }
  return list;
}

export function hasBookingConflict(d, equipmentId, start, end, excludeId = "") {
  if (!equipmentId || !start || !end) return false;
  return allReservations(d).some((b) => {
    if (excludeId && b.id === excludeId) return false;
    if (b.equipment !== equipmentId) return false;
    if (!["Approved", "Active", "Overdue"].includes(currentStatus(b)))
      return false;
    return b.start <= end && b.end >= start;
  });
}

export function ledger(d) {
  return [
    ...(d.Transactions || []),
    ...(d.Bookings || []).flatMap((b) => {
      const renter = (d.Equipment || []).some(
        (e) => e.id === b.equipment && e._listing,
      );
      return (
        b.payments?.length
          ? b.payments
          : +b.paid
            ? [{ amount: +b.paid, date: b.paymentDate || b.start }]
            : []
      ).map((p) => ({
        name: b.name,
        type: renter ? "Expense" : "Income",
        amount: +p.amount,
        date: p.date,
        rental: true,
      }));
    }),
    ...(d.Equipment || [])
      .filter((e) => +e.maintenance > 0 && !e._listing)
      .map((e) => ({
        name: e.name,
        type: "Expense",
        amount: +e.maintenance,
        date: e.maintenanceDate || dateKey(),
      })),
  ];
}

export function series(d, n = 6) {
  const entries = ledger(d);
  return Array.from({ length: n }, (_, i) => {
    const m = new Date();
    m.setDate(1);
    m.setMonth(m.getMonth() - n + i + 1);
    const key = dateKey(m).slice(0, 7);
    const items = entries.filter((x) => x.date?.startsWith(key));
    return {
      label: m.toLocaleDateString("en-GB", { month: "short" }),
      income: sum(
        items.filter((x) => x.type === "Income"),
        "amount",
      ),
      expense: sum(
        items.filter((x) => x.type === "Expense"),
        "amount",
      ),
    };
  });
}

export const sum = (list, k) =>
  list.reduce((n, r) => n + (Number(r[k]) || 0), 0);

export const available = (d, e) =>
  Boolean(e.listed) &&
  e.condition !== "Under repair" &&
  !allReservations(d).some(
    (b) =>
      b.equipment === e.id &&
      ["Approved", "Active", "Overdue"].includes(currentStatus(b)) &&
      b.start <= dateKey() &&
      (b.end >= dateKey() || currentStatus(b) === "Overdue"),
  );
