import StoreInfoPage, { getStoreInfoMeta } from "../StoreInfoPage";
export const metadata = getStoreInfoMeta("metode-pembayaran");
export default function Page() { return <StoreInfoPage slug="metode-pembayaran" />; }
