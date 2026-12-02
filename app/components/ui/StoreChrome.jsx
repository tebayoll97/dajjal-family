"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import SvgIcon from "./SvgIcon";

const menuItems = [
 { href: "/", label: "Beranda", icon: "home" },
 { href: "/orders", label: "Pesanan saya", icon: "clipboard-list" },
 { href: "/cart", label: "Keranjang", icon: "shopping-cart" },
];

export default function StoreChrome({ children }) {
 const pathname=usePathname();
 const [drawerOpen,setDrawerOpen]=useState(false);
 const [showTop,setShowTop]=useState(false);
 const [toast,setToast]=useState(null);
 useEffect(()=>{const onScroll=()=>setShowTop(window.scrollY>320);onScroll();window.addEventListener("scroll",onScroll,{passive:true});return()=>window.removeEventListener("scroll",onScroll)},[]);
 useEffect(()=>{const onToast=e=>{const d=e.detail||{};setToast({id:Date.now(),message:String(d.message||""),type:d.type||"success"})};window.addEventListener("df-store-toast",onToast);return()=>window.removeEventListener("df-store-toast",onToast)},[]);
 useEffect(()=>{if(!toast)return;const timer=window.setTimeout(()=>setToast(null),4000);return()=>window.clearTimeout(timer)},[toast]);
 useEffect(()=>{setDrawerOpen(false)},[pathname]);
 useEffect(()=>{if(!drawerOpen)return;const onKey=e=>{if(e.key==="Escape")setDrawerOpen(false)};document.addEventListener("keydown",onKey);return()=>document.removeEventListener("keydown",onKey)},[drawerOpen]);
 const pageTitle=pathname?.includes("/orders")?"Pesanan saya":pathname?.includes("/cart")?"Keranjang":pathname?.includes("/checkout")?"Checkout":pathname?.includes("/product/")?"Detail produk":"DV FAMILY STORE";
 return <div className="df-store-theme">
  <header className="df-store-mobile-header" aria-label="Header DV FAMILY STORE">
   <button type="button" className="df-store-mobile-header__menu" aria-label="Buka menu" aria-expanded={drawerOpen} aria-controls="df-store-navigation" onClick={()=>setDrawerOpen(v=>!v)}><SvgIcon name="menu" size="22px"/></button>
   <span className="df-store-mobile-header__title"><img src="/store/logo-dv-store.png" alt="" aria-hidden="true"/><span>{pageTitle}</span></span>
   <Link href="/cart" className="df-store-mobile-header__cart" aria-label="Keranjang"><SvgIcon name="shopping-cart" size="19px"/></Link>
  </header>
  <button type="button" className="df-store-drawer-toggle" aria-label="Buka menu" aria-expanded={drawerOpen} aria-controls="df-store-navigation" onClick={()=>setDrawerOpen(v=>!v)}><SvgIcon name="menu" size="22px"/></button>
  {drawerOpen?<button type="button" className="df-store-drawer-backdrop" aria-label="Tutup navigasi" onClick={()=>setDrawerOpen(false)}/>:null}
  <aside id="df-store-navigation" className={"df-store-sidebar"+(drawerOpen?" is-open":"")} aria-label="Navigasi DV FAMILY STORE">
   <button type="button" className="df-store-drawer-close" aria-label="Tutup menu" onClick={()=>setDrawerOpen(false)}><SvgIcon name="close" size="20px"/></button>
   <Link href="/" className="df-store-sidebar-brand"><span className="df-store-sidebar-mark"><img src="/store/logo-dv-store.png" alt="Logo DV FAMILY STORE"/></span><span><strong>DV FAMILY</strong><small>STORE</small></span></Link>
   <section className="df-store-sidebar-group"><h2>Menu Utama</h2><nav>{menuItems.map(item=><Link key={item.href} href={item.href} aria-current={pathname===item.href?"page":undefined}><SvgIcon name={item.icon} size="19px"/><span>{item.label}</span></Link>)}</nav></section>
   <section className="df-store-sidebar-group df-store-sidebar-contact"><h2>Kontak Kami</h2><nav><a href="https://wa.me/6285141320943" target="_blank" rel="noopener noreferrer"><SvgIcon name="whatsapp" size="19px"/><span>WhatsApp</span></a><a href="https://t.me/dajjalf4mily" target="_blank" rel="noopener noreferrer"><SvgIcon name="telegram" size="19px"/><span>Telegram</span></a></nav></section>
  </aside>
  <div className="df-store-content">{children}
   <footer className="df-store-global-footer"><div className="df-store-global-footer__inner"><span>© {new Date().getFullYear()} DV FAMILY STORE</span><div className="df-store-global-footer__contact"><strong>Kontak Kami :</strong><a href="https://wa.me/6285141320943" target="_blank" rel="noopener noreferrer"><SvgIcon name="whatsapp" size="18px"/> WhatsApp</a><a href="https://t.me/dajjalf4mily" target="_blank" rel="noopener noreferrer"><SvgIcon name="telegram" size="18px"/> Telegram</a></div></div></footer>
  </div>
  {toast?<div className="df-store-toast-layer" aria-live="polite" aria-atomic="true"><div key={toast.id} className={"df-store-toast df-store-toast--"+toast.type} role={toast.type==="error"?"alert":"status"}><SvgIcon name={toast.type==="error"?"alert-circle":toast.type==="info"?"info":toast.type==="warning"?"alert":"check-circle"} size="20px"/><span>{toast.message}</span><button type="button" aria-label="Tutup notifikasi" onClick={()=>setToast(null)}><SvgIcon name="close" size="16px"/></button><span className="df-store-toast__timer" aria-hidden="true"/></div></div>:null}
  {showTop?<button type="button" className="df-store-back-top" aria-label="Kembali ke atas" title="Kembali ke atas" onClick={()=>window.scrollTo({top:0,behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"})}><SvgIcon name="arrow-up" size="22px"/></button>:null}
 </div>;
}
