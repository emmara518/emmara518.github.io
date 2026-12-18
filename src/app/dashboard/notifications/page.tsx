import { redirect } from "next/navigation";

/** Notifications moved to /notifications; old links and stored notifications
 *  still point at the dashboard path, so keep it working as a permanent redirect. */
export default function DashboardNotificationsRedirect() {
  redirect("/notifications");
}
