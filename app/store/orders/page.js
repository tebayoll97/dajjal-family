import StoreOrders from "./StoreOrders";
export const metadata = {
  title: "Pesanan Saya | DAJJAL STORE",
  description: "Lihat status pesanan dan akses produk digital yang telah dibeli.",
  robots: { index: false, follow: false },
};
export default function StoreOrdersPage() { return <StoreOrders />; }
