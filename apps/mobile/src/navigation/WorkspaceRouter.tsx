import FarmerRecordsPage from "../pages/FarmerRecordsPage";
import FarmAndCropsPage from "../pages/FarmAndCropsPage";
import EquipmentInventoryPage from "../pages/EquipmentInventoryPage";
import BookingsPage from "../pages/BookingsPage";
import RentalMarketplacePage from "../pages/RentalMarketplacePage";
import GovernmentSchemesPage from "../pages/GovernmentSchemesPage";
import TransactionsPage from "../pages/TransactionsPage";
import React from "react";
import { ActivityIndicator } from "react-native";
import Dashboard from "../pages/DashboardPage";
import { Reports } from "../pages/ReportsPage";
import { Login } from "../pages/PhoneAccessPage";
import { Profile } from "../pages/ProfilePage";
import Notifications from "../pages/NotificationsPage";
import Help from "../pages/HelpPage";
import Admin from "../pages/AdminPage";
import { langNames } from "../components/ui";
import type { WorkspaceController } from "../state/controller";

export default function WorkspaceRouter({
  workspace: w,
}: {
  workspace: WorkspaceController;
}) {
  const { d, uid, role, edit, detail, notify, page, ready, go, profile, signedIn } =
    w;
  if (!ready) return <ActivityIndicator />;

  if (!signedIn) {
    return (
      <Login
        register={page === "Register"}
        onMode={(r) => go(r ? "Register" : "Login")}
        onSignIn={w.signIn}
        onRegister={w.register}
        langName={langNames[w.lang]}
        onLanguage={() => w.L(true)}
      />
    );
  }

  const actions = { d, uid, role, edit, detail, notify };
  switch (page) {
    case "Farmers":
      return <FarmerRecordsPage {...actions} />;
    case "Farm & crops":
      return <FarmAndCropsPage {...actions} />;
    case "Equipment":
      return <EquipmentInventoryPage {...actions} go={go} />;
    case "Bookings":
      return <BookingsPage {...actions} />;
    case "Rental marketplace":
      return <RentalMarketplacePage {...actions} />;
    case "Government schemes":
      return <GovernmentSchemesPage {...actions} />;
    case "Transactions":
      return <TransactionsPage {...actions} />;
    case "Reports":
      return <Reports d={d} go={go} notify={notify} />;
    case "Profile":
      return (
        <Profile
          profile={profile}
          uid={uid}
          update={w.update}
          lang={w.lang}
          setLang={w.Lang}
          logout={w.logout}
          notify={notify}
          syncStatus={w.syncStatus}
          onSync={() => w.syncNow({ force: true, pushLocal: true })}
        />
      );
    case "Notifications":
      return <Notifications workspace={w} />;
    case "Help & support":
      return <Help workspace={w} />;
    case "Admin panel":
      if (role === "Administrator") return <Admin workspace={w} />;
      break;
  }
  return (
    <Dashboard
      data={d}
      go={go}
      edit={edit}
      detail={detail}
      name={profile.name}
      role={role}
      signedIn={signedIn}
    />
  );
}
