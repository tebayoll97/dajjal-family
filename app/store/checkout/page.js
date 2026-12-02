import {supabaseAdmin} from "@/lib/supabaseAdmin";
import CheckoutClient from "../CheckoutClient";
export const dynamic="force-dynamic";
export const metadata={title:"Checkout | DV FAMILY STORE",robots:{index:false,follow:false}};
export default async function CheckoutPage({searchParams}){
 const params=await searchParams;
 const ids=String(params?.ids||params?.product||"").split(",").map(x=>x.trim()).filter(Boolean).slice(0,30);
 const {data}=ids.length?await supabaseAdmin.from("df_store_products").select("id,slug,title,price,cover_image_url").eq("status","active").in("id",ids):{data:[]};
 const ordered=ids.map(id=>(data||[]).find(p=>p.id===id)).filter(Boolean);
 return <CheckoutClient products={ordered} mode={params?.mode==="cart"?"cart":"direct"}/>;
}
