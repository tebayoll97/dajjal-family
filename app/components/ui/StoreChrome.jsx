"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import SvgIcon from "./SvgIcon";
import { getCart } from "@/app/store/store-orders-db";
import { STORE_WHATSAPP_URL, STORE_TELEGRAM_URL } from "@/app/store/store-contact";

const menuItems = [
 { href: "/", label: "Beranda", icon: "home" },
 { href: "/orders", label: "Pesanan saya", icon: "clipboard-list" },
 { href: "/cart", label: "Keranjang saya", icon: "shopping-cart" },
];

export default function StoreChrome({ children }) {
 const pathname=usePathname();
 const [drawerOpen,setDrawerOpen]=useState(false);
 const [showTop,setShowTop]=useState(false);
 const [toast,setToast]=useState(null);
 const [logoFailed,setLogoFailed]=useState(false);
 const [cartCount,setCartCount]=useState(0);
 useEffect(()=>{let active=true;const refresh=()=>getCart().then(items=>{if(active)setCartCount(Array.isArray(items)?items.length:0)}).catch(()=>{if(active)setCartCount(0)});refresh();const onChange=()=>refresh();window.addEventListener("df-store-cart-changed",onChange);window.addEventListener("focus",onChange);let channel;try{channel=new BroadcastChannel("df-store-cart");channel.onmessage=onChange;}catch{}return()=>{active=false;window.removeEventListener("df-store-cart-changed",onChange);window.removeEventListener("focus",onChange);channel?.close();};},[]);
 useEffect(()=>{const onScroll=()=>setShowTop(window.scrollY>320);onScroll();window.addEventListener("scroll",onScroll,{passive:true});return()=>window.removeEventListener("scroll",onScroll)},[]);
 useEffect(()=>{const onToast=e=>{const d=e.detail||{};const message=typeof d.message==="string"?d.message.trim():"";if(!message)return;setToast({id:Date.now(),message,type:["success","error","warning","info"].includes(d.type)?d.type:"success",duration:Number(d.duration)||2000,link:d.link&&typeof d.link.href==="string"&&d.link.href.startsWith("/")?{href:d.link.href,label:String(d.link.label||"Lihat pesanan")}:null})};const onClear=()=>setToast(null);window.addEventListener("df-store-toast",onToast);window.addEventListener("df-store-toast-clear",onClear);return()=>{window.removeEventListener("df-store-toast",onToast);window.removeEventListener("df-store-toast-clear",onClear)}},[]);
 useEffect(()=>{if(!toast)return;const timer=window.setTimeout(()=>setToast(null),toast.duration||2000);return()=>window.clearTimeout(timer)},[toast]);
 useEffect(()=>{setDrawerOpen(false)},[pathname]);
 useEffect(()=>{if(!drawerOpen)return;const onKey=e=>{if(e.key==="Escape")setDrawerOpen(false)};document.addEventListener("keydown",onKey);return()=>document.removeEventListener("keydown",onKey)},[drawerOpen]);
 const storeLogo=<svg className="df-store-logo-fallback" viewBox="0 0 48 48" role="img" aria-label="DV" xmlns="http://www.w3.org/2000/svg"><path d="M13 3.5h22A9.5 9.5 0 0 1 44.5 13v22a9.5 9.5 0 0 1-9.5 9.5H13A9.5 9.5 0 0 1 3.5 35V13A9.5 9.5 0 0 1 13 3.5Z" fill="url(#df-dv-gradient)" stroke="#d34b61" strokeWidth="1.5"/><defs><linearGradient id="df-dv-gradient" x1="4" y1="4" x2="44" y2="44" gradientUnits="userSpaceOnUse"><stop stopColor="#7f1d32"/><stop offset="1" stopColor="#270d17"/></linearGradient></defs><path d="M10 13h5.4c6 0 9.3 3.3 9.3 9s-3.3 9-9.3 9H10V13Zm5.1 14.2c3.4 0 5.2-1.8 5.2-5.2s-1.8-5.2-5.2-5.2h-.8v10.4h.8Zm10.2-14.2h5l3.2 12.3L36.7 13h4.8l-6 18h-5.1l-5.1-18Z" fill="#fff"/></svg>;
 return <div className="df-store-theme">
  <header className="df-store-mobile-header" aria-label="Header DV FAMILY STORE">
   <button type="button" className="df-store-mobile-header__menu" aria-label="Buka menu" aria-expanded={drawerOpen} aria-controls="df-store-navigation" onClick={()=>setDrawerOpen(v=>!v)}><SvgIcon name="menu" size="22px"/></button>
   <Link href="/" className="df-store-mobile-header__title" aria-label="DV FAMILY STORE"><span className="df-store-mobile-header__logo">{logoFailed?storeLogo:<img src="/store/logo-dv-store.png" alt="" aria-hidden="true" onError={()=>setLogoFailed(true)}/>}</span><span className="df-store-brand-words"><span>FAMILY</span><span>STORE</span></span></Link>
   <Link href="/cart" className="df-store-mobile-header__cart" aria-label={"Keranjang saya, "+cartCount+" produk"}><SvgIcon name="shopping-cart" size="19px"/><span>Keranjang saya ({cartCount})</span></Link>
  </header>
  <button type="button" className="df-store-drawer-toggle" aria-label="Buka menu" aria-expanded={drawerOpen} aria-controls="df-store-navigation" onClick={()=>setDrawerOpen(v=>!v)}><SvgIcon name="menu" size="22px"/></button>
  {drawerOpen?<button type="button" className="df-store-drawer-backdrop" aria-label="Tutup navigasi" onClick={()=>setDrawerOpen(false)}/>:null}
  <aside id="df-store-navigation" className={"df-store-sidebar"+(drawerOpen?" is-open":"")} aria-label="Navigasi DV FAMILY STORE">
   <button type="button" className="df-store-drawer-close" aria-label="Tutup menu" onClick={()=>setDrawerOpen(false)}><SvgIcon name="close" size="20px"/></button>
   <Link href="/" className="df-store-sidebar-brand"><span className="df-store-sidebar-mark">{logoFailed?storeLogo:<img src="/store/logo-dv-store.png" alt="Logo DV FAMILY STORE" onError={()=>setLogoFailed(true)}/>}</span><span className="df-store-sidebar-brand-words"><strong>FAMILY</strong><strong>STORE</strong></span></Link>
   <section className="df-store-sidebar-group"><h2>Menu Utama</h2><nav>{menuItems.map(item=><Link key={item.href} href={item.href} aria-current={pathname===item.href?"page":undefined}><SvgIcon name={item.icon} size="19px"/><span>{item.label}{item.href==="/cart"?" ("+cartCount+")":""}</span></Link>)}</nav></section>
   <section className="df-store-sidebar-group df-store-sidebar-contact"><h2>Kontak Kami</h2><nav><a href={STORE_WHATSAPP_URL} target="_blank" rel="noopener noreferrer"><SvgIcon name="whatsapp" size="19px"/><span>WhatsApp</span></a><a href={STORE_TELEGRAM_URL} target="_blank" rel="noopener noreferrer"><SvgIcon name="telegram" size="19px"/><span>Telegram</span></a></nav></section>
  </aside>
  <div className="df-store-content">{children}
   <footer className="df-store-global-footer"><div className="df-store-global-footer__inner"><span>© {new Date().getFullYear()} DV FAMILY STORE</span><div className="df-store-global-footer__contact"><strong>Kontak Kami :</strong><a href={STORE_WHATSAPP_URL} target="_blank" rel="noopener noreferrer"><SvgIcon name="whatsapp" size="18px"/> WhatsApp</a><a href={STORE_TELEGRAM_URL} target="_blank" rel="noopener noreferrer"><SvgIcon name="telegram" size="18px"/> Telegram</a></div><div className="df-store-global-footer__social"><strong>Ikuti Kami :</strong><a href="https://www.instagram.com/dv.familystore/" target="_blank" rel="noopener noreferrer" aria-label="Instagram DV FAMILY STORE"><svg viewBox="0 0 24 24" role="img" aria-hidden="true"><defs><linearGradient id="dv-ig-gradient" x1="0%" y1="100%" x2="100%" y2="0%"><stop offset="0%" stopColor="#FFDC80"/><stop offset="35%" stopColor="#F77737"/><stop offset="65%" stopColor="#E1306C"/><stop offset="100%" stopColor="#833AB4"/></linearGradient></defs><rect x="2" y="2" width="20" height="20" rx="6" fill="none" stroke="url(#dv-ig-gradient)" strokeWidth="2.2"/><circle cx="12" cy="12" r="4.3" fill="none" stroke="url(#dv-ig-gradient)" strokeWidth="2.2"/><circle cx="18" cy="6.5" r="1.35" fill="#E1306C"/></svg><span>Instagram</span></a><a href="https://www.tiktok.com/@dajjalfamily" target="_blank" rel="noopener noreferrer" aria-label="TikTok DV FAMILY STORE"><svg viewBox="0 0 24 24" role="img" aria-hidden="true"><path d="M19.6 8.1a7.1 7.1 0 0 1-4.4-1.5v7.1a6.1 6.1 0 1 1-5.2-6v3.7a2.5 2.5 0 1 0 1.7 2.4V2h3.6c.2 2.2 1.8 4 4.3 4.4v1.7Z" fill="#25F4EE" transform="translate(-1 .6)"/><path d="M19.6 8.1a7.1 7.1 0 0 1-4.4-1.5v7.1a6.1 6.1 0 1 1-5.2-6v3.7a2.5 2.5 0 1 0 1.7 2.4V2h3.6c.2 2.2 1.8 4 4.3 4.4v1.7Z" fill="#FE2C55" transform="translate(.2 0)"/><path d="M19.6 8.1a7.1 7.1 0 0 1-4.4-1.5v7.1a6.1 6.1 0 1 1-5.2-6v3.7a2.5 2.5 0 1 0 1.7 2.4V2h3.6c.2 2.2 1.8 4 4.3 4.4v1.7Z" fill="#111"/></svg><span>TikTok</span></a></div></div></footer>
  </div>
  {toast?<div className="df-store-toast-layer" aria-live="polite" aria-atomic="true"><div key={toast.id} className={"df-store-toast df-store-toast--"+toast.type} role={toast.type==="error"?"alert":"status"}><SvgIcon name={toast.type==="error"?"alert-circle":toast.type==="info"?"info":toast.type==="warning"?"alert":"check-circle"} size="20px"/><div className="df-store-toast__content"><span>{toast.message}</span>{toast.link?<Link className="df-store-toast__link" href={toast.link.href} onClick={()=>setToast(null)}>{toast.link.label}</Link>:null}</div><button type="button" aria-label="Tutup notifikasi" onClick={()=>setToast(null)}><SvgIcon name="close" size="16px"/></button><span className="df-store-toast__timer" style={{animationDuration:(toast.duration||2000)+"ms"}} aria-hidden="true"/></div></div>:null}
  {showTop?<button type="button" className="df-store-back-top" aria-label="Kembali ke atas" title="Kembali ke atas" onClick={()=>window.scrollTo({top:0,behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"})}><SvgIcon name="arrow-up" size="22px"/></button>:null}
 </div>;
}
