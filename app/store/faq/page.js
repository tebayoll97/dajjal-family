import StoreInfoPage, { getStoreInfoMeta } from "../StoreInfoPage";
export const metadata = getStoreInfoMeta("faq");
export default function Page() { return <StoreInfoPage slug="faq" />; }
