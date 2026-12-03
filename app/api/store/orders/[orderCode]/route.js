import {NextResponse} from "next/server";
import {supabaseAdmin} from "@/lib/supabaseAdmin";
import {getStoreUser} from "@/lib/storeAuth";
import {storeDriveImageUrl} from "@/lib/storeDriveMedia";import {getStoreUser} from "@/lib/storeAuth";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store, max-age=0"};
export async function GET(request,{params}){
 const {orderCode}=await params;const code=String(orderCode||"");
 const {user,error:authError}=await getStoreUser(request);
 if(authError)return NextResponse.json({error:authError},{status:401,headers});
 const {data:order,error}=await supabaseAdmin.from("df_store_orders").select("id,order_code,user_id,customer_phone,customer_email,payment_status,amount,currency,created_at,paid_at,snap_redirect_url,snap_token").eq("order_code",code).maybeSingle();
 if(error||!order)return NextResponse.json({error:"Pesanan tidak ditemukan."},{status:404,headers});
 if(order.user_id){if(!user||user.id!==order.user_id)return NextResponse.json({error:"Pesanan tidak ditemukan."},{status:404,headers});}
 else{
  const searchParams=new URL(request.url).searchParams;const phone=searchParams.get("phone")||"";const email=(searchParams.get("email")||"").trim().toLowerCase();
  const phoneMatches=phone&&phone.replace(/[^0-9+]/g,"")===String(order.customer_phone||"").replace(/[^0-9+]/g,"");
  const legacyEmailMatches=!order.customer_phone&&email&&email===String(order.customer_email||"").toLowerCase();
  if(!phoneMatches&&!legacyEmailMatches)return NextResponse.json({error:"Pesanan tidak ditemukan. Periksa data kontak saat checkout."},{status:404,headers});
 }
 const {data:items}=await supabaseAdmin.from("df_store_order_items").select("product_id,product_title,quantity,line_total").eq("order_id",order.id);
 const productIds=[...new Set((items||[]).map(item=>item.product_id).filter(Boolean))];
 const {data:products}=productIds.length?await supabaseAdmin.from("df_store_products").select("id,cover_google_drive_file_id").in("id",productIds):{data:[]};
 const covers=new Map((products||[]).map(p=>[p.id,storeDriveImageUrl(p)]));
 const orderItems=(items||[]).map(item=>({...item,cover_image_url:covers.get(item.product_id)||null}));
 return NextResponse.json({order:{order_code:order.order_code,payment_status:order.payment_status,amount:order.amount,currency:order.currency,created_at:order.created_at,paid_at:order.paid_at,redirect_url:order.payment_status==="pending"?order.snap_redirect_url:null,snap_token:order.payment_status==="pending"?order.snap_token:null,client_key:order.payment_status==="pending"?(process.env.MIDTRANS_CLIENT_KEY||process.env.NEXT_PUBLIC_MIDTRANS_CLIENT_KEY||null):null,is_production:process.env.MIDTRANS_IS_PRODUCTION==="true",items:orderItems}},{headers});
}
