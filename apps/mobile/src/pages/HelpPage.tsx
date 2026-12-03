import React from "react";
import { View } from "react-native";
import { LifeBuoy } from "lucide-react-native";
import { PageHeading } from "../components/PageHeading";
import { T, C, card, Button } from "../components/ui";
import type { WorkspaceController } from "../state/controller";

export default function HelpPage({
  workspace,
}: {
  workspace: WorkspaceController;
}) {
  const { go } = workspace;
  return (
    <View style={{ gap: 14 }}>
      <PageHeading title="Help & support" icon={LifeBuoy} />
      {[
        [
          "How do I record a crop?",
          "Open Farm & crops and choose Create record. Select the farmer, then enter land, season and activity details.",
          "Farm & crops",
        ],
        [
          "How do I rent equipment?",
          "Find a listing in Rental marketplace. Open the equipment and select Request booking.",
          "Rental marketplace",
        ],
        [
          "Where are my payments?",
          "Open a booking to see its payment, outstanding balance and printable receipt.",
          "Bookings",
        ],
        [
          "How do I sign in or register?",
          "Open Sign in and enter your 10-digit mobile number and password. No OTP is required.",
          "Login",
        ],
      ].map(([h, t, p]) => (
        <View key={h} style={[card, { padding: 18, gap: 10 }]}>
          <T size={17} bold>
            {h}
          </T>
          <T color={C.muted}>{t}</T>
          <Button label={p === "Login" ? "Sign in" : p} onPress={() => go(p as any)} />
        </View>
      ))}
    </View>
  );
}
