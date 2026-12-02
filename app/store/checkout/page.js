import {supabaseAdmin} from "@/lib/supabaseAdmin";
import CheckoutClient from "../CheckoutClient";
export const dynamic="force-dynamic";
export const metadata={title:"Checkout Keranjang | DV FAMILY STORE",robots:{index:false,follow:false}};
export default async function CheckoutPage({searchParams}){
 const params=await searchParams;
 if(params?.mode!=="cart")return <main><p>Checkout langsung dilakukan dari halaman detail produk.</p></main>;
 const ids=String(params?.ids||"").split(",").map(x=>x.trim()).filter(Boolean).slice(0,30);
 const {data}=ids.length?await supabaseAdmin.from("df_store_products").select("id,slug,title,price,cover_image_url").eq("status","active").in("id",ids):{data:[]};
 const ordered=ids.map(id=>(data||[]).find(p=>p.id===id)).filter(Boolean);
 return <CheckoutClient products={ordered} mode="cart"/>;
}
