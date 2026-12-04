"use client";
import { useCallback, useEffect, useState } from "react";
import styles from "./store-admin.module.css";
const tabs = [
  { id:"paid",label:"Sukses" }, { id:"failed",label:"Gagal" },
  { id:"pending",label:"Menunggu" }, { id:"cancelled",label:"Dibatalkan" },
];
const money = (v) => new Intl.NumberFormat("id-ID",{style:"currency",currency:"IDR",maximumFractionDigits:0}).format(Number(v||0));
export default function StoreTransactionLogs({ token }) {
  const [tab,setTab]=useState("paid"); const [orders,setOrders]=useState([]);
  const [loading,setLoading]=useState(false); const [error,setError]=useState("");
  const load=useCallback(async()=>{
    if(!token)return; setLoading(true);setError("");
    try{
      const response=await fetch("/api/admin/store/orders?status="+tab,{headers:{Authorization:"Bearer "+token},cache:"no-store"});
      const result=await response.json();if(!response.ok)throw new Error(result.error||"Log transaksi gagal dimuat.");
      setOrders(result.orders||[]);
    }catch(e){setError(e.message);}
    finally{setLoading(false);}
  },[token,tab]);
  useEffect(()=>{load();},[load]);
  return <section className={styles.panel}>
    <div className={styles.panelHead}><div><span>PAYMENT MONITORING</span><h2>Log transaksi</h2></div><button type="button" className={styles.refresh} onClick={load} disabled={loading}>Muat ulang</button></div>
    <div className={styles.transactionTabs} role="tablist" aria-label="Status transaksi">
      {tabs.map(t=><button key={t.id} type="button" role="tab" aria-selected={tab===t.id} className={tab===t.id?styles.transactionTabActive:styles.transactionTab} onClick={()=>setTab(t.id)}>{t.label}</button>)}
    </div>
    {error?<p className={styles.error}>{error}</p>:null}
    {loading?<p className={styles.hint}>Memuat transaksi...</p>:orders.length?<div className={styles.transactionList}>{orders.map(order=><article className={styles.transactionCard} key={order.id}>
      <div className={styles.transactionTop}><b>{order.order_code}</b><span className={styles.status} data-status={tab}>{tabs.find(t=>t.id===tab)?.label}</span></div>
      <div className={styles.transactionProducts}>
        <div className={styles.transactionProductHeading}>{order.product_count||0} produk dalam pesanan</div>
        {(order.items||[]).length?(order.items||[]).map((item,index)=><div className={styles.transactionProductLine} key={item.id||index}><span>{item.product_title||"Produk digital"}{Number(item.quantity)>1?<> <small>× {item.quantity}</small></>:null}</span><strong>{money(item.line_total??item.unit_price)}</strong></div>):<b className={styles.transactionName}>Produk digital</b>}
      </div>
      <div className={styles.transactionMeta}>{order.customer_name} · {order.customer_email}</div>
      <div className={styles.transactionBottom}><strong>{money(order.amount)}</strong><time dateTime={order.created_at}>{new Date(order.created_at).toLocaleString("id-ID")}</time></div>
    </article>)}</div>:<p className={styles.hint}>Belum ada transaksi pada kategori ini.</p>}
  </section>;
}
