import OrderAccess from "./OrderAccess";
export const dynamic = "force-dynamic";
export const revalidate = 0;
export async function generateMetadata() {
  return { title: "Status Pesanan — DV FAMILY STORE", robots: { index: false, follow: false, noarchive: true } };
}
export default async function StoreOrderPage({ params }) {
  const { orderCode } = await params;
  return <OrderAccess orderCode={orderCode} />;
}