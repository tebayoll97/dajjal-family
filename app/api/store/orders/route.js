import {NextResponse} from "next/server";
import {supabaseAdmin} from "@/lib/supabaseAdmin";
import {getStoreUser} from "@/lib/storeAuth";
import {storeDriveImageUrl} from "@/lib/storeDriveMedia";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store, max-age=0"};
const reply=(data,status=200)=>NextResponse.json(data,{status,headers});
function resolveStatus(status,fraud){
 const s=String(status||"").toLowerCase(),f=String(fraud||"").toLowerCase();
 if(s==="settlement"||(s==="capture"&&f==="accept"))return "paid";
 if(s==="expire")return "expired";
 if(s==="cancel")return "cancelled";
 if(s==="deny"||s==="failure")return "failed";
 return "pending";
}
async function reconcile(order){
 if(order.payment_status!=="pending"||!order.provider_order_id||order.provider_payload?._payment_change_in_progress===true)return order;
 const key=process.env.MIDTRANS_SERVER_KEY;if(!key)return order;
 const base=process.env.MIDTRANS_IS_PRODUCTION==="true"?"https://api.midtrans.com":"https://api.sandbox.midtrans.com";
 const auth="Basic "+Buffer.from(key+":").toString("base64");
 try{
  const response=await fetch(base+"/v2/"+encodeURIComponent(order.provider_order_id)+"/status",{headers:{Authorization:auth,Accept:"application/json"},cache:"no-store",signal:AbortSignal.timeout(8000)});
  const gateway=await response.json().catch(()=>({}));
  let nextStatus=null;
  const transactionNotFound=response.status===404||String(gateway.status_code||"")==="404";
  let hasMidtransTransaction=false;
  if(transactionNotFound){
   const {data:attempt}=await supabaseAdmin.from("df_store_payment_attempts").select("created_at").eq("provider_order_id",order.provider_order_id).order("attempt_number",{ascending:false}).limit(1).maybeSingle();
   const started=attempt?.created_at||order.created_at;
   const age=Date.now()-new Date(started||0).getTime();
   if(Number.isFinite(age)&&age>=2*60*60*1000)nextStatus="expired";
   else return order;
  }else if(!response.ok)return {...order,has_midtrans_transaction:false};
  else{
   if(String(gateway.order_id||"")!==String(order.provider_order_id)){console.error("Account order Midtrans order ID mismatch.",{orderCode:order.order_code,expectedOrderId:order.provider_order_id,actualOrderId:gateway.order_id??null,providerResponseStatus:response.status,providerResponseKeys:Object.keys(gateway||{})});return order;}
   if(process.env.MIDTRANS_MERCHANT_ID&&gateway.merchant_id!==process.env.MIDTRANS_MERCHANT_ID)return order;
   if(!Number.isFinite(Number(gateway.gross_amount))||Math.round(Number(gateway.gross_amount))!==Number(order.amount))return order;
   nextStatus=resolveStatus(gateway.transaction_status,gateway.fraud_status);
   hasMidtransTransaction=true;
   if(nextStatus==="pending")return {...order,has_midtrans_transaction:true};
  }
  const now=new Date().toISOString();
  const update={payment_status:nextStatus,updated_at:now,...(gateway.transaction_id?{provider_transaction_id:gateway.transaction_id}:{}),...(gateway.payment_type?{payment_type:gateway.payment_type}:{}),...(response.ok?{provider_payload:gateway}:{}),...(nextStatus==="paid"?{paid_at:order.paid_at||now}:{})};
  const {data:updated,error}=await supabaseAdmin.from("df_store_orders").update(update).eq("id",order.id).eq("provider_order_id",order.provider_order_id).eq("payment_status","pending").select("payment_status,paid_at,snap_redirect_url,snap_token").maybeSingle();
  if(error||!updated)return order;
  await supabaseAdmin.from("df_store_payment_attempts").update({payment_status:nextStatus,updated_at:now,...(gateway.transaction_id?{provider_transaction_id:gateway.transaction_id}:{}),...(response.ok?{provider_payload:gateway}:{})}).eq("provider_order_id",order.provider_order_id).neq("payment_status","paid");
  if(["paid","expired","cancelled","failed"].includes(nextStatus))await supabaseAdmin.from("df_store_purchase_reservations").update({reservation_status:nextStatus==="paid"?"paid":"released",updated_at:now}).eq("order_id",order.id);
  return {...order,...updated,has_midtrans_transaction:hasMidtransTransaction};
 }catch(error){console.warn("Account order status reconciliation deferred:",order.order_code,error?.message||error);return {...order,has_midtrans_transaction:false};}
}
export async function GET(request){
 const {user,error:authError}=await getStoreUser(request);
 if(authError)return reply({error:authError},401);
 if(!user)return reply({error:"Login diperlukan."},401);
 const {data:rawOrders,error}=await supabaseAdmin.from("df_store_orders").select("id,order_code,customer_name,customer_email,amount,currency,payment_status,created_at,paid_at,snap_redirect_url,snap_token,provider_order_id,provider_payload").eq("user_id",user.id).order("created_at",{ascending:false}).limit(100);
 if(error)return reply({error:"Riwayat akun belum dapat dimuat."},500);
 const orders=await Promise.all((rawOrders||[]).map(reconcile));
 const ids=orders.map(o=>o.id);
 const {data:items}=ids.length?await supabaseAdmin.from("df_store_order_items").select("order_id,product_id,product_slug,product_title,quantity,line_total").in("order_id",ids):{data:[]};
 const productIds=[...new Set((items||[]).map(x=>x.product_id).filter(Boolean))];
 const {data:products}=productIds.length?await supabaseAdmin.from("df_store_products").select("id,slug,cover_google_drive_file_id").in("id",productIds):{data:[]};
 const productMap=new Map((products||[]).map(p=>[p.id,p]));
 const grouped=new Map();
 for(const item of items||[]){const p=productMap.get(item.product_id);const list=grouped.get(item.order_id)||[];list.push({...item,product_slug:item.product_slug||p?.slug||null,cover_image_url:p?storeDriveImageUrl(p):null});grouped.set(item.order_id,list);}
 return reply({orders:orders.map(o=>({order_code:o.order_code,customer_name:o.customer_name,customer_email:o.customer_email,amount:o.amount,currency:o.currency,payment_status:o.payment_status,created_at:o.created_at,paid_at:o.paid_at,redirect_url:o.payment_status==="pending"?o.snap_redirect_url:null,snap_token:o.payment_status==="pending"?o.snap_token:null,client_key:o.payment_status==="pending"?(process.env.MIDTRANS_CLIENT_KEY||process.env.NEXT_PUBLIC_MIDTRANS_CLIENT_KEY||null):null,is_production:process.env.MIDTRANS_IS_PRODUCTION==="true",has_midtrans_transaction:o.has_midtrans_transaction===true,items:grouped.get(o.id)||[]}))});
}
