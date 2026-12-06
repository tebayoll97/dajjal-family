import {createHash,timingSafeEqual} from "node:crypto";

export function verifyGuestOrderToken(order,request,body={}){
 const stored=String(order?.guest_access_token_hash||"").trim().toLowerCase();
 if(!/^[a-f0-9]{64}$/.test(stored))return false;
 const token=String(request?.headers?.get?.("x-store-guest-token")||body?.guestAccessToken||"").trim();
 if(token.length<32||token.length>256)return false;
 const received=createHash("sha256").update(token).digest();
 const expected=Buffer.from(stored,"hex");
 return received.length===expected.length&&timingSafeEqual(received,expected);
}

export function guestTokenHash(token){
 const value=String(token||"").trim();
 if(value.length<32||value.length>256)throw new Error("Guest access token is invalid.");
 return createHash("sha256").update(value).digest("hex");
}
