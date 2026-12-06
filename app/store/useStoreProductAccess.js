"use client";
import {useCallback,useEffect,useState} from "react";
import {supabase} from "@/lib/supabase";
import {getLocalOrders} from "./store-orders-db";

export function useStoreProductAccess(products=[]){
 const [status,setStatus]=useState({});
 const [loading,setLoading]=useState(true);
 const [accessError,setAccessError]=useState("");
 const key=products.map(product=>product.id).filter(Boolean).sort().join("|");
 const refresh=useCallback(async()=>{
  const productIds=key?key.split("|"):[];
  setLoading(true);
  try{
   const [{data:{session}},localOrders]=await Promise.all([supabase.auth.getSession(),getLocalOrders().catch(()=>[])]);
   const guestAccessTokens=(localOrders||[])
    .filter(order=>order?.order_type==="guest"||(!order?.order_type&&!String(order?.customer_email||"").trim()))
    .map(order=>order?.guest_access_token).filter(token=>typeof token==="string"&&token.length>=32&&token.length<=256);
   const headers={"Content-Type":"application/json"};
   if(session?.access_token)headers.Authorization="Bearer "+session.access_token;
   const response=await fetch("/api/store/product-access",{method:"POST",headers,body:JSON.stringify({productIds,guestAccessTokens}),cache:"no-store"});
   const data=await response.json().catch(()=>({}));
   if(!response.ok)throw new Error(data.error||"Status produk belum dapat diperiksa.");
   setStatus(data.products||{});
   setAccessError("");
  }catch(error){
   console.warn("Store product ownership check unavailable:",error?.message||error);
   setStatus({});
   setAccessError(error?.message||"Status produk belum dapat diperiksa.");
  }finally{setLoading(false);}
 },[key]);
 useEffect(()=>{
  refresh();
  const {data:listener}=supabase.auth.onAuthStateChange(()=>{window.setTimeout(refresh,0);});
  const onFocus=()=>refresh();
  window.addEventListener("focus",onFocus);
  return()=>{listener.subscription.unsubscribe();window.removeEventListener("focus",onFocus);};
 },[refresh]);
 return {productAccess:status,productAccessLoading:loading,productAccessError:accessError,refreshProductAccess:refresh};
}
