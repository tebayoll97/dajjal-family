import {NextResponse} from "next/server";
import {supabaseAdmin} from "@/lib/supabaseAdmin";
import {getStoreUser} from "@/lib/storeAuth";
import {storeDriveImageUrl} from "@/lib/storeDriveMedia";import {getStoreUser} from "@/lib/storeAuth";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store, max-age=0"};
const reply=(data,status=200)=>NextResponse.json(data,{status,headers});
export async function GET(request){
 const {user,error:authError}=await getStoreUser(request);
 if(authError)return reply({error:authError},401);
 if(!user)return reply({error:"Login diperlukan."},401);
 const {data:orders,error}=await supabaseAdmin.from("df_store_orders").select("id,order_code,customer_name,customer_email,customer_phone,amount,currency,payment_status,created_at,paid_at,snap_redirect_url,snap_token").eq("user_id",user.id).order("created_at",{ascending:false}).limit(100);
 if(error)return reply({error:"Riwayat akun belum dapat dimuat."},500);
 const ids=(orders||[]).map(o=>o.id);
 const {data:items}=ids.length?await supabaseAdmin.from("df_store_order_items").select("order_id,product_id,product_title,quantity,line_total").in("order_id",ids):{data:[]};
 const productIds=[...new Set((items||[]).map(x=>x.product_id).filter(Boolean))];
 const {data:products}=productIds.length?await supabaseAdmin.from("df_store_products").select("id,cover_google_drive_file_id").in("id",productIds):{data:[]};
 const covers=new Map((products||[]).map(x=>[x.id,storeDriveImageUrl(x)]));
 const grouped=new Map();
 for(const item of items||[]){const list=grouped.get(item.order_id)||[];list.push({...item,cover_image_url:covers.get(item.product_id)||null});grouped.set(item.order_id,list);}
 return reply({orders:(orders||[]).map(o=>({order_code:o.order_code,customer_name:o.customer_name,customer_email:o.customer_email,customer_phone:o.customer_phone,amount:o.amount,currency:o.currency,payment_status:o.payment_status,created_at:o.created_at,paid_at:o.paid_at,redirect_url:o.payment_status==="pending"?o.snap_redirect_url:null,snap_token:o.payment_status==="pending"?o.snap_token:null,client_key:o.payment_status==="pending"?(process.env.MIDTRANS_CLIENT_KEY||process.env.NEXT_PUBLIC_MIDTRANS_CLIENT_KEY||null):null,is_production:process.env.MIDTRANS_IS_PRODUCTION==="true",items:grouped.get(o.id)||[]}))});
}
