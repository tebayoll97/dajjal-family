"use client";
import {useEffect,useState} from "react";
import {supabase} from "@/lib/supabase";
import Link from "next/link";
import styles from "../store.module.css";
export default function StoreLoginPage(){
 const [busy,setBusy]=useState(false);const [checking,setChecking]=useState(true);const [error,setError]=useState("");
 useEffect(()=>{let active=true;supabase.auth.getSession().then(({data})=>{if(!active)return;const user=data.session?.user;if(user&&!user.is_anonymous)window.location.replace("/orders");else setChecking(false);});return()=>{active=false;};},[]);
 async function login(){if(busy)return;setBusy(true);setError("");try{const {error}=await supabase.auth.signInWithOAuth({provider:"google",options:{redirectTo:new URL("/login",window.location.origin).toString(),queryParams:{prompt:"select_account"}}});if(error)throw error;}catch(e){console.error("Store Google login failed",e);setError("Login Google belum dapat dibuka. Periksa koneksi lalu coba kembali.");setBusy(false);}}
 return <main className={styles.store}><section className={styles.bottomNote} style={{maxWidth:460,margin:"12vh auto",padding:28,textAlign:"center"}}><span className={styles.eyebrow}>DV FAMILY STORE ACCOUNT</span><h1 style={{fontSize:34,margin:"12px 0"}}>Masuk ke akun</h1><p>Gunakan akun Google DAJJAL FAMILY untuk menyimpan keranjang dan melihat riwayat pembelian dari perangkat lain.</p>{error?<p className={styles.error} role="alert" style={{marginTop:16}}>{error}</p>:null}<button className={styles.payButton} type="button" disabled={busy||checking} onClick={login} style={{width:"100%",marginTop:22}}>{checking?"Memeriksa sesi...":busy?"Menghubungkan Google...":"Masuk dengan Google"}</button><p style={{marginTop:18,fontSize:12}}><Link href="/orders" style={{color:"#f17b89"}}>Lanjut sebagai tamu</Link></p></section></main>;
}
