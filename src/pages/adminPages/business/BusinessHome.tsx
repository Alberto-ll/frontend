import { Outlet, useOutletContext } from "react-router";
import "../../../static/css/adminUi.css";

function BusinessHome() {
  const { showNotification } = useOutletContext<{
    showNotification: (
      m: string,
      t: "success" | "error" | "warning" | "info",
    ) => void;
  }>();
  return (
    <div className="admin-home">
      <Outlet context={{ showNotification }} />
    </div>
  );
}

export default BusinessHome;
