"use client";
import { usePathname } from "next/navigation";
import { stripLocalePrefix } from "@/lib/localePath";
import Header from "./Header";
import Footer from "./Footer";
import GlobalSidebar from "./GlobalSidebar";
import { LoginModalProvider } from "./LoginModalProvider";
import AdminShell from "@/app/admin/AdminShell";
export default function RouteChrome({ children, isStoreHost = false }) {
  const pathname = stripLocalePrefix(usePathname() || "/");
  const isImmersiveGame = pathname.startsWith("/games/run-jump") || pathname.startsWith("/games/mamah-ngamuk");
  const isLogin = pathname === "/login";
  const isStore = isStoreHost || pathname === "/store" || pathname.startsWith("/store/");
  let content;
  if (isStore) {
    content = <div className="df-store-shell">{children}</div>;
  } else if (pathname.startsWith("/admin")) {
    content = <AdminShell>{children}</AdminShell>;
  } else if (isImmersiveGame) {
    content = <div className="df-immersive-route">{children}</div>;
  } else if (isLogin) {
    content = <div className="df-site-shell"><Header /><div className="df-site-main">{children}</div></div>;
  } else {
    content = <div className="df-site-shell"><Header /><div className="df-workspace-layout"><GlobalSidebar /><main className="df-workspace-main">{children}</main></div><Footer /></div>;
  }
  return <LoginModalProvider>{content}</LoginModalProvider>;
}
