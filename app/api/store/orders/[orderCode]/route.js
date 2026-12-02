import {NextResponse} from "next/server";
import {supabaseAdmin} from "@/lib/supabaseAdmin";
export const dynamic="force-dynamic";
export async function GET(_request,{params}){
 const {orderCode}=await params;
 const {data:order,error}=await supabaseAdmin.from("df_store_orders").select("id,order_code,payment_status,amount,currency,created_at,paid_at,snap_redirect_url").eq("order_code",String(orderCode||"")).maybeSingle();
 if(error||!order)return NextResponse.json({error:"Pesanan tidak ditemukan."},{status:404,headers:{"Cache-Control":"no-store"}});
 const {data:items}=await supabaseAdmin.from("df_store_order_items").select("product_id,product_title,quantity,line_total").eq("order_id",order.id);
 const productIds=[...new Set((items||[]).map(item=>item.product_id).filter(Boolean))];
 const {data:products}=productIds.length?await supabaseAdmin.from("df_store_products").select("id,cover_image_url").in("id",productIds):{data:[]};
 const covers=new Map((products||[]).map(product=>[product.id,product.cover_image_url]));
 const orderItems=(items||[]).map(item=>({...item,cover_image_url:covers.get(item.product_id)||null}));
 return NextResponse.json({order:{order_code:order.order_code,payment_status:order.payment_status,amount:order.amount,currency:order.currency,created_at:order.created_at,paid_at:order.paid_at,redirect_url:order.payment_status==="pending"?order.snap_redirect_url:null,items:orderItems}},{headers:{"Cache-Control":"private, no-store, max-age=0"}});
}
