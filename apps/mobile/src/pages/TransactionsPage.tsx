import React from "react";
import { View } from "react-native";
import { Wallet } from "lucide-react-native";
import { T, C, row, IconBox } from "../components/ui";
import { RecordCollection } from "../components/RecordCollection";
import type { RecordActions } from "@doomfarm/domain/types";
import { rupee } from "@doomfarm/domain/data";

export default function TransactionsPage(props: RecordActions) {
  return (
    <RecordCollection
      page="Transactions"
      tiles={false}
      {...props}
      renderRecord={(r) => {
        const farmerName = props.d.Farmers.find(
          (f) => f.id === r.farmer,
        )?.name;
        const isExpense = r.type === "Expense";
        return (
          <View style={[row, { gap: 12 }]}>
            <IconBox
              icon={Wallet}
              bg={isExpense ? "#f4e4d2" : C.sage}
              fg={isExpense ? "#8d532b" : C.green}
            />
            <View style={{ flex: 1, gap: 4, minWidth: 0 }}>
              <T bold size={16}>
                {r.name}
              </T>
              <T size={12} color={C.muted}>
                {[r.type, r.method, r.date, farmerName]
                  .filter(Boolean)
                  .join(" · ")}
              </T>
            </View>
            <T bold color={isExpense ? "#8d532b" : C.green}>
              {(isExpense ? "−" : "+") + rupee(r.amount)}
            </T>
          </View>
        );
      }}
    />
  );
}
