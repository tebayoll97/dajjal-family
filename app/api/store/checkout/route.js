import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { getStoreUser } from "@/lib/storeAuth";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const PRIVATE_HEADERS = { "Cache-Control": "private, no-store, max-age=0" };
function json(data,status=200){return NextResponse.json(data,{status,headers:PRIVATE_HEADERS});}
function cleanEmail(value){return String(value||"").trim().toLowerCase().slice(0,254);}
function validEmail(value){return value.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);}
export async function POST(request){
 try{
  const body=await request.json();
  const {user,error:authError}=await getStoreUser(request);
  if(authError)return json({error:authError},401);
  const productIds=Array.isArray(body.productIds)?[...new Set(body.productIds.filter(x=>typeof x==="string"&&x.length<=80))].slice(0,30):typeof body.productId==="string"?[body.productId]:[];
  const submittedName=typeof body.customerName==="string"?body.customerName.trim().slice(0,100):"";
  const profileName=String(user?.user_metadata?.full_name||user?.user_metadata?.name||user?.user_metadata?.display_name||"").trim().slice(0,100);
  const customerName=user?(profileName||submittedName):submittedName;
  const suppliedEmail=cleanEmail(body.customerEmail);
  const customerEmail=user?cleanEmail(user.email):suppliedEmail;
  if(!productIds.length||customerName.length<2)return json({error:"Periksa nama dan produk yang dipilih."},400);
  if(!validEmail(customerEmail))return json({error:"Masukkan alamat email yang valid."},400);
  if(user&&suppliedEmail&&suppliedEmail!==customerEmail)return json({error:"Email akun tidak sesuai dengan sesi login."},400);
  const serverKey=process.env.MIDTRANS_SERVER_KEY;
  const clientKey=process.env.MIDTRANS_CLIENT_KEY||process.env.NEXT_PUBLIC_MIDTRANS_CLIENT_KEY;
  if(!serverKey||!clientKey)return json({error:"Konfigurasi pembayaran Midtrans belum lengkap. Silakan hubungi admin toko."},503);
  const {data:products,error:productError}=await supabaseAdmin.from("df_store_products").select("id,slug,title,price,status").in("id",productIds).eq("status","active");
  if(productError||!products||products.length!==productIds.length)return json({error:"Salah satu produk tidak tersedia. Muat ulang keranjang."},404);
  const ordered=productIds.map(id=>products.find(p=>p.id===id)).filter(Boolean);
  const amount=ordered.reduce((sum,p)=>sum+Number(p.price),0);
  if(!Number.isSafeInteger(amount)||amount<1||ordered.some(p=>!Number.isSafeInteger(Number(p.price))||Number(p.price)<1))return json({error:"Harga atau total pembayaran tidak valid."},400);
  const orderCode="DFS-"+Date.now().toString(36).toUpperCase()+"-"+randomBytes(16).toString("hex").toUpperCase();
  const {data:order,error:orderError}=await supabaseAdmin.from("df_store_orders").insert({
   order_code:orderCode,customer_name:customerName,customer_email:customerEmail,customer_phone:null,
   user_id:user?.id||null,amount,currency:"IDR",payment_provider:"midtrans",provider_order_id:orderCode,payment_status:"pending"
  }).select("id,order_code,amount").single();
  if(orderError||!order){console.error("Store order creation failed:",orderError);return json({error:"Pesanan belum dapat dibuat. Silakan coba lagi."},500);}
  const itemRows=ordered.map(p=>({order_id:order.id,product_id:p.id,product_slug:p.slug,product_title:p.title,unit_price:Number(p.price),quantity:1,line_total:Number(p.price)}));
  const {data:savedItems,error:itemError}=await supabaseAdmin.from("df_store_order_items").insert(itemRows).select("id");
  if(itemError||!savedItems||savedItems.length!==itemRows.length){
   await supabaseAdmin.from("df_store_order_items").delete().eq("order_id",order.id);
   await supabaseAdmin.from("df_store_orders").delete().eq("id",order.id);
   console.error("Store order items creation incomplete:",{expected:itemRows.length,created:savedItems?.length||0,error:itemError||null});
   return json({error:"Detail seluruh produk dalam keranjang gagal disimpan. Pesanan belum dibuat."},500);
  }
  const production=process.env.MIDTRANS_IS_PRODUCTION==="true";
  const endpoint=production?"https://app.midtrans.com/snap/v1/transactions":"https://app.sandbox.midtrans.com/snap/v1/transactions";
  const siteUrl=(process.env.STORE_PUBLIC_URL||"https://store.dajjalfamily.com").replace(/\/$/,"");
  const auth=Buffer.from(serverKey+":").toString("base64");
  const customerDetails={first_name:customerName,email:customerEmail};
  const gatewayResponse=await fetch(endpoint,{method:"POST",headers:{Accept:"application/json","Content-Type":"application/json",Authorization:"Basic "+auth},body:JSON.stringify({
   transaction_details:{order_id:orderCode,gross_amount:amount},
   item_details:ordered.map(p=>({id:p.id,price:Number(p.price),quantity:1,name:p.title.slice(0,50)})),
   customer_details:customerDetails,
   callbacks:{finish:siteUrl+"/order/"+encodeURIComponent(orderCode)},expiry:{unit:"hour",duration:2}
  }),signal:AbortSignal.timeout(15000),cache:"no-store"});
  const gatewayData=await gatewayResponse.json().catch(()=>({}));
  if(!gatewayResponse.ok||!gatewayData.token){
   await supabaseAdmin.from("df_store_orders").update({payment_status:"failed",updated_at:new Date().toISOString()}).eq("id",order.id);
   console.error("Midtrans Snap request failed:",{status:gatewayResponse.status,orderCode,error:gatewayData.error||null});
   return json({error:"Penyedia pembayaran belum dapat membuat transaksi. Silakan coba kembali."},502);
  }
  const {error:updateError}=await supabaseAdmin.from("df_store_orders").update({snap_token:gatewayData.token,snap_redirect_url:gatewayData.redirect_url||null,updated_at:new Date().toISOString()}).eq("id",order.id);
  if(updateError)return json({error:"Transaksi dibuat, tetapi status checkout belum dapat disimpan. Hubungi admin dengan kode "+orderCode+"."},500);
  return json({order_code:orderCode,snap_token:gatewayData.token,redirect_url:gatewayData.redirect_url||null,is_production:production,items:ordered.map(p=>({product_title:p.title,line_total:Number(p.price)}))});
 }catch(error){console.error("Store checkout error:",error);return json({error:"Terjadi kesalahan saat memproses pembayaran."},500);}
}
