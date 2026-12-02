"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import SvgIcon from "./SvgIcon";

const destinations = [
  { href: "/ebook", label: "Ebook", icon: "book-open" },
];
export default function StoreChrome({ children }) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [showTop, setShowTop] = useState(false);
  const [toast, setToast] = useState(null);
  useEffect(() => {
    const onScroll = () => setShowTop(window.scrollY > 320);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  useEffect(() => {
    const onToast = (event) => {
      const detail = event.detail || {};
      setToast({ id: Date.now(), message: String(detail.message || ""), type: detail.type || "success" });
    };
    window.addEventListener("df-store-toast", onToast);
    return () => window.removeEventListener("df-store-toast", onToast);
  }, []);
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);
  useEffect(() => { setMenuOpen(false); }, [pathname]);
  return <>
    {children}
    <footer className="df-store-global-footer"><div className="df-store-global-footer__inner"><span>© {new Date().getFullYear()} DV FAMILY STORE</span><div className="df-store-global-footer__contact"><strong>Kontak Kami :</strong><a href="https://wa.me/6285141320943" target="_blank" rel="noopener noreferrer"><SvgIcon name="whatsapp" size="18px"/> WhatsApp</a><a href="https://t.me/dajjalf4mily" target="_blank" rel="noopener noreferrer"><SvgIcon name="telegram" size="18px"/> Telegram</a></div></div></footer>
    {toast ? <div className="df-store-toast-layer" aria-live="polite" aria-atomic="true">
      <div key={toast.id} className={"df-store-toast df-store-toast--" + toast.type} role={toast.type === "error" ? "alert" : "status"}>
        <SvgIcon name={toast.type === "error" ? "alert-circle" : toast.type === "info" ? "info" : toast.type === "warning" ? "alert" : "check-circle"} size="20px"/>
        <span>{toast.message}</span>
        <button type="button" aria-label="Tutup notifikasi" onClick={() => setToast(null)}><SvgIcon name="close" size="16px"/></button>
        <span className="df-store-toast__timer" aria-hidden="true"/>
      </div>
    </div> : null}
    {showTop ? <button type="button" className="df-store-back-top" aria-label="Kembali ke atas" title="Kembali ke atas" onClick={() => window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })}><SvgIcon name="arrow-up" size="22px"/></button> : null}
    <nav className="df-store-bottom-nav" aria-label="Navigasi Store">
      <div className="df-store-bottom-nav__inner">
        <div className="df-store-nav-menu">
          {menuOpen ? <button className="df-store-menu-backdrop" type="button" aria-label="Tutup kategori" onClick={() => setMenuOpen(false)}/> : null}
          {menuOpen ? <div className="df-store-category-menu">
            <span className="df-store-category-menu__title">Jelajahi kategori</span>
            {destinations.map(item => <Link href={item.href} key={item.href} className="df-store-category-menu__item"><SvgIcon name={item.icon} size="19px"/><span>{item.label}</span></Link>)}
          </div> : null}
          <button type="button" className={"df-store-nav-item" + (menuOpen ? " is-active" : "")} aria-expanded={menuOpen} aria-haspopup="menu" onClick={() => setMenuOpen(value => !value)}>
            <SvgIcon name="menu" size="22px"/><span>Kategori</span>
          </button>
        </div>
        <Link href="/cart" className={"df-store-nav-item" + (pathname === "/cart" ? " is-active" : "")} aria-current={pathname === "/cart" ? "page" : undefined}>
          <SvgIcon name="shopping-cart" size="22px"/><span>Keranjang</span>
        </Link>
        <Link href="/orders" className={"df-store-nav-item" + (pathname === "/orders" ? " is-active" : "")} aria-current={pathname === "/orders" ? "page" : undefined}>
          <SvgIcon name="clipboard-list" size="22px"/><span>Pesanan saya</span>
        </Link>
      </div>
    </nav>
  </>;
}
